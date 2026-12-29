import React from 'react';
import type { ClientGameState, PlayerIndex } from '@shared/types';
import { Trophy, ArrowRight, RotateCcw } from 'lucide-react';

interface RoundModalProps {
  state: ClientGameState;
  isOnline: boolean;
  nextRoundReady: [boolean, boolean];
  onContinue: () => void;
  onExit: () => void;
}

export const RoundModal: React.FC<RoundModalProps> = ({
  state,
  isOnline,
  nextRoundReady,
  onContinue,
  onExit,
}) => {
  const latest = state.roundHistory[state.roundHistory.length - 1];
  if (!latest) return null;

  const isMatchOver = state.phase === 'match_over';
  const myIdx = state.myIndex;
  const oppIdx: PlayerIndex = myIdx === 0 ? 1 : 0;
  const myName = state.players[myIdx].name;
  const oppName = state.players[oppIdx].name;

  const iAmReady = isOnline && nextRoundReady[myIdx];

  const renderWinnerMark = (winner: PlayerIndex | null, colIdx: PlayerIndex, detail?: string) => {
    const won = winner === colIdx;
    return (
      <td className={won ? 'win-cell' : ''}>
        {won ? '✓ +1' : '—'}
        {detail ? <span style={{ fontSize: 11, opacity: 0.75, marginLeft: 4 }}>({detail})</span> : null}
      </td>
    );
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div style={{ textAlign: 'center', marginBottom: 12 }}>
          {isMatchOver ? (
            <>
              <Trophy size={42} color="#e2b857" style={{ marginBottom: 6 }} />
              <h2 style={{ margin: 0, fontSize: 24 }}>
                {state.winner === myIdx ? 'Victoire ! Mabrouk !' : `${oppName} remporte la partie !`}
              </h2>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 14 }}>
                Score final (objectif {state.targetScore} pts)
              </p>
            </>
          ) : (
            <>
              <h2 style={{ margin: 0, fontSize: 22 }}>Fin de la Manche {latest.roundNumber}</h2>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 13 }}>
                Objectif : {state.targetScore} points
              </p>
            </>
          )}
        </div>

        {/* Visual Score Progress Bars */}
        <div className="round-progress-grid">
          {[myIdx, oppIdx].map((idx) => {
            const name = state.players[idx].name;
            const total = latest.totalScores[idx];
            const pct = Math.min(100, Math.round((total / state.targetScore) * 100));
            return (
              <div key={idx} className="round-prog-item">
                <div className="round-prog-head">
                  <span>{name}</span>
                  <strong style={{ color: 'var(--gold)' }}>
                    {total} / {state.targetScore}
                  </strong>
                </div>
                <div className="round-prog-track">
                  <div className="round-prog-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <table className="score-table">
          <thead>
            <tr>
              <th>Catégorie</th>
              <th>{myName}</th>
              <th>{oppName}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>El Karta (cartes)</td>
              {renderWinnerMark(latest.karta.winner, myIdx, `${latest.karta.counts[myIdx]}`)}
              {renderWinnerMark(latest.karta.winner, oppIdx, `${latest.karta.counts[oppIdx]}`)}
            </tr>
            <tr>
              <td>Ed-Dinari (♦)</td>
              {renderWinnerMark(latest.dinari.winner, myIdx, `${latest.dinari.counts[myIdx]}`)}
              {renderWinnerMark(latest.dinari.winner, oppIdx, `${latest.dinari.counts[oppIdx]}`)}
            </tr>
            <tr>
              <td>El Haya (7♦)</td>
              {renderWinnerMark(latest.haya.winner, myIdx)}
              {renderWinnerMark(latest.haya.winner, oppIdx)}
            </tr>
            <tr>
              <td>El Bermila (7 & 6)</td>
              {renderWinnerMark(
                latest.bermila.winner,
                myIdx,
                `${latest.bermila.sevens[myIdx]}×7, ${latest.bermila.sixes[myIdx]}×6`
              )}
              {renderWinnerMark(
                latest.bermila.winner,
                oppIdx,
                `${latest.bermila.sevens[oppIdx]}×7, ${latest.bermila.sixes[oppIdx]}×6`
              )}
            </tr>
            <tr>
              <td>Chkobbas</td>
              <td className={latest.chkobbas[myIdx] > 0 ? 'win-cell' : ''}>
                +{latest.chkobbas[myIdx]}
              </td>
              <td className={latest.chkobbas[oppIdx] > 0 ? 'win-cell' : ''}>
                +{latest.chkobbas[oppIdx]}
              </td>
            </tr>
            <tr style={{ fontWeight: 700, borderTop: '2px solid rgba(255,255,255,0.18)' }}>
              <td>Points manche</td>
              <td className="win-cell">+{latest.roundPoints[myIdx]}</td>
              <td className="win-cell">+{latest.roundPoints[oppIdx]}</td>
            </tr>
            <tr style={{ fontWeight: 800, fontSize: 16 }}>
              <td>Score total</td>
              <td className="win-cell">{latest.totalScores[myIdx]}</td>
              <td className="win-cell">{latest.totalScores[oppIdx]}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary" onClick={onContinue} disabled={iAmReady}>
            {isMatchOver ? <RotateCcw size={18} /> : <ArrowRight size={18} />}
            {iAmReady
              ? "En attente de l'adversaire..."
              : isMatchOver
                ? 'Rejouer une partie'
                : 'Manche suivante'}
          </button>
          <button className="btn-secondary" onClick={onExit}>
            Retour au menu
          </button>
        </div>
      </div>
    </div>
  );
};
