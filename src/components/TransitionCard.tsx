import React, { useEffect, useState } from 'react';

interface Props {
  onDone: () => void;
}

export const TransitionCard: React.FC<Props> = ({ onDone }) => {
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setIsFadingOut(true), 2400);
    const doneTimer = window.setTimeout(onDone, 2900);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  return (
    <div
      className={`transition-card-screen ${isFadingOut ? 'is-fading-out' : ''}`}
      onClick={onDone}
    >
      <div className="transition-card-title">คืนที่ 1</div>
      <div className="transition-card-sub">
        คลิกหรือรอสักครู่เพื่อเข้าสู่ป้อมยาม อาคาร 6...
      </div>
    </div>
  );
};
