import React, { useEffect, useRef, useState } from 'react';
import { AudioKey, FIELD_GHOST_IMAGE } from '../data/mediaManifest';
import { soundManager } from '../engine/soundManager';
import { PendingJumpscare } from '../types/game';

interface Props {
  jumpscare: PendingJumpscare;
  onFinish: () => void;
}

export const JumpscareOverlay: React.FC<Props> = ({ jumpscare, onFinish }) => {
  const imgSrc = jumpscare.imagePath ?? FIELD_GHOST_IMAGE;
  const [imgError, setImgError] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    setImgError(false);
  }, [imgSrc]);

  useEffect(() => {
    soundManager.playSfx('jumpscare');
    if (jumpscare.sfx && jumpscare.sfx !== 'jumpscare') {
      soundManager.playSfx(jumpscare.sfx as AudioKey);
    }
    const duration = jumpscare.durationMs ?? 1150;
    const timer = window.setTimeout(() => {
      onFinishRef.current();
    }, duration);
    return () => window.clearTimeout(timer);
  }, [jumpscare]);

  const isFullscreenPhoto = Boolean(jumpscare.imagePath) && !imgError;

  return (
    <div className="jumpscare-overlay" role="alert">
      {!imgError && (
        <img
          src={imgSrc}
          alt="Jumpscare"
          className={isFullscreenPhoto ? 'jumpscare-photo-full' : 'jumpscare-photo-cutout'}
          onError={() => setImgError(true)}
        />
      )}

      {imgError && (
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
      )}

      <div className="jumpscare-strobe" aria-hidden="true" />

      <div
        style={{
          position: 'absolute',
          bottom: 42,
          zIndex: 4,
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
