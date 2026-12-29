import React from 'react';
import { X } from 'lucide-react';

export const RulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>Règles de la Chkobba Tunisienne</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--muted)' }}>
          <p>
            <strong style={{ color: 'var(--cream)' }}>Le jeu :</strong> 40 cartes (1 à 7, 8=Mra, 9=Kaval, 10=Roi) réparties en 4 couleurs : <em>Dinari</em>, <em>Koubba</em>, <em>Sbata</em>, <em>Baston</em>.
          </p>
          <p>
            <strong style={{ color: 'var(--cream)' }}>Prendre des cartes :</strong> Posez 1 carte pour ramasser soit une carte de <strong>même valeur</strong> (prioritaire), soit plusieurs cartes dont la <strong>somme</strong> égale votre carte. Sinon, votre carte reste sur la table.
          </p>
          <p>
            <strong style={{ color: 'var(--cream)' }}>Chkobba (+1 pt) :</strong> Vider toute la table d’un seul coup rapporte 1 point bonus (sauf sur la toute dernière carte de la manche).
          </p>
          <p>
            <strong style={{ color: 'var(--cream)' }}>Comptage (4 pts + chkobbas) :</strong>
          </p>
          <ul style={{ paddingLeft: 18, margin: '6px 0' }}>
            <li><strong>El Karta :</strong> plus grand nombre de cartes (≥ 21) → +1 pt</li>
            <li><strong>Ed-Dinari :</strong> plus de cartes Dinari (≥ 6) → +1 pt</li>
            <li><strong>El Haya :</strong> le 7 de Dinari → +1 pt</li>
            <li><strong>El Bermila :</strong> plus de 7 (égalité départagée aux 6) → +1 pt</li>
          </ul>
          <p style={{ marginBottom: 0 }}>
            Le premier joueur à atteindre <strong>11</strong> ou <strong>21 points</strong> gagne la partie.
          </p>
        </div>
      </div>
    </div>
  );
};
