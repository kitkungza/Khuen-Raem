import React, { useState } from 'react';
import { CAMERA_BOX_OPEN_IMAGE } from '../data/mediaManifest';
import { soundManager } from '../engine/soundManager';

interface Props {
  targetCameraLabel: string;
  onSuccess: () => void;
  onCancel: () => void;
}

interface WireSpec {
  id: 'red' | 'yellow' | 'black';
  label: string;
  color: string;
}

const WIRES: WireSpec[] = [
  { id: 'red', label: 'สายสีแดง (+12V)', color: '#d62828' },
  { id: 'yellow', label: 'สายสีเหลือง (BNC)', color: '#e09f3e' },
  { id: 'black', label: 'สายสีดำ (GND)', color: '#8f9a92' },
];

const TARGET_MIN = 62;
const TARGET_MAX = 78;

export const CameraRepairMinigame: React.FC<Props> = ({
  targetCameraLabel,
  onSuccess,
  onCancel,
}) => {
  const [selectedWire, setSelectedWire] = useState<WireSpec['id'] | null>(null);
  const [connectedWires, setConnectedWires] = useState<WireSpec['id'][]>([]);
  const [wireError, setWireError] = useState<string | null>(null);
  const [frequency, setFrequency] = useState<number>(28);

  const allWiresConnected = connectedWires.length === WIRES.length;
  const inLockZone = frequency >= TARGET_MIN && frequency <= TARGET_MAX;
  const targetCenter = (TARGET_MIN + TARGET_MAX) / 2;
  const signalClarity = allWiresConnected
    ? Math.max(0, Math.min(1, 1 - Math.abs(frequency - targetCenter) / 48))
    : 0;
  const staticOpacity = Number((0.92 - signalClarity * 0.84).toFixed(2));

  const handleTerminalClick = (terminalId: WireSpec['id']) => {
    if (connectedWires.includes(terminalId)) return;
    if (!selectedWire) {
      setWireError('กรุณาคลิกเลือกสายฝั่งซ้ายก่อน');
      return;
    }
    if (selectedWire !== terminalId) {
      soundManager.playSfx('static');
      setWireError('ขั้วสายไม่ตรงสี! เสียบเข้าขั้วสีเดียวกัน');
      setSelectedWire(null);
      return;
    }

    soundManager.playSfx('breaker');
    setWireError(null);
    setConnectedWires((prev) => [...prev, terminalId]);
    setSelectedWire(null);
  };

  const handleLockSignal = () => {
    if (!allWiresConnected || !inLockZone) return;
    soundManager.playSfx('cameraTune');
    onSuccess();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="repair-photo-modal camera-photo-modal">
        <img
          src={CAMERA_BOX_OPEN_IMAGE}
          alt="กล่องสัญญาณกล้องวงจรปิดเปิดฝา"
          className="repair-photo-bg"
          draggable={false}
        />

        <div className="repair-photo-bay camera-photo-bay">
          <div className="repair-bay-header">
            <div>
              <h3>กล่องสัญญาณกล้อง {targetCameraLabel}</h3>
              <div className="repair-bay-sub">
                1. ต่อสายให้ตรงขั้ว • 2. จูนคลื่นเข้าโซนสีเขียว
              </div>
            </div>
            <span
              className={`repair-status-tag ${allWiresConnected ? 'ok' : 'warn'}`}
            >
              {allWiresConnected ? 'WIRES OK' : 'NO SIGNAL'}
            </span>
          </div>

          {/* Phase 1: Color wire matching */}
          <div className="wire-grid realistic-wire-grid">
            <div className="realistic-wire-col">
              <div className="realistic-col-label">สายที่หลุด</div>
              {WIRES.map((wire) => {
                const done = connectedWires.includes(wire.id);
                const selected = selectedWire === wire.id;
                return (
                  <button
                    key={wire.id}
                    type="button"
                    disabled={done}
                    className={`wire-btn realistic-wire-btn ${
                      selected ? 'selected' : ''
                    } ${done ? 'connected' : ''}`}
                    style={{ borderLeft: `5px solid ${wire.color}` }}
                    onClick={() => {
                      setWireError(null);
                      setSelectedWire(wire.id);
                    }}
                  >
                    {done ? `✓ ${wire.label}` : wire.label}
                  </button>
                );
              })}
            </div>

            <div className="realistic-wire-col">
              <div className="realistic-col-label">ขั้วต่อบนแผงกล้อง</div>
              {(['yellow', 'black', 'red'] as WireSpec['id'][]).map((termId) => {
                const spec = WIRES.find((w) => w.id === termId)!;
                const done = connectedWires.includes(termId);
                return (
                  <button
                    key={termId}
                    type="button"
                    disabled={done}
                    className={`wire-btn realistic-wire-btn ${
                      done ? 'connected' : ''
                    }`}
                    style={{ borderRight: `5px solid ${spec.color}` }}
                    onClick={() => handleTerminalClick(termId)}
                  >
                    ขั้ว {termId.toUpperCase()} {done ? '(ต่อแล้ว)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {wireError && (
            <div className="realistic-wire-error">⚠ {wireError}</div>
          )}

          {/* Phase 2: Signal Frequency Tuner */}
          <div
            className="tuner-panel realistic-tuner-panel"
            style={{ opacity: allWiresConnected ? 1 : 0.48 }}
          >
            <div className="tuner-preview-crt realistic-tuner-crt">
              <div className="tuner-preview-scene">
                <span style={{ color: inLockZone ? '#59a96a' : '#7e8f83' }}>
                  {!allWiresConnected
                    ? 'NO VIDEO INPUT — CONNECT WIRES'
                    : inLockZone
                    ? '● SYNC LOCKED — FEED CLEAR'
                    : 'SEARCHING CARRIER SIGNAL...'}
                </span>
              </div>
              <div
                className="tuner-preview-static"
                style={{ opacity: staticOpacity }}
              />
            </div>

            <div className="realistic-tuner-head">
              <span>จูนความถี่สัญญาณภาพ</span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  color: inLockZone ? 'var(--color-ok)' : 'var(--color-warning)',
                }}
              >
                {frequency} MHz {inLockZone ? '[LOCK READY]' : ''}
              </span>
            </div>

            <div className="tuner-meter realistic-tuner-meter">
              <div
                className="tuner-target-zone"
                style={{
                  left: `${TARGET_MIN}%`,
                  width: `${TARGET_MAX - TARGET_MIN}%`,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${frequency}%`,
                  width: 3,
                  background: inLockZone ? '#59a96a' : '#d62828',
                }}
              />
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={frequency}
              disabled={!allWiresConnected}
              onChange={(e) => setFrequency(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#e09f3e' }}
            />
          </div>

          <div className="repair-bay-footer">
            <button
              type="button"
              className="btn-dvr-ghost repair-bay-btn"
              onClick={onCancel}
            >
              ถอยออก
            </button>
            <button
              type="button"
              className="btn-dvr-primary repair-bay-btn"
              disabled={!allWiresConnected || !inLockZone}
              onClick={handleLockSignal}
            >
              ยืนยันล็อกสัญญาณกล้อง
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
