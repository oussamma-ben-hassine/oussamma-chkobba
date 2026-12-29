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

const SUIT_META: Record<Suit, { color: string; accent: string; label: string }> = {
  dinari: { color: '#b87604', accent: '#f5b82e', label: 'Dinari' },
  koubba: { color: '#a81c1c', accent: '#e03e3e', label: 'Koubba' },
  sbata: { color: '#16355e', accent: '#2f66ad', label: 'Sbata' },
  baston: { color: '#1a5c32', accent: '#2e8b4e', label: 'Baston' },
};

function PipSvg({ suit, size = 20 }: { suit: Suit; size?: number }) {
  if (suit === 'dinari') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <circle cx="18" cy="18" r="15" fill="#f7be38" stroke="#8f5800" strokeWidth="2.2" />
        <circle cx="18" cy="18" r="11" fill="#ffe58f" stroke="#a66804" strokeWidth="1.2" />
        <path
          d="M18 8 L20.4 14.2 L27 14.5 L21.8 18.6 L23.5 25 L18 21.3 L12.5 25 L14.2 18.6 L9 14.5 L15.6 14.2 Z"
          fill="#a66804"
        />
      </svg>
    );
  }
  if (suit === 'koubba') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <path
          d="M8 6 H28 L25.5 16.5 C24.5 21.5 21 24 18 24 C15 24 11.5 21.5 10.5 16.5 Z"
          fill="#d93232"
          stroke="#751010"
          strokeWidth="1.8"
        />
        <path d="M12 10 H24" stroke="#ffd27d" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="16" y="24" width="4" height="5.5" fill="#b88418" stroke="#751010" strokeWidth="1.2" />
        <path d="M10 30 H26 L24.5 33 H11.5 Z" fill="#d93232" stroke="#751010" strokeWidth="1.4" />
      </svg>
    );
  }
  if (suit === 'sbata') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <path
          d="M18 3 C20 9 20.5 16 19.5 24 H16.5 C15.5 16 16 9 18 3 Z"
          fill="#3264a8"
          stroke="#102542"
          strokeWidth="1.6"
        />
        <path d="M18 5 V23" stroke="#b9d6ff" strokeWidth="1.1" />
        <path d="M10 23 Q18 26 26 23" stroke="#c99322" strokeWidth="3.2" strokeLinecap="round" />
        <rect x="16.5" y="25" width="3" height="6" rx="1" fill="#8c5e08" />
        <circle cx="18" cy="32" r="2.2" fill="#c99322" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <path
        d="M15 30 L16.2 8 C16.3 5 19.7 5 19.8 8 L21 30 Z"
        fill="#2e7d47"
        stroke="#103d1f"
        strokeWidth="1.6"
      />
      <circle cx="18" cy="8" r="4.2" fill="#46a364" stroke="#103d1f" strokeWidth="1.5" />
      <path d="M14.5 15 H21.5 M14.8 21 H21.2 M15 27 H21" stroke="#e2b857" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function FigureIllustration({ suit, value }: { suit: Suit; value: 8 | 9 | 10 }) {
  const { color, accent } = SUIT_META[suit];
  const robeColor = color;
  const trimColor = '#e2b857';

  if (value === 8) {
    // El Mra (Dame)
    return (
      <svg viewBox="0 0 64 82" className="figure-svg">
        {/* Robe */}
        <path d="M16 78 L22 44 H42 L48 78 Z" fill={robeColor} stroke="#2a1e0e" strokeWidth="1.6" />
        <path d="M27 44 L32 78 L37 44" fill={trimColor} opacity="0.85" />
        {/* Veil / Headscarf */}
        <path d="M21 34 C21 20 43 20 43 34 L45 46 H19 Z" fill="#f2e4c4" stroke="#2a1e0e" strokeWidth="1.4" />
        {/* Face */}
        <circle cx="32" cy="31" r="8" fill="#f5cfa0" stroke="#2a1e0e" strokeWidth="1.3" />
        {/* Diadem */}
        <path d="M24 25 L28 20 L32 23 L36 20 L40 25 Z" fill={trimColor} stroke="#2a1e0e" strokeWidth="1.1" />
        {/* Suit emblem held */}
        <g transform="translate(40, 46) scale(0.55)">
          <PipSvg suit={suit} size={36} />
        </g>
      </svg>
    );
  }

  if (value === 9) {
    // El Kaval (Cavalier)
    return (
      <svg viewBox="0 0 64 82" className="figure-svg">
        {/* Horse body */}
        <path
          d="M12 68 C12 52 24 48 38 48 C46 48 52 54 52 68 L45 68 L44 58 L22 58 L20 68 Z"
          fill="#7a4b2a"
          stroke="#2a1e0e"
          strokeWidth="1.5"
        />
        {/* Horse head */}
        <path d="M38 50 L46 34 L54 38 L50 48 L44 52 Z" fill="#7a4b2a" stroke="#2a1e0e" strokeWidth="1.5" />
        {/* Rider torso */}
        <path d="M22 49 L25 31 H37 L39 49 Z" fill={robeColor} stroke="#2a1e0e" strokeWidth="1.5" />
        {/* Rider head & plumed helmet */}
        <circle cx="31" cy="24" r="6.5" fill="#f5cfa0" stroke="#2a1e0e" strokeWidth="1.3" />
        <path d="M24 22 C24 14 38 14 38 22 Z" fill={accent} stroke="#2a1e0e" strokeWidth="1.3" />
        <path d="M31 15 C36 9 43 11 44 17" stroke={trimColor} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* Suit emblem */}
        <g transform="translate(8, 30) scale(0.52)">
          <PipSvg suit={suit} size={36} />
        </g>
      </svg>
    );
  }

  // 10 - Ech-Chayeb / Le Roi
  return (
    <svg viewBox="0 0 64 82" className="figure-svg">
      {/* Royal cloak */}
      <path d="M12 78 L18 42 H46 L52 78 Z" fill={robeColor} stroke="#2a1e0e" strokeWidth="1.7" />
      <path d="M24 42 H40 L38 78 H26 Z" fill={trimColor} opacity="0.9" />
      {/* Beard & face */}
      <circle cx="32" cy="30" r="8.5" fill="#f5cfa0" stroke="#2a1e0e" strokeWidth="1.4" />
      <path d="M24 32 C24 42 40 42 40 32 C37 36 27 36 24 32 Z" fill="#e8e2d5" stroke="#2a1e0e" strokeWidth="1.1" />
      {/* Crown */}
      <path d="M22 23 L24 13 L29 19 L32 11 L35 19 L40 13 L42 23 Z" fill={trimColor} stroke="#2a1e0e" strokeWidth="1.3" />
      {/* Suit emblem */}
      <g transform="translate(41, 44) scale(0.55)">
        <PipSvg suit={suit} size={36} />
      </g>
    </svg>
  );
}

// Pip coordinates (x%, y%) inside the card inner frame for values 1..7
const PIP_POSITIONS: Record<number, Array<[number, number, boolean?]>> = {
  1: [[50, 50]],
  2: [
    [50, 24],
    [50, 76, true],
  ],
  3: [
    [50, 22],
    [50, 50],
    [50, 78, true],
  ],
  4: [
    [30, 24],
    [70, 24],
    [30, 76, true],
    [70, 76, true],
  ],
  5: [
    [30, 23],
    [70, 23],
    [50, 50],
    [30, 77, true],
    [70, 77, true],
  ],
  6: [
    [30, 22],
    [70, 22],
    [30, 50],
    [70, 50],
    [30, 78, true],
    [70, 78, true],
  ],
  7: [
    [30, 22],
    [70, 22],
    [30, 50],
    [70, 50],
    [50, 36],
    [30, 78, true],
    [70, 78, true],
  ],
};

function getRankShort(value: number): string {
  if (value === 1) return '1';
  if (value === 8) return '8';
  if (value === 9) return '9';
  if (value === 10) return '10';
  return String(value);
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
  const isHaya = card.suit === 'dinari' && card.value === 7;
  const isFigure = card.value >= 8;
  const pipSize = card.value === 1 ? (small ? 24 : 38) : small ? 11 : 17;

  return (
    <div
      onClick={onClick}
      className={[
        'card-item',
        'tunisian-card',
        playable ? 'playable' : '',
        selected ? 'selected' : '',
        highlighted ? 'highlighted' : '',
        small ? 'small' : '',
        isHaya ? 'haya-card' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ color: meta.color }}
      title={`${card.value} ${meta.label}${isHaya ? ' (El Haya)' : ''}`}
    >
      {/* Traditional inner frame */}
      <div className="card-inner-frame" style={{ borderColor: `${meta.color}44` }}>
        {isFigure ? (
          <FigureIllustration suit={card.suit} value={card.value as 8 | 9 | 10} />
        ) : (
          <div className="pip-field">
            {PIP_POSITIONS[card.value].map(([x, y, flip], idx) => (
              <div
                key={idx}
                className="pip-slot"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: `translate(-50%, -50%) ${flip ? 'rotate(180deg)' : ''}`,
                }}
              >
                <PipSvg suit={card.suit} size={pipSize} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top-left corner index */}
      <div className="card-corner">
        <span>{getRankShort(card.value)}</span>
      </div>

      {/* Bottom-right corner index */}
      <div className="card-corner bottom">
        <span>{getRankShort(card.value)}</span>
      </div>
    </div>
  );
};

export const CardBack: React.FC<{ small?: boolean }> = ({ small }) => (
  <div className={`card-back ${small ? 'small' : ''}`}>
    <div className="card-back-pattern">
      <svg viewBox="0 0 60 90" className="card-back-svg">
        <rect x="4" y="4" width="52" height="82" rx="4" fill="none" stroke="#e2b857" strokeWidth="1.2" opacity="0.7" />
        <path d="M30 22 L40 45 L30 68 L20 45 Z" fill="none" stroke="#e2b857" strokeWidth="1.4" opacity="0.8" />
        <circle cx="30" cy="45" r="7" fill="#e2b857" opacity="0.75" />
      </svg>
    </div>
  </div>
);
