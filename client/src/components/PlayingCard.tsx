import React from 'react';
import type { Card, Suit } from '@shared/types';

interface PlayingCardProps {
  card: Card;
  playable?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  small?: boolean;
  onClick?: () => void;
}

const SUIT_META: Record<Suit, { color: string; label: string }> = {
  dinari: { color: '#d4900a', label: 'Dinari' },
  koubba: { color: '#c42b2b', label: 'Koubba' },
  sbata: { color: '#1b365d', label: 'Sbata' },
  baston: { color: '#1f6b3b', label: 'Baston' },
};

function SuitIcon({ suit, size = 26 }: { suit: Suit; size?: number }) {
  if (suit === 'dinari') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="13" fill="#f5b82e" stroke="#b57407" strokeWidth="2" />
        <circle cx="16" cy="16" r="8" fill="#ffe17d" stroke="#b57407" strokeWidth="1.2" />
        <path d="M16 10 L18 14 L22 16 L18 18 L16 22 L14 18 L10 16 L14 14 Z" fill="#b57407" />
      </svg>
    );
  }
  if (suit === 'koubba') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <path
          d="M8 6 H24 L22 15 C21 19 18 21 16 21 C14 21 11 19 10 15 Z"
          fill="#d63636"
          stroke="#8c1616"
          strokeWidth="1.6"
        />
        <rect x="14.2" y="21" width="3.6" height="5" fill="#8c1616" />
        <rect x="10" y="26" width="12" height="3" rx="1.2" fill="#d63636" stroke="#8c1616" strokeWidth="1.2" />
      </svg>
    );
  }
  if (suit === 'sbata') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <path d="M16 3 L19 9 L17.5 22 H14.5 L13 9 Z" fill="#2b548f" stroke="#142947" strokeWidth="1.5" />
        <rect x="9" y="21" width="14" height="3" rx="1.2" fill="#c9972c" stroke="#7a5710" strokeWidth="1.2" />
        <rect x="14.5" y="24" width="3" height="5" rx="1" fill="#7a5710" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect x="13.5" y="4" width="5" height="24" rx="2.5" fill="#2d7a47" stroke="#144524" strokeWidth="1.5" />
      <circle cx="16" cy="9" r="4" fill="#46a364" stroke="#144524" strokeWidth="1.4" />
      <path d="M11 16 H21 M12 21 H20" stroke="#e2b857" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function getRankLabel(value: number): string | null {
  if (value === 1) return 'As';
  if (value === 8) return 'Mra';
  if (value === 9) return 'Kaval';
  if (value === 10) return 'Roi';
  return null;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  playable,
  selected,
  highlighted,
  small,
  onClick,
}) => {
  const meta = SUIT_META[card.suit];
  const rankLabel = getRankLabel(card.value);
  const isHaya = card.suit === 'dinari' && card.value === 7;

  return (
    <div
      onClick={onClick}
      className={[
        'card-item',
        playable ? 'playable' : '',
        selected ? 'selected' : '',
        highlighted ? 'highlighted' : '',
        small ? 'small' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ color: meta.color }}
      title={`${card.value} ${meta.label}${isHaya ? ' (El Haya)' : ''}`}
    >
      <div className="card-corner">
        <span>{card.value}</span>
        <SuitIcon suit={card.suit} size={small ? 10 : 13} />
      </div>

      <div className="card-center">
        <SuitIcon suit={card.suit} size={small ? 22 : 34} />
        {rankLabel && !small && <span className="card-rank-label">{rankLabel}</span>}
        {isHaya && !small && (
          <span className="card-rank-label" style={{ color: '#b57407' }}>
            ★ Haya
          </span>
        )}
      </div>

      <div className="card-corner bottom">
        <span>{card.value}</span>
      </div>
    </div>
  );
};

export const CardBack: React.FC<{ small?: boolean }> = ({ small }) => (
  <div className={`card-back ${small ? 'small' : ''}`}>
    <div className="card-back-pattern" />
  </div>
);
