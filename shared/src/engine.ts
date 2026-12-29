import type {
  Card,
  CardValue,
  ClientGameState,
  GameState,
  PlayerIndex,
  RoundBreakdown,
  Suit,
  TargetScore,
} from './types.ts';

export const SUITS: Suit[] = ['dinari', 'koubba', 'sbata', 'baston'];
export const VALUES: CardValue[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({
        id: `${suit}-${value}`,
        suit,
        value,
      });
    }
  }
  return deck;
}

export function shuffleDeck(cards: Card[]): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Computes all valid capture options for playing `playedCard` onto `table`.
 * Tunisian Chkobba rule:
 * - If at least one single card on the table matches `playedCard.value`,
 *   the player MUST capture a single matching card (cannot take a sum instead).
 * - Otherwise, returns all subsets of 2+ cards on the table whose values sum to `playedCard.value`.
 */
export function getCaptureOptions(table: Card[], playedCard: Card): Card[][] {
  const singleMatches = table.filter((c) => c.value === playedCard.value);
  if (singleMatches.length > 0) {
    return singleMatches.map((c) => [c]);
  }

  const results: Card[][] = [];
  const target = playedCard.value;

  function backtrack(startIdx: number, currentSum: number, chosen: Card[]) {
    if (currentSum === target && chosen.length >= 2) {
      results.push([...chosen]);
      return;
    }
    if (currentSum >= target) {
      return;
    }
    for (let i = startIdx; i < table.length; i++) {
      const card = table[i];
      if (currentSum + card.value <= target) {
        chosen.push(card);
        backtrack(i + 1, currentSum + card.value, chosen);
        chosen.pop();
      }
    }
  }

  backtrack(0, 0, []);
  return results;
}

export function createGame(options: {
  targetScore: TargetScore;
  playerNames: [string, string];
  startingPlayer?: PlayerIndex;
}): GameState {
  const startingPlayer = options.startingPlayer ?? 0;
  const state: GameState = {
    roundNumber: 0,
    targetScore: options.targetScore,
    startingPlayer,
    currentTurn: startingPlayer,
    phase: 'playing',
    deck: [],
    table: [],
    players: [
      {
        name: options.playerNames[0],
        hand: [],
        captured: [],
        chkobbas: 0,
        score: 0,
      },
      {
        name: options.playerNames[1],
        hand: [],
        captured: [],
        chkobbas: 0,
        score: 0,
      },
    ],
    lastCapturePlayer: null,
    lastMove: null,
    roundHistory: [],
    winner: null,
  };

  return dealNewRound(state, startingPlayer);
}

export function dealNewRound(prevState: GameState, startingPlayer: PlayerIndex): GameState {
  const deck = shuffleDeck(createDeck());
  const table = deck.splice(0, 4);
  const hand0 = deck.splice(0, 3);
  const hand1 = deck.splice(0, 3);

  return {
    ...prevState,
    roundNumber: prevState.roundNumber + 1,
    startingPlayer,
    currentTurn: startingPlayer,
    phase: 'playing',
    deck,
    table,
    players: [
      {
        ...prevState.players[0],
        hand: hand0,
        captured: [],
        chkobbas: 0,
      },
      {
        ...prevState.players[1],
        hand: hand1,
        captured: [],
        chkobbas: 0,
      },
    ],
    lastCapturePlayer: null,
    lastMove: null,
  };
}

export function startNextRound(state: GameState): GameState {
  if (state.phase !== 'round_over') {
    throw new Error('Cannot start next round unless phase is round_over');
  }
  const nextStarter: PlayerIndex = state.startingPlayer === 0 ? 1 : 0;
  return dealNewRound(state, nextStarter);
}

export function computeRoundBreakdown(state: GameState): RoundBreakdown {
  const [p0, p1] = state.players;

  // 1. El Karta (most cards >= 21)
  const kartaCounts: [number, number] = [p0.captured.length, p1.captured.length];
  const kartaWinner: PlayerIndex | null =
    kartaCounts[0] > kartaCounts[1] ? 0 : kartaCounts[1] > kartaCounts[0] ? 1 : null;

  // 2. Ed-Dinari (most dinari >= 6)
  const dinari0 = p0.captured.filter((c) => c.suit === 'dinari').length;
  const dinari1 = p1.captured.filter((c) => c.suit === 'dinari').length;
  const dinariCounts: [number, number] = [dinari0, dinari1];
  const dinariWinner: PlayerIndex | null =
    dinari0 > dinari1 ? 0 : dinari1 > dinari0 ? 1 : null;

  // 3. El Haya (7 of dinari)
  const haya0 = p0.captured.some((c) => c.suit === 'dinari' && c.value === 7);
  const haya1 = p1.captured.some((c) => c.suit === 'dinari' && c.value === 7);
  const hayaWinner: PlayerIndex | null = haya0 ? 0 : haya1 ? 1 : null;

  // 4. El Bermila (most 7s, tie-break most 6s)
  const sevens0 = p0.captured.filter((c) => c.value === 7).length;
  const sevens1 = p1.captured.filter((c) => c.value === 7).length;
  const sixes0 = p0.captured.filter((c) => c.value === 6).length;
  const sixes1 = p1.captured.filter((c) => c.value === 6).length;

  let bermilaWinner: PlayerIndex | null = null;
  if (sevens0 > sevens1) bermilaWinner = 0;
  else if (sevens1 > sevens0) bermilaWinner = 1;
  else if (sixes0 > sixes1) bermilaWinner = 0;
  else if (sixes1 > sixes0) bermilaWinner = 1;

  // Total round points
  const roundPoints: [number, number] = [p0.chkobbas, p1.chkobbas];
  if (kartaWinner !== null) roundPoints[kartaWinner] += 1;
  if (dinariWinner !== null) roundPoints[dinariWinner] += 1;
  if (hayaWinner !== null) roundPoints[hayaWinner] += 1;
  if (bermilaWinner !== null) roundPoints[bermilaWinner] += 1;

  const totalScores: [number, number] = [
    p0.score + roundPoints[0],
    p1.score + roundPoints[1],
  ];

  return {
    roundNumber: state.roundNumber,
    karta: { winner: kartaWinner, counts: kartaCounts },
    dinari: { winner: dinariWinner, counts: dinariCounts },
    haya: { winner: hayaWinner },
    bermila: {
      winner: bermilaWinner,
      sevens: [sevens0, sevens1],
      sixes: [sixes0, sixes1],
    },
    chkobbas: [p0.chkobbas, p1.chkobbas],
    roundPoints,
    totalScores,
  };
}

export function playCard(
  state: GameState,
  playerIndex: PlayerIndex,
  cardId: string,
  chosenCaptureIds?: string[]
): GameState {
  if (state.phase !== 'playing') {
    throw new Error('La manche est terminée.');
  }
  if (state.currentTurn !== playerIndex) {
    throw new Error("Ce n'est pas votre tour.");
  }

  const player = state.players[playerIndex];
  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    throw new Error('Carte introuvable dans votre main.');
  }

  const playedCard = player.hand[cardIdx];
  const newHand = player.hand.filter((c) => c.id !== cardId);
  const captureOptions = getCaptureOptions(state.table, playedCard);

  let capturedCards: Card[] = [];
  let newTable: Card[];

  if (captureOptions.length === 0) {
    // No capture possible -> drop card on table
    newTable = [...state.table, playedCard];
  } else {
    let selectedOption: Card[] | undefined;

    if (chosenCaptureIds && chosenCaptureIds.length > 0) {
      const chosenSet = new Set(chosenCaptureIds);
      selectedOption = captureOptions.find(
        (opt) => opt.length === chosenSet.size && opt.every((c) => chosenSet.has(c.id))
      );
      if (!selectedOption) {
        throw new Error('Combinaison de prise invalide.');
      }
    } else if (captureOptions.length === 1) {
      selectedOption = captureOptions[0];
    } else {
      throw new Error('Plusieurs prises possibles : veuillez choisir les cartes à ramasser.');
    }

    const capturedSet = new Set(selectedOption.map((c) => c.id));
    capturedCards = [...selectedOption, playedCard];
    newTable = state.table.filter((c) => !capturedSet.has(c.id));
  }

  const otherIndex: PlayerIndex = playerIndex === 0 ? 1 : 0;
  const otherHand = state.players[otherIndex].hand;
  const isVeryLastCardOfRound =
    state.deck.length === 0 && newHand.length === 0 && otherHand.length === 0;

  // Chkobba if table cleared via capture and NOT the very last card of the round
  const isChkobba = capturedCards.length > 0 && newTable.length === 0 && !isVeryLastCardOfRound;

  const updatedPlayers: [typeof state.players[0], typeof state.players[1]] = [
    { ...state.players[0] },
    { ...state.players[1] },
  ];

  updatedPlayers[playerIndex] = {
    ...updatedPlayers[playerIndex],
    hand: newHand,
    captured:
      capturedCards.length > 0
        ? [...updatedPlayers[playerIndex].captured, ...capturedCards]
        : updatedPlayers[playerIndex].captured,
    chkobbas: updatedPlayers[playerIndex].chkobbas + (isChkobba ? 1 : 0),
  };

  let nextDeck = [...state.deck];
  let nextLastCapturePlayer =
    capturedCards.length > 0 ? playerIndex : state.lastCapturePlayer;

  const nextState: GameState = {
    ...state,
    deck: nextDeck,
    table: newTable,
    players: updatedPlayers,
    currentTurn: otherIndex,
    lastCapturePlayer: nextLastCapturePlayer,
    lastMove: {
      playerIndex,
      playedCard,
      capturedCards,
      isChkobba,
      timestamp: Date.now(),
    },
  };

  // Check if both hands are empty
  if (updatedPlayers[0].hand.length === 0 && updatedPlayers[1].hand.length === 0) {
    if (nextDeck.length > 0) {
      // Deal 3 more cards to each player
      nextState.players[0].hand = nextDeck.splice(0, 3);
      nextState.players[1].hand = nextDeck.splice(0, 3);
      nextState.deck = nextDeck;
    } else {
      // Round is over: remaining table cards go to lastCapturePlayer
      if (nextState.table.length > 0 && nextState.lastCapturePlayer !== null) {
        const lcp = nextState.lastCapturePlayer;
        nextState.players[lcp] = {
          ...nextState.players[lcp],
          captured: [...nextState.players[lcp].captured, ...nextState.table],
        };
        nextState.table = [];
      }

      const breakdown = computeRoundBreakdown(nextState);
      nextState.players[0].score = breakdown.totalScores[0];
      nextState.players[1].score = breakdown.totalScores[1];
      nextState.roundHistory = [...nextState.roundHistory, breakdown];

      const s0 = breakdown.totalScores[0];
      const s1 = breakdown.totalScores[1];
      if ((s0 >= nextState.targetScore || s1 >= nextState.targetScore) && s0 !== s1) {
        nextState.phase = 'match_over';
        nextState.winner = s0 > s1 ? 0 : 1;
      } else {
        nextState.phase = 'round_over';
      }
    }
  }

  return nextState;
}

export function toClientGameState(
  state: GameState,
  myIndex: PlayerIndex
): ClientGameState {
  return {
    roundNumber: state.roundNumber,
    targetScore: state.targetScore,
    startingPlayer: state.startingPlayer,
    currentTurn: state.currentTurn,
    phase: state.phase,
    deckCount: state.deck.length,
    table: state.table,
    players: [
      {
        name: state.players[0].name,
        handCount: state.players[0].hand.length,
        hand: myIndex === 0 ? state.players[0].hand : null,
        capturedCount: state.players[0].captured.length,
        dinariCount: state.players[0].captured.filter((c) => c.suit === 'dinari').length,
        chkobbas: state.players[0].chkobbas,
        score: state.players[0].score,
      },
      {
        name: state.players[1].name,
        handCount: state.players[1].hand.length,
        hand: myIndex === 1 ? state.players[1].hand : null,
        capturedCount: state.players[1].captured.length,
        dinariCount: state.players[1].captured.filter((c) => c.suit === 'dinari').length,
        chkobbas: state.players[1].chkobbas,
        score: state.players[1].score,
      },
    ],
    myIndex,
    lastCapturePlayer: state.lastCapturePlayer,
    lastMove: state.lastMove,
    roundHistory: state.roundHistory,
    winner: state.winner,
  };
}
