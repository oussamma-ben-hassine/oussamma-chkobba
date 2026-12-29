import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { registerAuthRoutes } from './auth.ts';
import { extractClientIp, notifySuperadminEvent } from './notify.ts';
import {
  createGame,
  playCard,
  startNextRound,
  toClientGameState,
  type GameState,
  type PlayerIndex,
  type TargetScore,
} from '../../shared/src/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

interface RoomPlayer {
  token: string;
  name: string;
  ws: WebSocket | null;
  connected: boolean;
}

interface Room {
  code: string;
  targetScore: TargetScore;
  players: [RoomPlayer | null, RoomPlayer | null];
  game: GameState | null;
  nextRoundReady: [boolean, boolean];
  createdAt: number;
  lastActivity: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, { roomCode: string; playerIndex: PlayerIndex }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function send(ws: WebSocket | null, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastGameState(room: Room) {
  if (!room.game) return;
  for (const idx of [0, 1] as PlayerIndex[]) {
    const p = room.players[idx];
    if (p?.ws) {
      send(p.ws, {
        type: 'game_state',
        state: toClientGameState(room.game, idx),
        nextRoundReady: room.nextRoundReady,
        opponentConnected: room.players[idx === 0 ? 1 : 0]?.connected ?? false,
      });
    }
  }
}

// Cleanup inactive rooms older than 30 minutes
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActivity > 30 * 60 * 1000) {
      rooms.delete(code);
    }
  }
}, 60_000);

const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

const ALLOWED_CLIENT_EVENTS = new Set([
  'game.opened',
  'game.started',
  'game.finished',
  'game.rematch',
]);

app.post('/api/game-event', (req, res) => {
  const ip = extractClientIp(req);
  const event = String(req.body?.event || '').trim();
  if (!ALLOWED_CLIENT_EVENTS.has(event)) {
    res.status(400).json({ error: 'Événement inconnu' });
    return;
  }
  const actor = String(req.body?.player || 'Joueur').trim().slice(0, 80) || 'Joueur';
  const details = String(req.body?.details || '').trim().slice(0, 260);
  const priority = event === 'game.finished' ? 'high' : 'normal';
  notifySuperadminEvent(actor, ip, event, details, priority);
  res.json({ ok: true });
});

registerAuthRoutes(app);

// Serve built frontend in production
const clientDist = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
].find((p) => fs.existsSync(p));
if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  const wsIp = extractClientIp(req);
  ws.on('message', (raw) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      send(ws, { type: 'error', message: 'Message invalide.' });
      return;
    }

    const type = String(msg.type || '');

    if (type === 'create_room') {
      const playerName = String(msg.playerName || 'Joueur 1').trim().slice(0, 20) || 'Joueur 1';
      const targetScore: TargetScore = msg.targetScore === 21 ? 21 : 11;
      const code = generateRoomCode();
      const token = crypto.randomUUID();

      const room: Room = {
        code,
        targetScore,
        players: [
          { token, name: playerName, ws, connected: true },
          null,
        ],
        game: null,
        nextRoundReady: [false, false],
        createdAt: Date.now(),
        lastActivity: Date.now(),
      };
      rooms.set(code, room);
      socketMeta.set(ws, { roomCode: code, playerIndex: 0 });
      notifySuperadminEvent(playerName, wsIp, 'game.room_created', `Salon ${code} (score cible ${targetScore})`, 'normal');

      send(ws, {
        type: 'room_created',
        roomCode: code,
        playerIndex: 0,
        playerToken: token,
        targetScore,
      });
      return;
    }

    if (type === 'join_room') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const playerName = String(msg.playerName || 'Joueur 2').trim().slice(0, 20) || 'Joueur 2';
      const room = rooms.get(code);

      if (!room) {
        send(ws, { type: 'error', message: `Salon "${code}" introuvable.` });
        return;
      }
      if (room.players[1] !== null) {
        send(ws, { type: 'error', message: 'Ce salon est déjà complet.' });
        return;
      }

      const token = crypto.randomUUID();
      room.players[1] = { token, name: playerName, ws, connected: true };
      room.lastActivity = Date.now();
      socketMeta.set(ws, { roomCode: code, playerIndex: 1 });
      const p0Name = room.players[0]!.name;
      notifySuperadminEvent(
        `${p0Name} vs ${playerName}`,
        wsIp,
        'game.started',
        `Match en ligne : ${p0Name} contre ${playerName}\nSalon : ${code} · Objectif : ${room.targetScore} pts`,
        'normal',
      );

      room.game = createGame({
        targetScore: room.targetScore,
        playerNames: [p0Name, playerName],
        startingPlayer: 0,
      });

      send(ws, {
        type: 'room_joined',
        roomCode: code,
        playerIndex: 1,
        playerToken: token,
        targetScore: room.targetScore,
      });

      broadcastGameState(room);
      return;
    }

    if (type === 'reconnect') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const token = String(msg.playerToken || '');
      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: 'error', message: 'Salon expiré ou introuvable.' });
        return;
      }
      const idx = room.players.findIndex((p) => p?.token === token) as PlayerIndex | -1;
      if (idx === -1) {
        send(ws, { type: 'error', message: 'Session invalide.' });
        return;
      }
      const player = room.players[idx]!;
      player.ws = ws;
      player.connected = true;
      room.lastActivity = Date.now();
      socketMeta.set(ws, { roomCode: code, playerIndex: idx });

      if (room.game) {
        broadcastGameState(room);
      } else {
        send(ws, {
          type: 'room_created',
          roomCode: code,
          playerIndex: idx,
          playerToken: token,
          targetScore: room.targetScore,
        });
      }
      return;
    }

    const meta = socketMeta.get(ws);
    if (!meta) {
      send(ws, { type: 'error', message: 'Vous n’êtes pas dans un salon.' });
      return;
    }
    const room = rooms.get(meta.roomCode);
    if (!room || !room.game) {
      send(ws, { type: 'error', message: 'Partie non démarrée.' });
      return;
    }
    room.lastActivity = Date.now();

    if (type === 'play_card') {
      const cardId = String(msg.cardId || '');
      const captureIds = Array.isArray(msg.captureIds)
        ? msg.captureIds.map(String)
        : undefined;
      try {
        const prevPhase = room.game.phase;
        room.game = playCard(room.game, meta.playerIndex, cardId, captureIds);
        room.nextRoundReady = [false, false];
        if (prevPhase !== 'match_over' && room.game.phase === 'match_over') {
          const p0 = room.game.players[0];
          const p1 = room.game.players[1];
          const winName = room.game.winner !== null ? room.game.players[room.game.winner].name : 'Égalité';
          notifySuperadminEvent(
            winName,
            wsIp,
            'game.finished',
            `Match : ${p0.name} vs ${p1.name}\nGagnant : ${winName}\nScore final : ${p0.score} - ${p1.score}`,
            'high',
          );
        }
        broadcastGameState(room);
      } catch (err) {
        send(ws, {
          type: 'error',
          message: err instanceof Error ? err.message : 'Coup invalide.',
        });
      }
      return;
    }

    if (type === 'next_round') {
      if (room.game.phase !== 'round_over') return;
      room.nextRoundReady[meta.playerIndex] = true;
      if (room.nextRoundReady[0] && room.nextRoundReady[1]) {
        room.game = startNextRound(room.game);
        room.nextRoundReady = [false, false];
      }
      broadcastGameState(room);
      return;
    }

    if (type === 'rematch') {
      if (room.game.phase !== 'match_over') return;
      room.nextRoundReady[meta.playerIndex] = true;
      if (room.nextRoundReady[0] && room.nextRoundReady[1]) {
        const nextStarter: PlayerIndex = room.game.startingPlayer === 0 ? 1 : 0;
        const p0Name = room.players[0]!.name;
        const p1Name = room.players[1]!.name;
        room.game = createGame({
          targetScore: room.targetScore,
          playerNames: [p0Name, p1Name],
          startingPlayer: nextStarter,
        });
        room.nextRoundReady = [false, false];
        notifySuperadminEvent(
          `${p0Name} vs ${p1Name}`,
          wsIp,
          'game.rematch',
          `Revanche : ${p0Name} contre ${p1Name}\nSalon : ${room.code} · Objectif : ${room.targetScore} pts`,
          'normal',
        );
      }
      broadcastGameState(room);
    }
  });

  ws.on('close', () => {
    const meta = socketMeta.get(ws);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const player = room.players[meta.playerIndex];
    if (player && player.ws === ws) {
      player.connected = false;
      player.ws = null;
      const otherIdx: PlayerIndex = meta.playerIndex === 0 ? 1 : 0;
      const other = room.players[otherIdx];
      if (other?.ws) {
        send(other.ws, {
          type: 'opponent_status',
          connected: false,
        });
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`Chkobba server listening on http://localhost:${PORT}`);
});
