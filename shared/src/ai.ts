import { getCaptureOptions } from './engine.ts';
import type { Card, GameState, PlayerIndex } from './types.ts';

export interface AiMove {
  cardId: string;
  captureIds?: string[];
}

function scoreCardValue(card: Card): number {
  let score = 1;
  if (card.suit === 'dinari') score += 3;
  if (card.value === 7) score += 6;
  if (card.value === 6) score += 2.5;
  if (card.suit === 'dinari' && card.value === 7) score += 25; // El Haya
  return score;
}

/**
 * Chooses a smart move for the AI player in Tunisian Chkobba.
 */
export function chooseAiMove(state: GameState, aiIndex: PlayerIndex): AiMove {
  const aiPlayer = state.players[aiIndex];
  const hand = aiPlayer.hand;
  if (hand.length === 0) {
    throw new Error('AI has no cards to play');
  }

  let bestMove: AiMove = { cardId: hand[0].id };
  let bestScore = -Infinity;

  const isVeryLastCard =
    state.deck.length === 0 &&
    state.players[0].hand.length + state.players[1].hand.length === 1;

  for (const card of hand) {
    const options = getCaptureOptions(state.table, card);

    if (options.length === 0) {
      // Dropping a card onto the table: minimize value given away & avoid leaving <= 10 sum
      const newTable = [...state.table, card];
      const tableSum = newTable.reduce((acc, c) => acc + c.value, 0);

      let dropScore = -scoreCardValue(card) * 1.5;
      // Avoid leaving a table sum <= 10 (risk of opponent Chkobba)
      if (tableSum <= 10) {
        dropScore -= 18;
      }
      // Prefer dropping high figures (8, 9, 10) if not dinari since they can't be summed easily
      if (card.value >= 8 && card.suit !== 'dinari') {
        dropScore += 2;
      }

      if (dropScore > bestScore) {
        bestScore = dropScore;
        bestMove = { cardId: card.id };
      }
    } else {
      for (const option of options) {
        let captureScore = scoreCardValue(card);
        for (const c of option) {
          captureScore += scoreCardValue(c);
        }
        // Bonus for capturing more cards (El Karta)
        captureScore += option.length * 1.5;

        const remainingTable = state.table.filter(
          (t) => !option.some((o) => o.id === t.id)
        );
        // Huge bonus for Chkobba
        if (remainingTable.length === 0 && !isVeryLastCard) {
          captureScore += 35;
        } else {
          // Slight penalty if remaining table sum <= 10 (sets up opponent Chkobba)
          const remSum = remainingTable.reduce((acc, c) => acc + c.value, 0);
          if (remSum > 0 && remSum <= 10) {
            captureScore -= 8;
          }
        }

        if (captureScore > bestScore) {
          bestScore = captureScore;
          bestMove = {
            cardId: card.id,
            captureIds: option.map((c) => c.id),
          };
        }
      }
    }
  }

  return bestMove;
}
