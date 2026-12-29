import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Users,
  Copy,
  Check,
  Volume2,
  VolumeX,
  HelpCircle,
  LogOut,
  LogIn,
  Sparkles,
} from 'lucide-react';
import {
  createGame,
  getCaptureOptions,
  playCard,
  startNextRound,
  toClientGameState,
  chooseAiMove,
  type Card,
  type ClientGameState,
  type GameState,
  type PlayerIndex,
  type TargetScore,
} from '@shared/index';
import { PlayingCard, CardBack } from './components/PlayingCard';
import { RoundModal } from './components/RoundModal';
import { RulesModal } from './components/RulesModal';
import { sfx } from './sound';

type Screen = 'lobby' | 'waiting' | 'game';

export function App() {
  const [screen, setScreen] = useState<Screen>('lobby');
  const [playerName, setPlayerName] = useState<string>(
    () => localStorage.getItem('chkobba_name') || 'Oussama'
  );
  const [targetScore, setTargetScore] = useState<TargetScore>(11);
  const [joinCode, setJoinCode] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Mode state
  const [isOnline, setIsOnline] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [opponentConnected, setOpponentConnected] = useState(true);
  const [nextRoundReady, setNextRoundReady] = useState<[boolean, boolean]>([false, false]);

  // Local AI game state
  const [localGame, setLocalGame] = useState<GameState | null>(null);
  // Online client view state
  const [onlineState, setOnlineState] = useState<ClientGameState | null>(null);

  // UI state
  const [selectedHandCard, setSelectedHandCard] = useState<Card | null>(null);
  const [captureOptions, setCaptureOptions] = useState<Card[][]>([]);
  const [chkobbaBanner, setChkobbaBanner] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [ssoEnabled, setSsoEnabled] = useState(false);
  const [ssoUser, setSsoUser] = useState<{ name: string; email: string; avatar: string } | null>(null);
  const [savedSession, setSavedSession] = useState<{ roomCode: string; playerToken: string } | null>(() => {
    try {
      const raw = localStorage.getItem('chkobba_session');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const wsRef = useRef<WebSocket | null>(null);
  const lastTimestampRef = useRef<number>(0);
  const chkobbaTimerRef = useRef<number | null>(null);
  const openedSentRef = useRef<boolean>(false);
  const finishedKeyRef = useRef<string>('');

  const reportGameEvent = (event: 'game.opened' | 'game.started' | 'game.finished' | 'game.rematch', player: string, details: string) => {
    void fetch('/api/game-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, player, details }),
    }).catch(() => {});
  };

  const persistSession = (room: string, token: string) => {
    const s = { roomCode: room, playerToken: token };
    localStorage.setItem('chkobba_session', JSON.stringify(s));
    setSavedSession(s);
  };

  const clearSavedSession = () => {
    localStorage.removeItem('chkobba_session');
    setSavedSession(null);
  };

  // Handle SSO #token= callback and fetch user profile
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#token=')) {
      const token = decodeURIComponent(hash.slice('#token='.length));
      localStorage.setItem('chkobba_sso_token', token);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    fetch('/api/auth/config')
      .then((r) => r.json())
      .then((cfg) => setSsoEnabled(Boolean(cfg.ssoEnabled)))
      .catch(() => {});

    const storedToken = localStorage.getItem('chkobba_sso_token');
    let reported = false;
    if (storedToken) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${storedToken}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.user) {
            setSsoUser(data.user);
            if (data.user.name) setPlayerName(data.user.name);
            if (!openedSentRef.current) {
              openedSentRef.current = true;
              reportGameEvent('game.opened', data.user.email || data.user.name || 'Joueur', 'Ouverture de Chkobba (connecté SSO)');
            }
          } else {
            localStorage.removeItem('chkobba_sso_token');
            if (!openedSentRef.current) {
              openedSentRef.current = true;
              reportGameEvent('game.opened', localStorage.getItem('chkobba_name') || 'Visiteur', 'Ouverture de Chkobba');
            }
          }
        })
        .catch(() => {});
      reported = true;
    }
    if (!reported && !openedSentRef.current) {
      openedSentRef.current = true;
      reportGameEvent('game.opened', localStorage.getItem('chkobba_name') || 'Visiteur', 'Ouverture de Chkobba');
    }
  }, []);

  // Pre-fill room code from URL ?room=XXXXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setJoinCode(code.toUpperCase().slice(0, 6));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('chkobba_name', playerName);
  }, [playerName]);

  const gameView: ClientGameState | null = useMemo(() => {
    if (isOnline) return onlineState;
    if (localGame) return toClientGameState(localGame, 0);
    return null;
  }, [isOnline, onlineState, localGame]);

  // Report winner when a local match vs IA finishes
  useEffect(() => {
    if (!localGame || localGame.phase !== 'match_over') return;
    const key = `${localGame.roundNumber}:${localGame.players[0].score}:${localGame.players[1].score}:${localGame.lastMove?.timestamp || 0}`;
    if (finishedKeyRef.current === key) return;
    finishedKeyRef.current = key;
    const p0 = localGame.players[0];
    const p1 = localGame.players[1];
    const winName = localGame.winner !== null ? localGame.players[localGame.winner].name : 'Égalité';
    reportGameEvent(
      'game.finished',
      winName,
      `Match : ${p0.name} vs ${p1.name}\nGagnant : ${winName}\nScore final : ${p0.score} - ${p1.score}`,
    );
  }, [localGame]);

  // Trigger sound & Chkobba toast on new moves
  useEffect(() => {
    if (!gameView?.lastMove) return;
    if (gameView.lastMove.timestamp === lastTimestampRef.current) return;
    lastTimestampRef.current = gameView.lastMove.timestamp;

    if (gameView.lastMove.isChkobba) {
      sfx.chkobba();
      const who = gameView.players[gameView.lastMove.playerIndex].name;
      setChkobbaBanner(`CHKOBBA ! ${who} (+1)`);
      if (chkobbaTimerRef.current) {
        window.clearTimeout(chkobbaTimerRef.current);
      }
      chkobbaTimerRef.current = window.setTimeout(() => {
        setChkobbaBanner(null);
        chkobbaTimerRef.current = null;
      }, 1800);
    } else if (gameView.lastMove.capturedCards.length > 0) {
      sfx.capture();
    } else {
      sfx.playCard();
    }
  }, [gameView?.lastMove]);

  // AI Turn handler in local mode
  useEffect(() => {
    if (isOnline || !localGame) return;
    if (localGame.phase !== 'playing' || localGame.currentTurn !== 1) return;

    const timer = setTimeout(() => {
      try {
        const move = chooseAiMove(localGame, 1);
        setLocalGame((prev) => (prev ? playCard(prev, 1, move.cardId, move.captureIds) : prev));
      } catch (err) {
        console.error('AI move error:', err);
      }
    }, 650);

    return () => clearTimeout(timer);
  }, [isOnline, localGame]);

  const connectWs = (onOpen: (ws: WebSocket) => void, silentOnExpire = false) => {
    setError(null);
    if (wsRef.current) {
      wsRef.current.close();
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => onOpen(ws);
    ws.onerror = () => {
      if (!silentOnExpire) {
        setError('Impossible de se connecter au serveur multijoueur.');
      }
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'error') {
        const errText = String(msg.message || '');
        if (errText.includes('expiré') || errText.includes('introuvable') || errText.includes('Session invalide')) {
          clearSavedSession();
          if (silentOnExpire) return;
        }
        setError(errText);
        return;
      }
      if (msg.type === 'room_created') {
        setRoomCode(msg.roomCode);
        if (msg.playerToken) persistSession(msg.roomCode, msg.playerToken);
        setIsOnline(true);
        setOpponentConnected(false);
        setScreen('waiting');
        return;
      }
      if (msg.type === 'room_joined') {
        setRoomCode(msg.roomCode);
        if (msg.playerToken) persistSession(msg.roomCode, msg.playerToken);
        setIsOnline(true);
        setOpponentConnected(true);
        return;
      }
      if (msg.type === 'game_state') {
        setOnlineState(msg.state);
        setNextRoundReady(msg.nextRoundReady || [false, false]);
        setOpponentConnected(msg.opponentConnected ?? true);
        setSelectedHandCard(null);
        setCaptureOptions([]);
        setScreen('game');
        return;
      }
      if (msg.type === 'opponent_status') {
        setOpponentConnected(Boolean(msg.connected));
      }
    };
  };

  const handleResumeRoom = (session = savedSession, silent = false) => {
    if (!session) return;
    setRoomCode(session.roomCode);
    setIsOnline(true);
    connectWs((ws) => {
      ws.send(
        JSON.stringify({
          type: 'reconnect',
          roomCode: session.roomCode,
          playerToken: session.playerToken,
        })
      );
    }, silent);
  };

  // Auto-reconnect on initial load if a saved session exists
  useEffect(() => {
    if (savedSession) {
      handleResumeRoom(savedSession, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconnect automatically if mobile tab returns from sleep and WS closed
  useEffect(() => {
    const onVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        isOnline &&
        savedSession &&
        (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN)
      ) {
        handleResumeRoom(savedSession, true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, savedSession]);

  const handleStartAi = () => {
    setError(null);
    setIsOnline(false);
    setSelectedHandCard(null);
    setCaptureOptions([]);
    const cleanName = playerName.trim() || 'Joueur';
    finishedKeyRef.current = '';
    setLocalGame(
      createGame({
        targetScore,
        playerNames: [cleanName, 'IA Chkobba'],
        startingPlayer: 0,
      })
    );
    reportGameEvent(
      'game.started',
      `${cleanName} vs IA Chkobba`,
      `Match contre IA : ${cleanName} contre IA Chkobba\nObjectif : ${targetScore} pts`,
    );
    setScreen('game');
  };

  const handleCreateRoom = () => {
    const cleanName = playerName.trim() || 'Joueur 1';
    connectWs((ws) => {
      ws.send(
        JSON.stringify({
          type: 'create_room',
          playerName: cleanName,
          targetScore,
        })
      );
    });
  };

  const handleJoinRoom = () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setError('Veuillez saisir un code de salon valide.');
      return;
    }
    const cleanName = playerName.trim() || 'Joueur 2';
    connectWs((ws) => {
      ws.send(
        JSON.stringify({
          type: 'join_room',
          roomCode: code,
          playerName: cleanName,
        })
      );
    });
  };

  const submitPlayCard = (card: Card, captureIds?: string[]) => {
    setSelectedHandCard(null);
    setCaptureOptions([]);
    if (isOnline) {
      wsRef.current?.send(
        JSON.stringify({
          type: 'play_card',
          cardId: card.id,
          captureIds,
        })
      );
    } else if (localGame) {
      try {
        setLocalGame(playCard(localGame, 0, card.id, captureIds));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Coup invalide');
      }
    }
  };

  const handleCardClick = (card: Card) => {
    if (!gameView || gameView.phase !== 'playing') return;
    if (gameView.currentTurn !== gameView.myIndex) return;

    if (selectedHandCard?.id === card.id) {
      setSelectedHandCard(null);
      setCaptureOptions([]);
      return;
    }

    const opts = getCaptureOptions(gameView.table, card);
    if (opts.length <= 1) {
      submitPlayCard(card, opts[0]?.map((c) => c.id));
    } else {
      setSelectedHandCard(card);
      setCaptureOptions(opts);
    }
  };

  const handleContinueModal = () => {
    if (!gameView) return;
    if (isOnline) {
      wsRef.current?.send(
        JSON.stringify({
          type: gameView.phase === 'match_over' ? 'rematch' : 'next_round',
        })
      );
    } else if (localGame) {
      if (localGame.phase === 'match_over') {
        const nextStarter: PlayerIndex = localGame.startingPlayer === 0 ? 1 : 0;
        const p0Name = localGame.players[0].name;
        const p1Name = localGame.players[1].name;
        finishedKeyRef.current = '';
        setLocalGame(
          createGame({
            targetScore: localGame.targetScore,
            playerNames: [p0Name, p1Name],
            startingPlayer: nextStarter,
          })
        );
        reportGameEvent(
          'game.rematch',
          `${p0Name} vs ${p1Name}`,
          `Revanche : ${p0Name} contre ${p1Name}\nObjectif : ${localGame.targetScore} pts`,
        );
      } else {
        setLocalGame(startNextRound(localGame));
      }
    }
  };

  const handleExit = () => {
    if (onlineState?.phase === 'match_over') {
      clearSavedSession();
    }
    wsRef.current?.close();
    wsRef.current = null;
    setLocalGame(null);
    setOnlineState(null);
    setIsOnline(false);
    setRoomCode('');
    setSelectedHandCard(null);
    setCaptureOptions([]);
    setError(null);
    setScreen('lobby');
  };

  const toggleMute = () => {
    sfx.muted = !muted;
    setMuted(!muted);
  };

  const copyInviteLink = () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const highlightedTableIds = useMemo(() => {
    const set = new Set<string>();
    captureOptions.forEach((opt) => opt.forEach((c) => set.add(c.id)));
    return set;
  }, [captureOptions]);

  return (
    <div className="app-shell">
      {screen === 'lobby' && (
        <div className="lobby-wrap">
          <div className="lobby-card">
            <div className="brand-header">
              <span className="brand-badge">Jeu Tunisien • 2 Joueurs</span>
              <h1 className="brand-title">Chkobba</h1>
              <p className="brand-sub">Affrontez un ami en ligne ou défiez l’IA tunisienne</p>
            </div>

            {error && <div className="error-banner">{error}</div>}

            {savedSession && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleResumeRoom(savedSession, false)}
                  style={{ flex: 1 }}
                >
                  Reprendre la partie ({savedSession.roomCode})
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={clearSavedSession}
                  title="Oublier cette partie"
                >
                  ✕
                </button>
              </div>
            )}

            {ssoUser ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(226, 184, 87, 0.12)',
                  border: '1px solid rgba(226, 184, 87, 0.35)',
                  marginBottom: 14,
                  fontSize: 13,
                }}
              >
                <span>
                  Connecté : <strong style={{ color: 'var(--gold)' }}>{ssoUser.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('chkobba_sso_token');
                    setSsoUser(null);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--muted)',
                    fontSize: 12,
                    textDecoration: 'underline',
                  }}
                >
                  Déconnexion
                </button>
              </div>
            ) : ssoEnabled ? (
              <a
                href="/api/auth/login"
                className="btn-secondary"
                style={{ textDecoration: 'none', marginBottom: 14 }}
              >
                <LogIn size={17} />
                Se connecter avec oussamma.tn
              </a>
            ) : null}

            <div className="form-group">
              <label className="form-label">Votre pseudo</label>
              <input
                className="text-input"
                value={playerName}
                maxLength={20}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Ex: Oussama"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Score cible</label>
              <div className="seg-row">
                <button
                  type="button"
                  className={`seg-btn ${targetScore === 11 ? 'active' : ''}`}
                  onClick={() => setTargetScore(11)}
                >
                  11 points (Classique)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${targetScore === 21 ? 'active' : ''}`}
                  onClick={() => setTargetScore(21)}
                >
                  21 points (Longue)
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn-primary" onClick={handleCreateRoom}>
                <Users size={18} />
                Créer un salon en ligne (2 joueurs)
              </button>

              <button className="btn-secondary" onClick={handleStartAi}>
                <Bot size={18} />
                Jouer en solo contre l’IA
              </button>
            </div>

            <div className="divider">ou rejoindre un salon</div>

            <div className="join-row">
              <input
                className="text-input"
                value={joinCode}
                maxLength={6}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="CODE"
              />
              <button className="btn-secondary" onClick={handleJoinRoom}>
                Rejoindre
              </button>
            </div>

            <div style={{ marginTop: 18, textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => setShowRules(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--muted)',
                  fontSize: 13,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <HelpCircle size={15} /> Voir les règles de la Chkobba
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'waiting' && (
        <div className="lobby-wrap">
          <div className="lobby-card" style={{ textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 6px' }}>Salon créé !</h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
              Partagez ce code avec votre adversaire ({targetScore} points)
            </p>

            <div className="room-code-box">
              <div style={{ fontSize: 12, color: 'var(--muted)', textTransform: 'uppercase' }}>
                Code du salon
              </div>
              <div className="room-code-val">{roomCode}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn-primary" onClick={copyInviteLink}>
                {copied ? <Check size={18} /> : <Copy size={18} />}
                {copied ? 'Lien copié !' : "Copier le lien d'invitation"}
              </button>
              <button className="btn-secondary" onClick={handleExit}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'game' && gameView && (() => {
        const myIdx = gameView.myIndex;
        const oppIdx: PlayerIndex = myIdx === 0 ? 1 : 0;
        const me = gameView.players[myIdx];
        const opp = gameView.players[oppIdx];
        const isMyTurn = gameView.currentTurn === myIdx && gameView.phase === 'playing';
        const isOppTurn = gameView.currentTurn === oppIdx && gameView.phase === 'playing';

        return (
          <div className="table-layout">
            {/* Unified Top Match Scoreboard */}
            <header className="scoreboard-top">
              <div className={`score-side ${isMyTurn ? 'turn-active' : ''}`}>
                <div className="player-avatar small">{me.name[0]?.toUpperCase()}</div>
                <div className="score-side-info">
                  <span className="score-side-name">{me.name}</span>
                  <span className="score-side-pts">{me.score}</span>
                </div>
              </div>

              <div className="scoreboard-center">
                <div className="match-meta-pill">
                  M{gameView.roundNumber} • Obj. {gameView.targetScore}
                </div>
                <div className="hud-actions">
                  <button className="icon-btn sm" onClick={toggleMute} title={muted ? 'Activer le son' : 'Couper le son'}>
                    {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                  <button className="icon-btn sm" onClick={() => setShowRules(true)} title="Règles">
                    <HelpCircle size={15} />
                  </button>
                  <button className="icon-btn sm" onClick={handleExit} title="Quitter">
                    <LogOut size={15} />
                  </button>
                </div>
              </div>

              <div className={`score-side right ${isOppTurn ? 'turn-active' : ''}`}>
                <div className="score-side-info right">
                  <span className="score-side-name">
                    {opp.name}
                    {isOnline && !opponentConnected && (
                      <span style={{ color: 'var(--danger)', marginLeft: 4 }}>• Off</span>
                    )}
                  </span>
                  <span className="score-side-pts">{opp.score}</span>
                </div>
                <div className="player-avatar small">{opp.name[0]?.toUpperCase()}</div>
              </div>
            </header>

            {/* Opponent Zone */}
            <div className="opponent-zone">
              <div className="round-stats-strip">
                <span>🃏 {opp.capturedCount} cartes</span>
                <span>♦ {opp.dinariCount} dinari</span>
                {opp.chkobbas > 0 && <span className="chk-pill">★ {opp.chkobbas} chkobba</span>}
              </div>
              <div className="hand-row opp-hand">
                {Array.from({ length: opp.handCount }).map((_, i) => (
                  <CardBack key={i} small />
                ))}
              </div>
            </div>

            {/* Center Felt Terrain */}
            <main className="center-felt">
              <div className="table-status-row">
                <span className="talon-pill">
                  <span className="talon-dot" />
                  Talon : <strong>{gameView.deckCount}</strong>
                </span>
                <span className={`turn-chip ${isMyTurn ? 'my-turn' : ''}`}>
                  {isMyTurn ? 'À votre tour' : `Tour de ${opp.name}`}
                </span>
              </div>

              {gameView.table.length === 0 ? (
                <div className="empty-table-msg">Table vide</div>
              ) : (
                <div className="table-cards-grid">
                  {gameView.table.map((card) => (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      highlighted={highlightedTableIds.has(card.id)}
                    />
                  ))}
                </div>
              )}

              {gameView.lastMove && (
                <div className="last-move-ticker">
                  <strong>{gameView.players[gameView.lastMove.playerIndex].name}</strong>{' '}
                  {gameView.lastMove.capturedCards.length > 0 ? 'a ramassé avec' : 'a posé'}{' '}
                  <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
                    {gameView.lastMove.playedCard.value} {gameView.lastMove.playedCard.suit}
                  </span>
                  {gameView.lastMove.isChkobba && (
                    <span className="chk-pill" style={{ marginLeft: 6 }}>
                      CHKOBBA !
                    </span>
                  )}
                </div>
              )}
            </main>

            {/* Capture Disambiguation Bar */}
            {selectedHandCard && captureOptions.length > 1 && (
              <div className="capture-bar">
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)' }}>
                  <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Prise pour {selectedHandCard.value} :
                </span>
                {captureOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    className="capture-opt-btn"
                    onClick={() =>
                      submitPlayCard(
                        selectedHandCard,
                        opt.map((c) => c.id)
                      )
                    }
                  >
                    {opt.map((c) => `${c.value} ${c.suit}`).join(' + ')}
                  </button>
                ))}
              </div>
            )}

            {/* Player Hand & Live Round Stats */}
            <div className="player-zone">
              <div className="hand-row">
                {me.hand?.map((card) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    playable={isMyTurn}
                    selected={selectedHandCard?.id === card.id}
                    onClick={() => handleCardClick(card)}
                  />
                ))}
              </div>
              <div className="round-stats-strip my-stats">
                <span>🃏 {me.capturedCount} cartes</span>
                <span>♦ {me.dinariCount} dinari</span>
                {me.chkobbas > 0 && <span className="chk-pill">★ {me.chkobbas} chkobba</span>}
              </div>
            </div>
          </div>
        );
      })()}

      {chkobbaBanner && (
        <div className="chkobba-toast" onClick={() => setChkobbaBanner(null)}>
          {chkobbaBanner}
        </div>
      )}

      {gameView && (gameView.phase === 'round_over' || gameView.phase === 'match_over') && (
        <RoundModal
          state={gameView}
          isOnline={isOnline}
          nextRoundReady={nextRoundReady}
          onContinue={handleContinueModal}
          onExit={handleExit}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}

export default App;
