import React, { useEffect, useRef, useState } from 'react';
import { getAnomalyById } from '../data/anomalies';
import { CAMERAS, getCameraById } from '../data/cameras';
import { getMissionById } from '../data/missions';
import {
  formatShiftTime,
  MAX_FALSE_REPORTS,
  MAX_IGNORED_ROUNDS,
  PREP_END_MINUTE,
} from '../engine/gameEngine';
import { AudioKey } from '../data/mediaManifest';
import { soundManager } from '../engine/soundManager';
import { useFullscreen } from '../hooks/useFullscreen';
import { CameraId, GameState, HitboxRect } from '../types/game';
import { PlaceholderCameraScene } from './PlaceholderCameraScene';
import { SanityPulseGauge } from './SanityPulseGauge';

interface Props {
  state: GameState;
  devDrawEnabled: boolean;
  onDrawnHitbox?: (rect: HitboxRect) => void;
  onSwitchCamera: (cameraId: CameraId) => void;
  onStepCamera: (direction: -1 | 1) => void;
  onReportPoint: (xPct: number, yPct: number) => void;
  onDrinkCoffee: () => void;
  onToggleRules: () => void;
  onEnterFieldMission: () => void;
  onBackToRoom?: () => void;
}

const HOLD_DURATION_MS = 1150;

export const CctvMonitorScreen: React.FC<Props> = ({
  state,
  devDrawEnabled,
  onDrawnHitbox,
  onSwitchCamera,
  onStepCamera,
  onReportPoint,
  onDrinkCoffee,
  onToggleRules,
  onEnterFieldMission,
  onBackToRoom,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const onReportPointRef = useRef(onReportPoint);
  onReportPointRef.current = onReportPoint;
  const lastViewedScareRef = useRef<string | null>(null);

  const [switchFlashKey, setSwitchFlashKey] = useState(0);
  const [isGlitching, setIsGlitching] = useState(false);
  const [holdState, setHoldState] = useState<{
    xPct: number;
    yPct: number;
    progress: number;
  } | null>(null);
  const holdCoordsRef = useRef<{ xPct: number; yPct: number } | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } =
    useFullscreen();

  const [devDragStart, setDevDragStart] = useState<{ x: number; y: number } | null>(
    null
  );
  const [devPreviewRect, setDevPreviewRect] = useState<HitboxRect | null>(null);

  const currentCam = getCameraById(state.currentCamera);
  const isBroken = state.brokenCameras.includes(state.currentCamera);
  const prevCameraRef = useRef<CameraId>(state.currentCamera);
  const prevBrokenRef = useRef<boolean>(isBroken);
  const activeOnCam = state.activeAnomalies.find(
    (a) => a.cameraId === state.currentCamera
  );
  const activeAnomalyDef = activeOnCam
    ? getAnomalyById(activeOnCam.anomalyId)
    : undefined;
  const activeMission = getMissionById(state.activeMissionId);

  // Flash static overlay when camera switches
  useEffect(() => {
    setSwitchFlashKey((k) => k + 1);
    setHoldState(null);
  }, [state.currentCamera]);

  // Brief TV glitch animation + SFX right before currently viewed camera loses signal
  useEffect(() => {
    const sameCam = prevCameraRef.current === state.currentCamera;
    const justBroke = sameCam && !prevBrokenRef.current && isBroken;
    prevCameraRef.current = state.currentCamera;
    prevBrokenRef.current = isBroken;

    if (!sameCam || !isBroken) {
      setIsGlitching(false);
      return;
    }
    if (!justBroke) return;

    setIsGlitching(true);
    soundManager.playSfx('tvGlitch');
    const timer = window.setTimeout(() => setIsGlitching(false), 800);
    return () => window.clearTimeout(timer);
  }, [state.currentCamera, isBroken]);

  // Loop TVnoise.mp3 while a broken camera is showing NO SIGNAL
  useEffect(() => {
    soundManager.setBrokenNoiseRunning(isBroken && !isGlitching && !state.rulesOpen);
    return () => soundManager.setBrokenNoiseRunning(false);
  }, [isBroken, isGlitching, state.rulesOpen]);

  // Trigger optional on-view SFX once when opening an anomaly like jump01 / cat
  useEffect(() => {
    if (isBroken || state.rulesOpen || !activeAnomalyDef?.onViewSfx) {
      lastViewedScareRef.current = null;
      return;
    }
    const viewKey = `${state.currentCamera}:${activeAnomalyDef.id}`;
    if (lastViewedScareRef.current === viewKey) return;
    lastViewedScareRef.current = viewKey;
    soundManager.playSfx(activeAnomalyDef.onViewSfx as AudioKey);
  }, [isBroken, state.rulesOpen, state.currentCamera, activeAnomalyDef]);

  // Keyboard shortcuts: A/D or ArrowLeft/ArrowRight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.rulesOpen || state.pendingJumpscare) return;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        soundManager.playSfx('static');
        onStepCamera(-1);
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        soundManager.playSfx('static');
        onStepCamera(1);
      } else if (e.key === 'Escape' && onBackToRoom) {
        onBackToRoom();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.rulesOpen, state.pendingJumpscare, onStepCamera, onBackToRoom]);

  const isHolding = holdState !== null;

  // Hold-left-click scan timer (isolated from 250ms parent clock re-renders)
  useEffect(() => {
    if (!isHolding) return;
    let frameId = 0;
    const startAt = performance.now();

    const step = (now: number) => {
      const elapsed = now - startAt;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldState((prev) => (prev ? { ...prev, progress: pct } : null));
      if (pct >= 1) {
        const coords = holdCoordsRef.current;
        holdCoordsRef.current = null;
        setHoldState(null);
        if (coords) {
          soundManager.playSfx('static');
          onReportPointRef.current(coords.xPct, coords.yPct);
        }
        return;
      }
      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [isHolding]);

  const toPctCoords = (clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { xPct: 50, yPct: 50 };
    }
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    return { xPct, yPct };
  };

  const cancelHold = () => {
    activePointerIdRef.current = null;
    holdCoordsRef.current = null;
    setHoldState(null);
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0 || state.rulesOpen || state.pendingJumpscare) {
      return;
    }
    e.preventDefault();
    soundManager.unlock();
    const { xPct, yPct } = toPctCoords(e.clientX, e.clientY);

    if (devDrawEnabled) {
      setDevDragStart({ x: xPct, y: yPct });
      setDevPreviewRect({ x: xPct, y: yPct, w: 0, h: 0 });
      return;
    }

    if (isBroken) {
      onReportPoint(xPct, yPct);
      return;
    }

    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    holdCoordsRef.current = { xPct, yPct };
    setHoldState({ xPct, yPct, progress: 0 });
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!devDrawEnabled || !devDragStart) return;
    const { xPct, yPct } = toPctCoords(e.clientX, e.clientY);
    setDevPreviewRect({
      x: Math.round(Math.min(devDragStart.x, xPct)),
      y: Math.round(Math.min(devDragStart.y, yPct)),
      w: Math.round(Math.abs(xPct - devDragStart.x)),
      h: Math.round(Math.abs(yPct - devDragStart.y)),
    });
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (devDrawEnabled && devDragStart && devPreviewRect) {
      if (devPreviewRect.w >= 2 && devPreviewRect.h >= 2) {
        onDrawnHitbox?.(devPreviewRect);
      }
      setDevDragStart(null);
      return;
    }
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if already released
    }
    if (holdState && holdState.progress < 1) {
      cancelHold();
    } else {
      activePointerIdRef.current = null;
    }
  };

  const lowSanity = state.sanity < 40;
  const clockStr = formatShiftTime(state.shiftMinutes);
  const isPrep = state.shiftMinutes < PREP_END_MINUTE;

  return (
    <div className={`cctv-workspace ${lowSanity ? 'low-sanity-shake' : ''}`}>
      <div className="crt-hardware-shell">
        <div className="crt-monitor-bezel">
        {/* Top DVR Status Bar */}
        <div className="cctv-topbar">
          <div className="cctv-topbar-left">
            <span className="title-rec-badge">
              <span className="rec-dot" />
              REC
            </span>
            <span className="cctv-cam-label">
              {currentCam.id} : {currentCam.nameTh}
            </span>
          </div>

          <div className="cctv-topbar-right">
            <span className={`cctv-clock ${isPrep ? 'prep' : ''}`}>
              {clockStr} น.
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              [อาคาร 6]
            </span>
          </div>
        </div>

        {/* Objective Strip */}
        <div className="objective-bar">
          <span className="objective-text">OBJECTIVE: {state.objectiveText}</span>
          <span className="objective-phase-pill">
            {isPrep
              ? 'ช่วงเตรียมตัว (23:30–00:00)'
              : 'กะเฝ้าระวัง (00:00–06:00)'}
          </span>
        </div>

        {/* Main Camera Feed */}
        <div className={`cctv-viewport ${isGlitching ? 'is-glitching' : ''}`}>
          <div
            ref={viewportRef}
            className="cctv-feed-stage"
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse' && activePointerIdRef.current === null) {
                cancelHold();
                setDevDragStart(null);
              }
            }}
          >
            <PlaceholderCameraScene
              camera={currentCam}
              activeAnomaly={!isBroken ? activeAnomalyDef : undefined}
            />

            {/* Hold-to-report progress ring */}
            {holdState && (
              <svg
                className="hold-reticle"
                style={{ left: `${holdState.xPct}%`, top: `${holdState.yPct}%` }}
                viewBox="0 0 64 64"
              >
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="rgba(7,10,8,0.45)"
                  stroke="rgba(212,221,214,0.3)"
                  strokeWidth="4"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="#d62828"
                  strokeWidth="4"
                  strokeDasharray={163.36}
                  strokeDashoffset={163.36 * (1 - holdState.progress)}
                  transform="rotate(-90 32 32)"
                />
                <circle cx="32" cy="32" r="3" fill="#e09f3e" />
              </svg>
            )}

            {devDrawEnabled && (
              <div className="dev-draw-layer">
                {devPreviewRect && (
                  <div
                    className="dev-draw-rect"
                    style={{
                      left: `${devPreviewRect.x}%`,
                      top: `${devPreviewRect.y}%`,
                      width: `${devPreviewRect.w}%`,
                      height: `${devPreviewRect.h}%`,
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {isBroken && !isGlitching && (
            <div className="cctv-no-signal">
              <div className="cctv-no-signal-title">NO SIGNAL // ขัดข้อง</div>
              <div style={{ fontSize: 15, color: 'var(--text-primary)' }}>
                {activeMission?.type === 'breaker'
                  ? `ไฟ${activeMission.floorLabel} ดับ — กดปุ่ม "ออกไปซ่อม" ด้านล่างเพื่อไปสับตู้ไฟ`
                  : `กล้อง ${currentCam.id} สัญญาณขาดหาย — ต้องออกไปซ่อมที่จุดติดตั้ง`}
              </div>
            </div>
          )}

          {/* Blinking red-black banner when ignoring an anomaly */}
          {state.ignoreWarningActive && (
            <div className="cctv-ignore-banner">
              ⚠ สิ่งผิดปกติยังอยู่ ({state.ignoredAnomalyCount}/
              {MAX_IGNORED_ROUNDS})
            </div>
          )}

          {state.feedbackText && (
            <div className="cctv-feedback-toast">{state.feedbackText}</div>
          )}

          <div key={switchFlashKey} className="crt-switch-flash" />
          <div className="crt-tracking-bar" />
          <div className="crt-layer-scanlines" />
          <div className="crt-layer-noise" />
          <div className="crt-glass-glare" />
          <div
            className={`crt-layer-vignette ${lowSanity ? 'low-sanity' : ''}`}
          />
        </div>

        {/* Bottom Monitor Strip: False Report Pips + Camera Selector */}
        <div className="cctv-bottom-strip">
          <div className="false-report-meter">
            <span>
              รายงานผิด ({state.falseReportCount}/{MAX_FALSE_REPORTS}):
            </span>
            <div className="pip-slots">
              {Array.from({ length: MAX_FALSE_REPORTS }).map((_, idx) => (
                <span
                  key={idx}
                  className={`pip-slot ${
                    idx < state.falseReportCount ? 'used' : ''
                  }`}
                />
              ))}
            </div>
            {state.ignoredAnomalyCount > 0 && (
              <span
                style={{
                  marginLeft: 10,
                  color: 'var(--color-warning)',
                  fontSize: 12,
                }}
              >
                เพิกเฉย ({state.ignoredAnomalyCount}/{MAX_IGNORED_ROUNDS})
              </span>
            )}
          </div>

          <div className="cam-switcher-row">
            {CAMERAS.map((cam) => {
              const broken = state.brokenCameras.includes(cam.id);
              const active = state.currentCamera === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  className={`cam-btn ${active ? 'active' : ''} ${
                    broken ? 'broken' : ''
                  }`}
                  onClick={() => {
                    soundManager.unlock();
                    soundManager.playSfx('static');
                    onSwitchCamera(cam.id);
                  }}
                  title={cam.nameTh}
                >
                  <span
                    className={`cam-status-led ${
                      broken ? 'is-broken' : active ? 'is-active' : 'is-online'
                    }`}
                  />
                  <span>{cam.id}</span>
                  <span style={{ opacity: 0.72, fontSize: 11 }}>
                    ชั้น {cam.floor}
                  </span>
                  {broken && <span>[!]</span>}
                </button>
              );
            })}
          </div>
        </div>
        </div>

        <div className="crt-bezel-chin">
          <span className="crt-chin-brand">THAI-VISION TV-2004 // CH-6 DVR</span>
          <span className="crt-chin-power">
            <span className="crt-power-led" />
            PWR ON
          </span>
        </div>
      </div>

      {/* Separated Security Desk Bar (Physically outside CRT monitor) */}
      <div className="security-desk-bar">
        <div className="desk-sanity-cluster">
          <SanityPulseGauge sanity={state.sanity} />
          <button
            type="button"
            className="btn-desk"
            disabled={
              state.coffeeRemaining <= 0 ||
              state.coffeeCooldownMs > 0 ||
              state.sanity >= 100
            }
            onClick={() => {
              soundManager.unlock();
              soundManager.playSfx('coffee');
              onDrinkCoffee();
            }}
          >
            <span>☕ ดื่มกาแฟ</span>
            <span className="coffee-pips" aria-label={`เหลือ ${state.coffeeRemaining} แก้ว`}>
              {[0, 1, 2].map((cupIdx) => (
                <span
                  key={cupIdx}
                  className={`coffee-pip ${
                    cupIdx < state.coffeeRemaining ? 'full' : 'empty'
                  }`}
                />
              ))}
            </span>
            {state.coffeeCooldownMs > 0 && (
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                [{Math.ceil(state.coffeeCooldownMs / 1000)}s]
              </span>
            )}
          </button>
        </div>

        <div className="desk-actions">
          {onBackToRoom && (
            <button
              type="button"
              className="btn-desk"
              onClick={onBackToRoom}
            >
              ← กลับห้องยาม [ESC]
            </button>
          )}
          <button
            type="button"
            className="btn-desk"
            onClick={() => {
              soundManager.unlock();
              onToggleRules();
            }}
          >
            📄 กฎ 4 ข้อ [TAB]
          </button>

          {fullscreenSupported && (
            <button
              type="button"
              className="btn-desk"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}
            >
              {isFullscreen ? '⤢ ออกเต็มจอ' : '⛶ เต็มจอ'}
            </button>
          )}

          {activeMission && (
            <button
              type="button"
              className="btn-desk-mission"
              onClick={() => {
                soundManager.unlock();
                soundManager.playSfx('footstep');
                onEnterFieldMission();
              }}
            >
              🔦{' '}
              {activeMission.type === 'breaker'
                ? `ออกไปซ่อมตู้ไฟ (${activeMission.floorLabel})`
                : `ออกไปซ่อมกล้อง (${activeMission.affectedCameras.join(', ')})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
