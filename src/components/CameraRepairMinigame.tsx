import React, { useState } from 'react';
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
  { id: 'red', label: 'สายสีแดง (ไฟเลี้ยง +12V)', color: '#d62828' },
  { id: 'yellow', label: 'สายสีเหลือง (สัญญาณภาพ BNC)', color: '#e09f3e' },
  { id: 'black', label: 'สายสีดำ (กราวด์ GND)', color: '#8f9a92' },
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
      <div className="camera-junction-box">
        <span className="cabinet-bolt tl" aria-hidden="true" />
        <span className="cabinet-bolt tr" aria-hidden="true" />
        <span className="cabinet-bolt bl" aria-hidden="true" />
        <span className="cabinet-bolt br" aria-hidden="true" />

        <div className="steel-box-title">
          <div>
            <h3>ซ่อมกล่องสัญญาณกล้อง {targetCameraLabel}</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              ขั้นที่ 1: ต่อสายให้ตรงขั้ว • ขั้นที่ 2: จูนคลื่นเข้าโซนสีเขียว
            </div>
          </div>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              color: allWiresConnected ? 'var(--color-ok)' : 'var(--color-warning)',
            }}
          >
            {allWiresConnected ? 'WIRES OK' : 'NO SIGNAL'}
          </span>
        </div>

        {/* Phase 1: Color wire matching */}
        <div className="wire-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              สายที่หลุด
            </div>
            {WIRES.map((wire) => {
              const done = connectedWires.includes(wire.id);
              const selected = selectedWire === wire.id;
              return (
                <button
                  key={wire.id}
                  type="button"
                  disabled={done}
                  className={`wire-btn ${selected ? 'selected' : ''} ${
                    done ? 'connected' : ''
                  }`}
                  style={{ borderLeft: `6px solid ${wire.color}` }}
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              ขั้วต่อบนแผงกล้อง
            </div>
            {(['yellow', 'black', 'red'] as WireSpec['id'][]).map((termId) => {
              const spec = WIRES.find((w) => w.id === termId)!;
              const done = connectedWires.includes(termId);
              return (
                <button
                  key={termId}
                  type="button"
                  disabled={done}
                  className={`wire-btn ${done ? 'connected' : ''}`}
                  style={{ borderRight: `6px solid ${spec.color}` }}
                  onClick={() => handleTerminalClick(termId)}
                >
                  ขั้ว {termId.toUpperCase()} {done ? '(ต่อแล้ว)' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {wireError && (
          <div style={{ color: 'var(--color-danger)', fontSize: 13, marginBottom: 10 }}>
            ⚠ {wireError}
          </div>
        )}

        {/* Phase 2: Signal Frequency Tuner */}
        <div className="tuner-panel" style={{ opacity: allWiresConnected ? 1 : 0.45 }}>
          <div className="tuner-preview-crt">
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

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>จูนความถี่สัญญาณภาพ</span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                color: inLockZone ? 'var(--color-ok)' : 'var(--color-warning)',
              }}
            >
              {frequency} MHz {inLockZone ? '[SIGNAL LOCK READY]' : ''}
            </span>
          </div>

          <div className="tuner-meter">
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

        <div
          style={{
            marginTop: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <button type="button" className="btn-dvr-ghost" onClick={onCancel}>
            ถอยออก
          </button>
          <button
            type="button"
            className="btn-dvr-primary"
            disabled={!allWiresConnected || !inLockZone}
            onClick={handleLockSignal}
          >
            ยืนยันล็อกสัญญาณกล้อง
          </button>
        </div>
      </div>
    </div>
  );
};
