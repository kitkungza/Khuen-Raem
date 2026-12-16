import React, { useEffect } from 'react';

interface Props {
  onDone: () => void;
}

export const TransitionCard: React.FC<Props> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2800);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  return (
    <div className="transition-card-screen" onClick={onDone}>
      <div className="transition-card-title">คืนถัดมา เริ่มงาน</div>
      <div className="transition-card-sub">
        คลิกหรือรอสักครู่เพื่อเข้าสู่ป้อมยาม อาคาร 6...
      </div>
    </div>
  );
};
