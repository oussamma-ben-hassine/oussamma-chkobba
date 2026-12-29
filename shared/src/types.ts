export type Suit = 'dinari' | 'koubba' | 'sbata' | 'baston';

export type CardValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface Card {
  id: string;
  suit: Suit;
  value: CardValue;
}

export type PlayerIndex = 0 | 1;

export type TargetScore = 11 | 21;

export type GamePhase = 'playing' | 'round_over' | 'match_over';

export interface PlayerState {
  name: string;
  hand: Card[];
  captured: Card[];
  chkobbas: number;
  score: number;
}

export interface RoundBreakdown {
  roundNumber: number;
  karta: { winner: PlayerIndex | null; counts: [number, number] };
  dinari: { winner: PlayerIndex | null; counts: [number, number] };
  haya: { winner: PlayerIndex | null };
  bermila: { winner: PlayerIndex | null; sevens: [number, number]; sixes: [number, number] };
  chkobbas: [number, number];
  roundPoints: [number, number];
  totalScores: [number, number];
}

export interface LastMoveInfo {
  playerIndex: PlayerIndex;
  playedCard: Card;
  capturedCards: Card[];
  isChkobba: boolean;
  timestamp: number;
}

export interface GameState {
  roundNumber: number;
  targetScore: TargetScore;
  startingPlayer: PlayerIndex;
  currentTurn: PlayerIndex;
  phase: GamePhase;
  deck: Card[];
  table: Card[];
  players: [PlayerState, PlayerState];
  lastCapturePlayer: PlayerIndex | null;
  lastMove: LastMoveInfo | null;
  roundHistory: RoundBreakdown[];
  winner: PlayerIndex | null;
}

/**
 * Public view of the game state sent to a specific player over WebSocket.
 * Opponent's hand cards are hidden (only card count is exposed).
 */
export interface ClientPlayerView {
  name: string;
  handCount: number;
  hand: Card[] | null;
  capturedCount: number;
  dinariCount: number;
  chkobbas: number;
  score: number;
}

export interface ClientGameState {
  roundNumber: number;
  targetScore: TargetScore;
  startingPlayer: PlayerIndex;
  currentTurn: PlayerIndex;
  phase: GamePhase;
  deckCount: number;
  table: Card[];
  players: [ClientPlayerView, ClientPlayerView];
  myIndex: PlayerIndex;
  lastCapturePlayer: PlayerIndex | null;
  lastMove: LastMoveInfo | null;
  roundHistory: RoundBreakdown[];
  winner: PlayerIndex | null;
}
