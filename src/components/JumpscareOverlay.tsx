import React, { useEffect } from 'react';
import { FIELD_GHOST_IMAGE } from '../data/mediaManifest';
import { soundManager } from '../engine/soundManager';
import { PendingJumpscare } from '../types/game';

interface Props {
  jumpscare: PendingJumpscare;
  onFinish: () => void;
}

export const JumpscareOverlay: React.FC<Props> = ({ jumpscare, onFinish }) => {
  useEffect(() => {
    soundManager.playSfx('jumpscare');
    const timer = window.setTimeout(onFinish, 1150);
    return () => window.clearTimeout(timer);
  }, [jumpscare, onFinish]);

  return (
    <div className="jumpscare-overlay" role="alert">
      <img
        src={FIELD_GHOST_IMAGE}
        alt="Jumpscare"
        style={{
          height: '86vh',
          filter: 'contrast(1.8) brightness(0.9)',
        }}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      <svg
        width="340"
        height="340"
        viewBox="0 0 200 200"
        aria-hidden="true"
        style={{ position: 'absolute', opacity: 0.92 }}
      >
        <ellipse cx="100" cy="100" rx="68" ry="84" fill="#070303" stroke="#d62828" strokeWidth="3" />
        <circle cx="72" cy="82" r="14" fill="#eef6ef" />
        <circle cx="128" cy="82" r="14" fill="#eef6ef" />
        <circle cx="72" cy="82" r="5" fill="#d62828" />
        <circle cx="128" cy="82" r="5" fill="#d62828" />
        <ellipse cx="100" cy="140" rx="22" ry="30" fill="#1a0202" stroke="#d62828" strokeWidth="2" />
      </svg>

      <div
        style={{
          position: 'absolute',
          bottom: 42,
          padding: '10px 22px',
          background: 'rgba(7,10,8,0.92)',
          border: '2px solid var(--color-danger)',
          color: '#fff',
          fontSize: 20,
          fontWeight: 700,
        }}
      >
        {jumpscare.captionTh}
      </div>
    </div>
  );
};
