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

const SUIT_LABEL: Record<Suit, string> = {
  dinari: 'Dinari',
  koubba: 'Koubba',
  sbata: 'Sbata',
  baston: 'Baston',
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  playable,
  selected,
  highlighted,
  small,
  onClick,
}) => {
  const isHaya = card.suit === 'dinari' && card.value === 7;

  return (
    <div
      onClick={onClick}
      className={[
        'card-item',
        'card-svg-wrap',
        playable ? 'playable' : '',
        selected ? 'selected' : '',
        highlighted ? 'highlighted' : '',
        small ? 'small' : '',
        isHaya ? 'haya-card' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      title={`${card.value} ${SUIT_LABEL[card.suit]}${isHaya ? ' (El Haya)' : ''}`}
    >
      <img
        src={`/cards/${card.id}.svg`}
        alt={`${card.value} ${SUIT_LABEL[card.suit]}`}
        className="card-img"
        draggable={false}
      />
      {card.value >= 8 && <span className="card-fig-badge">{card.value}</span>}
    </div>
  );
};

export const CardBack: React.FC<{ small?: boolean }> = ({ small }) => (
  <div className={`card-back card-svg-wrap ${small ? 'small' : ''}`}>
    <img
      src="/cards/back.svg"
      alt="Dos de carte Chkobba"
      className="card-img"
      draggable={false}
    />
  </div>
);
