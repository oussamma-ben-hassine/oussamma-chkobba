import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeck,
  createGame,
  getCaptureOptions,
  playCard,
  computeRoundBreakdown,
  chooseAiMove,
} from './index.ts';
import type { Card, GameState } from './types.ts';

const c = (suit: Card['suit'], value: Card['value']): Card => ({
  id: `${suit}-${value}`,
  suit,
  value,
});

test('createDeck produces 40 unique cards', () => {
  const deck = createDeck();
  assert.equal(deck.length, 40);
  const ids = new Set(deck.map((x) => x.id));
  assert.equal(ids.size, 40);
});

test('getCaptureOptions enforces single-card priority over sums', () => {
  const table = [c('dinari', 7), c('koubba', 3), c('sbata', 4)];
  const played = c('baston', 7);
  const options = getCaptureOptions(table, played);
  assert.equal(options.length, 1);
  assert.equal(options[0].length, 1);
  assert.equal(options[0][0].id, 'dinari-7');
});

test('getCaptureOptions finds all valid sum combinations when no single match exists', () => {
  const table = [c('dinari', 2), c('koubba', 5), c('sbata', 3), c('baston', 4)];
  const played = c('dinari', 7);
  const options = getCaptureOptions(table, played);
  assert.equal(options.length, 2); // 2+5 and 3+4
});

test('playCard detects Chkobba when table is cleared mid-round', () => {
  const state: GameState = {
    roundNumber: 1,
    targetScore: 11,
    startingPlayer: 0,
    currentTurn: 0,
    phase: 'playing',
    deck: [c('baston', 1)],
    table: [c('dinari', 3), c('koubba', 4)],
    players: [
      { name: 'Ali', hand: [c('sbata', 7), c('dinari', 2)], captured: [], chkobbas: 0, score: 0 },
      { name: 'Sami', hand: [c('baston', 5)], captured: [], chkobbas: 0, score: 0 },
    ],
    lastCapturePlayer: null,
    lastMove: null,
    roundHistory: [],
    winner: null,
  };

  const next = playCard(state, 0, 'sbata-7');
  assert.equal(next.table.length, 0);
  assert.equal(next.players[0].chkobbas, 1);
  assert.equal(next.lastMove?.isChkobba, true);
});

test('playCard does NOT award Chkobba on the very last card of the round', () => {
  const state: GameState = {
    roundNumber: 1,
    targetScore: 11,
    startingPlayer: 0,
    currentTurn: 0,
    phase: 'playing',
    deck: [],
    table: [c('dinari', 7)],
    players: [
      { name: 'Ali', hand: [c('sbata', 7)], captured: [], chkobbas: 0, score: 0 },
      { name: 'Sami', hand: [], captured: [], chkobbas: 0, score: 0 },
    ],
    lastCapturePlayer: 1,
    lastMove: null,
    roundHistory: [],
    winner: null,
  };

  const next = playCard(state, 0, 'sbata-7');
  assert.equal(next.phase, 'round_over');
  assert.equal(next.players[0].chkobbas, 0);
  assert.equal(next.lastMove?.isChkobba, false);
});

test('computeRoundBreakdown awards Karta, Dinari, Haya, and Bermila', () => {
  const state: GameState = {
    roundNumber: 1,
    targetScore: 11,
    startingPlayer: 0,
    currentTurn: 0,
    phase: 'round_over',
    deck: [],
    table: [],
    players: [
      {
        name: 'Ali',
        hand: [],
        captured: [
          c('dinari', 7), // Haya + 7 + dinari
          c('koubba', 7), // 7
          c('sbata', 7),  // 7 -> Bermila
          ...Array.from({ length: 6 }, (_, i) => c('dinari', ((i + 1) as Card['value']))).filter(
            (x) => x.value !== 7
          ),
          ...Array.from({ length: 15 }, (_, i) => c('baston', (((i % 10) + 1) as Card['value']))),
        ],
        chkobbas: 1,
        score: 0,
      },
      {
        name: 'Sami',
        hand: [],
        captured: [c('baston', 7), c('koubba', 6)],
        chkobbas: 0,
        score: 0,
      },
    ],
    lastCapturePlayer: 0,
    lastMove: null,
    roundHistory: [],
    winner: null,
  };

  const b = computeRoundBreakdown(state);
  assert.equal(b.karta.winner, 0);
  assert.equal(b.dinari.winner, 0);
  assert.equal(b.haya.winner, 0);
  assert.equal(b.bermila.winner, 0);
  assert.equal(b.roundPoints[0], 5); // 4 base + 1 chkobba
  assert.equal(b.roundPoints[1], 0);
});

test('AI chooses a valid move in a fresh game', () => {
  const game = createGame({ targetScore: 11, playerNames: ['Joueur', 'IA'] });
  const move = chooseAiMove(game, 0);
  const next = playCard(game, 0, move.cardId, move.captureIds);
  assert.equal(next.currentTurn, 1);
});
