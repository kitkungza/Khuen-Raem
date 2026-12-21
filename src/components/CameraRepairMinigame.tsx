import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  { id: 'black', label: 'สายสีดำ (GND)', color: '#9aa69e' },
];

const RIGHT_ORDER: WireSpec['id'][] = ['yellow', 'black', 'red'];
const TARGET_MIN = 42;
const TARGET_MAX = 66;
const REQUIRED_HITS = 3;
const MAX_MISSES = 2; // > 2 misses (3rd miss) resets entire machine

export const CameraRepairMinigame: React.FC<Props> = ({
  targetCameraLabel,
  onSuccess,
  onCancel,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftPinRefs = useRef<Partial<Record<WireSpec['id'], HTMLButtonElement | null>>>({});
  const rightPinRefs = useRef<Partial<Record<WireSpec['id'], HTMLButtonElement | null>>>({});

  const [connectedWires, setConnectedWires] = useState<WireSpec['id'][]>([]);
  const [dragging, setDragging] = useState<{
    wireId: WireSpec['id'];
    x: number;
    y: number;
  } | null>(null);
  const [wireError, setWireError] = useState<string | null>(null);

  // Moving signal wave state
  const [wavePos, setWavePos] = useState(12);
  const wavePosRef = useRef(12);
  const waveDirRef = useRef(1);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [signalFeedback, setSignalFeedback] = useState<string | null>(null);

  const allWiresConnected = connectedWires.length === WIRES.length;
  const inLockZone = wavePos >= TARGET_MIN && wavePos <= TARGET_MAX;

  const getPinCenter = (el: HTMLElement | null) => {
    const board = boardRef.current;
    if (!board || !el) return null;
    const br = board.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    return {
      x: er.left - br.left + er.width / 2,
      y: er.top - br.top + er.height / 2,
    };
  };

  // Continuous moving wave animation once all wires are connected
  useEffect(() => {
    if (!allWiresConnected) return;
    let rafId = 0;
    let lastTime = performance.now();
    const speed = 64 + hits * 18; // slightly faster each successful hit

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      let next = wavePosRef.current + waveDirRef.current * speed * dt;
      if (next >= 100) {
        next = 100;
        waveDirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        waveDirRef.current = 1;
      }
      wavePosRef.current = next;
      setWavePos(next);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [allWiresConnected, hits]);

  const handleStopWave = useCallback(() => {
    if (!allWiresConnected) return;
    const pos = wavePosRef.current;
    if (pos >= TARGET_MIN && pos <= TARGET_MAX) {
      soundManager.playSfx('cameraTune');
      const nextHits = hits + 1;
      setHits(nextHits);
      setSignalFeedback(`ตรงจุดเขียว! (${nextHits}/${REQUIRED_HITS})`);
      if (nextHits >= REQUIRED_HITS) {
        onSuccess();
      }
    } else {
      soundManager.playSfx('static');
      const nextMiss = misses + 1;
      if (nextMiss > MAX_MISSES) {
        // Reset entire repair machine back to wire dragging
        setConnectedWires([]);
        setHits(0);
        setMisses(0);
        setSignalFeedback(null);
        setWireError('พลาดเกิน 2 ครั้ง! เครื่องรีเซ็ตใหม่ — ลากสายไฟอีกครั้ง');
      } else {
        setMisses(nextMiss);
        setSignalFeedback(`พลาด! (${nextMiss}/${MAX_MISSES})`);
      }
    }
  }, [allWiresConnected, hits, misses, onSuccess]);

  // Allow SPACE key to stop the signal wave
  useEffect(() => {
    if (!allWiresConnected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleStopWave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allWiresConnected, handleStopWave]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !boardRef.current) return;
    const br = boardRef.current.getBoundingClientRect();
    setDragging({
      ...dragging,
      x: e.clientX - br.left,
      y: e.clientY - br.top,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const { wireId } = dragging;
    setDragging(null);

    const dropEl = document.elementFromPoint(e.clientX, e.clientY);
    const termBtn = dropEl?.closest('[data-terminal-id]') as HTMLElement | null;
    const termId = termBtn?.dataset.terminalId as WireSpec['id'] | undefined;
    if (!termId || connectedWires.includes(termId)) return;

    if (termId !== wireId) {
      soundManager.playSfx('static');
      setWireError('ขั้วสายไม่ตรงสี! ลากไปเชื่อมกับสีเดียวกัน');
      return;
    }

    soundManager.playSfx('breaker');
    setWireError(null);
    setConnectedWires((prev) => [...prev, wireId]);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDragging(null)}
    >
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
                1. ลากสายไฟเชื่อมขั้วสีเดียวกัน • 2. กดหยุดคลื่นตรงจุดเขียว 3 ครั้ง
              </div>
            </div>
            <span className={`repair-status-tag ${allWiresConnected ? 'ok' : 'warn'}`}>
              {allWiresConnected ? 'SYNCING' : 'NO SIGNAL'}
            </span>
          </div>

          {/* Phase 1: Drag-and-drop SVG wires */}
          <div ref={boardRef} className="wire-drag-board">
            <svg className="wire-drag-svg" aria-hidden="true">
              {connectedWires.map((wireId) => {
                const spec = WIRES.find((w) => w.id === wireId)!;
                const a = getPinCenter(leftPinRefs.current[wireId] ?? null);
                const b = getPinCenter(rightPinRefs.current[wireId] ?? null);
                if (!a || !b) return null;
                return (
                  <line
                    key={wireId}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={spec.color}
                    strokeWidth={5}
                    strokeLinecap="round"
                  />
                );
              })}
              {dragging && (() => {
                const spec = WIRES.find((w) => w.id === dragging.wireId)!;
                const a = getPinCenter(leftPinRefs.current[dragging.wireId] ?? null);
                if (!a) return null;
                return (
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={dragging.x}
                    y2={dragging.y}
                    stroke={spec.color}
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray="6 4"
                  />
                );
              })()}
            </svg>

            <div className="wire-drag-col">
              <div className="realistic-col-label">ลากจากสายที่หลุด</div>
              {WIRES.map((wire) => {
                const done = connectedWires.includes(wire.id);
                return (
                  <button
                    key={wire.id}
                    ref={(el) => {
                      leftPinRefs.current[wire.id] = el;
                    }}
                    type="button"
                    disabled={done}
                    className={`wire-btn realistic-wire-btn wire-drag-node ${
                      done ? 'connected' : ''
                    }`}
                    style={{ borderLeft: `6px solid ${wire.color}` }}
                    onPointerDown={(e) => {
                      if (done || !boardRef.current) return;
                      const br = boardRef.current.getBoundingClientRect();
                      setWireError(null);
                      setDragging({
                        wireId: wire.id,
                        x: e.clientX - br.left,
                        y: e.clientY - br.top,
                      });
                    }}
                  >
                    <span>{done ? `✓ ${wire.label}` : wire.label}</span>
                    <span
                      className="wire-pin-dot"
                      style={{ backgroundColor: wire.color }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="wire-drag-col">
              <div className="realistic-col-label">ปล่อยที่ขั้วสีเดียวกัน</div>
              {RIGHT_ORDER.map((termId) => {
                const spec = WIRES.find((w) => w.id === termId)!;
                const done = connectedWires.includes(termId);
                return (
                  <button
                    key={termId}
                    ref={(el) => {
                      rightPinRefs.current[termId] = el;
                    }}
                    data-terminal-id={termId}
                    type="button"
                    disabled={done}
                    className={`wire-btn realistic-wire-btn wire-drag-node right ${
                      done ? 'connected' : ''
                    }`}
                    style={{ borderRight: `6px solid ${spec.color}` }}
                  >
                    <span
                      className="wire-pin-dot"
                      style={{ backgroundColor: spec.color }}
                    />
                    <span>
                      ขั้ว {termId.toUpperCase()} {done ? '(เชื่อมแล้ว)' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {wireError && <div className="realistic-wire-error">⚠ {wireError}</div>}

          {/* Phase 2: Moving signal wave stopper */}
          <div
            className="tuner-panel realistic-tuner-panel"
            style={{ opacity: allWiresConnected ? 1 : 0.48 }}
          >
            <div className="realistic-tuner-head">
              <span>หยุดคลื่นสัญญาณในโซนสีเขียว ({hits}/{REQUIRED_HITS})</span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  color: misses >= MAX_MISSES ? 'var(--color-danger)' : 'var(--text-muted)',
                }}
              >
                พลาด {misses}/{MAX_MISSES}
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
                className={`signal-wave-cursor ${inLockZone ? 'in-zone' : ''}`}
                style={{ left: `${wavePos}%` }}
              />
            </div>

            <div className="signal-wave-actions">
              <span className="signal-wave-feedback">
                {signalFeedback ??
                  (allWiresConnected
                    ? 'กด SPACE หรือคลิกปุ่มเมื่อคลื่นเข้าโซนเขียว'
                    : 'เชื่อมสายไฟให้ครบก่อน')}
              </span>
              <button
                type="button"
                className="btn-dvr-primary repair-bay-btn"
                disabled={!allWiresConnected}
                onClick={handleStopWave}
              >
                หยุดคลื่น [SPACE]
              </button>
            </div>
          </div>

          <div className="repair-bay-footer">
            <button
              type="button"
              className="btn-dvr-ghost repair-bay-btn"
              onClick={onCancel}
            >
              ถอยออก
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
