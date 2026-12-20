import React, { useEffect, useRef, useState } from 'react';
import { BREAKER_PANEL_OPEN_IMAGE } from '../data/mediaManifest';
import { soundManager } from '../engine/soundManager';

interface Props {
  floorLabel: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const BREAKER_LABELS = [
  'MAIN 01 — ไฟโถงทางเดิน',
  'MAIN 02 — ห้องเรียนฝั่งซ้าย',
  'MAIN 03 — ห้องเรียนฝั่งขวา',
  'CCTV PWR — ระบบกล้องวงจรปิด',
  'AUX — ไฟฉุกเฉินประจำชั้น',
];

export const BreakerMinigame: React.FC<Props> = ({
  floorLabel,
  onSuccess,
  onCancel,
}) => {
  // Start with breakers 2, 3, 4 tripped off
  const [switches, setSwitches] = useState<boolean[]>([
    true,
    false,
    false,
    false,
    true,
  ]);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const allOn = switches.every(Boolean);

  useEffect(() => {
    if (!allOn) return;
    soundManager.playSfx('cameraTune');
    const timer = window.setTimeout(() => {
      onSuccessRef.current();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [allOn]);

  const toggleSwitch = (index: number) => {
    if (allOn) return;
    soundManager.playSfx('breaker');
    setSwitches((prev) =>
      prev.map((val, i) => (i === index ? !val : val))
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="repair-photo-modal breaker-photo-modal">
        <img
          src={BREAKER_PANEL_OPEN_IMAGE}
          alt="ตู้ควบคุมไฟฟ้าเปิดฝา"
          className="repair-photo-bg"
          draggable={false}
        />

        <div className="repair-photo-bay breaker-photo-bay">
          <div className="repair-bay-header">
            <div>
              <h3>ตู้ควบคุมไฟฟ้า — {floorLabel}</h3>
              <div className="repair-bay-sub">
                สับเบรกเกอร์ที่ทริป (สีแดง) ให้กลับมา ON ทั้งหมด
              </div>
            </div>
            <span
              className={`repair-status-tag ${allOn ? 'ok' : 'danger'}`}
            >
              {allOn ? 'POWER RESTORED' : 'TRIPPED'}
            </span>
          </div>

          <div className="breaker-list realistic-breaker-list">
            {BREAKER_LABELS.map((label, idx) => {
              const isOn = switches[idx];
              return (
                <div key={label} className="breaker-row realistic-breaker-row">
                  <span className="breaker-tape realistic-breaker-tape">
                    {label}
                  </span>
                  <div className="breaker-controls">
                    <span className={`led-indicator ${isOn ? 'on' : 'off'}`} />
                    <button
                      type="button"
                      disabled={allOn}
                      className={`breaker-switch-btn realistic-switch-btn ${
                        isOn ? 'is-on' : ''
                      }`}
                      onClick={() => toggleSwitch(idx)}
                    >
                      {isOn ? 'ON ▲' : 'OFF ▼'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="repair-bay-footer">
            <span className="repair-bay-counter">
              เปิดแล้ว {switches.filter(Boolean).length} / {switches.length} ตัว
            </span>
            {allOn ? (
              <button
                type="button"
                className="btn-dvr-primary repair-bay-btn"
                onClick={() => onSuccessRef.current()}
              >
                จ่ายไฟสำเร็จ — ปิดฝาตู้
              </button>
            ) : (
              <button
                type="button"
                className="btn-dvr-ghost repair-bay-btn"
                onClick={onCancel}
              >
                ปิดฝาตู้ไฟ
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
