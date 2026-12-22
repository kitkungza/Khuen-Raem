import React, { useEffect, useRef, useState } from 'react';
import { getAnomalyById } from '../data/anomalies';
import { CAMERAS, getCameraById } from '../data/cameras';
import { getMissionById } from '../data/missions';
import {
  formatShiftTime,
  isPointInHitbox,
  MAX_FALSE_REPORTS,
  MAX_IGNORED_ROUNDS,
  PREP_END_MINUTE,
} from '../engine/gameEngine';
import { AudioKey } from '../data/mediaManifest';
import { soundManager } from '../engine/soundManager';
import { useFullscreen } from '../hooks/useFullscreen';
import { CameraId, GameState, HitboxRect } from '../types/game';
import { PlaceholderCameraScene } from './PlaceholderCameraScene';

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
  onChargeGenerator?: (deltaMs: number) => void;
  onChargingChange?: (charging: boolean) => void;
  onBackToRoom?: () => void;
  onPause?: () => void;
}

const HOLD_DURATION_MS = 1150;

export const CctvMonitorScreen: React.FC<Props> = ({
  state,
  devDrawEnabled,
  onDrawnHitbox,
  onSwitchCamera,
  onStepCamera,
  onReportPoint,
  onToggleRules,
  onEnterFieldMission,
  onChargeGenerator,
  onChargingChange,
  onBackToRoom,
  onPause,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const onReportPointRef = useRef(onReportPoint);
  onReportPointRef.current = onReportPoint;
  const lastViewedScareRef = useRef<string | null>(null);

  const [switchFlashKey, setSwitchFlashKey] = useState(0);
  const [isGlitching, setIsGlitching] = useState(false);
  const [flashImage, setFlashImage] = useState<string | null>(null);
  const [isChargingGen, setIsChargingGen] = useState(false);
  const sequenceTimersRef = useRef<number[]>([]);
  const sequenceBusyRef = useRef(false);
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
  const activeAnomalyDefRef = useRef(activeAnomalyDef);
  activeAnomalyDefRef.current = activeAnomalyDef;
  const activeMission = getMissionById(state.activeMissionId);

  const clearReportSequence = () => {
    for (const id of sequenceTimersRef.current) {
      window.clearTimeout(id);
    }
    sequenceTimersRef.current = [];
    sequenceBusyRef.current = false;
    setFlashImage(null);
  };

  // Flash static overlay when camera switches
  useEffect(() => {
    setSwitchFlashKey((k) => k + 1);
    setHoldState(null);
    clearReportSequence();
  }, [state.currentCamera]);

  useEffect(() => clearReportSequence, []);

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
    if (!justBroke || state.pendingJumpscare) return;

    setIsGlitching(true);
    const timer = window.setTimeout(() => setIsGlitching(false), 800);
    return () => window.clearTimeout(timer);
  }, [state.currentCamera, isBroken, state.pendingJumpscare]);

  // Keep TVglitch.mp3 strictly synced to isGlitching so sound stops the instant camera recovers
  useEffect(() => {
    soundManager.setGlitchRunning(isGlitching && !state.rulesOpen);
    return () => soundManager.setGlitchRunning(false);
  }, [isGlitching, state.rulesOpen]);

  // Loop TVnoise.mp3 while a broken camera is showing NO SIGNAL
  useEffect(() => {
    soundManager.setBrokenNoiseRunning(
      isBroken && !isGlitching && !state.rulesOpen && !state.pendingJumpscare
    );
    return () => soundManager.setBrokenNoiseRunning(false);
  }, [isBroken, isGlitching, state.rulesOpen, state.pendingJumpscare]);

  // Stop charging generator when leaving CAM-06, opening rules, or breaking camera
  useEffect(() => {
    if (state.currentCamera !== 'CAM-06' || isBroken || state.rulesOpen) {
      setIsChargingGen(false);
    }
  }, [state.currentCamera, isBroken, state.rulesOpen]);

  // Play gentle Generator.mp3 loop while viewing CAM-06
  useEffect(() => {
    soundManager.setGeneratorRunning(
      state.currentCamera === 'CAM-06' && !isBroken && !state.rulesOpen
    );
    return () => soundManager.setGeneratorRunning(false);
  }, [state.currentCamera, isBroken, state.rulesOpen]);

  // Charge CAM-06 generator continuously while button is held (10s full)
  useEffect(() => {
    onChargingChange?.(isChargingGen);
    if (!isChargingGen || !onChargeGenerator) return;
    const t = window.setInterval(() => {
      onChargeGenerator(100);
    }, 100);
    return () => {
      window.clearInterval(t);
      onChargingChange?.(false);
    };
  }, [isChargingGen, onChargeGenerator, onChargingChange]);

  // Trigger optional on-view SFX once when opening an anomaly like jump01 / cat
  useEffect(() => {
    if (isBroken || state.rulesOpen) {
      lastViewedScareRef.current = null;
      return;
    }
    if (activeAnomalyDef?.onReportJumpscare) {
      const scare = activeAnomalyDef.onReportJumpscare;
      if (scare.sfx) soundManager.preloadSfx(scare.sfx as AudioKey);
      if (scare.imagePath) {
        const preloadImg = new Image();
        preloadImg.src = scare.imagePath;
      }
    }
    if (!activeAnomalyDef?.onViewSfx) {
      lastViewedScareRef.current = null;
      return;
    }
    const viewKey = `${state.currentCamera}:${activeAnomalyDef.id}`;
    if (lastViewedScareRef.current === viewKey) return;
    lastViewedScareRef.current = viewKey;
    soundManager.playSfx(activeAnomalyDef.onViewSfx as AudioKey);
  }, [isBroken, state.rulesOpen, state.currentCamera, activeAnomalyDef]);

  // Keyboard shortcuts: Q/A/ArrowLeft (prev), E/D/ArrowRight (next), ESC (back)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.rulesOpen || state.pendingJumpscare) return;
      if (
        e.key === 'q' ||
        e.key === 'Q' ||
        e.key === 'a' ||
        e.key === 'A' ||
        e.key === 'ArrowLeft'
      ) {
        soundManager.playSfx('static');
        onStepCamera(-1);
      } else if (
        e.key === 'e' ||
        e.key === 'E' ||
        e.key === 'd' ||
        e.key === 'D' ||
        e.key === 'ArrowRight'
      ) {
        soundManager.playSfx('static');
        onStepCamera(1);
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const target = CAMERAS[idx];
        if (target && target.id !== state.currentCamera) {
          soundManager.playSfx('static');
          onSwitchCamera(target.id);
        }
      } else if (e.key === 'Escape' && onBackToRoom) {
        onBackToRoom();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    state.rulesOpen,
    state.pendingJumpscare,
    state.currentCamera,
    onStepCamera,
    onSwitchCamera,
    onBackToRoom,
  ]);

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
          const def = activeAnomalyDefRef.current;
          const isHit =
            def !== undefined && isPointInHitbox(coords.xPct, coords.yPct, def.hitbox);

          // cam01_home: glitch -> flash onefream.jpg -> glitch -> resolve to normal
          if (isHit && def.onReportFlash) {
            const flash = def.onReportFlash;
            const flashMs = flash.flashDurationMs ?? 420;
            sequenceBusyRef.current = true;
            setIsGlitching(true);

            const t1 = window.setTimeout(() => {
              setIsGlitching(false);
              setFlashImage(flash.imagePath);
              if (flash.sfx) soundManager.playSfx(flash.sfx as AudioKey);
            }, 500);
            const t2 = window.setTimeout(() => {
              setFlashImage(null);
              setIsGlitching(true);
            }, 500 + flashMs);
            const t3 = window.setTimeout(() => {
              setIsGlitching(false);
              sequenceBusyRef.current = false;
              onReportPointRef.current(coords.xPct, coords.yPct);
            }, 500 + flashMs + 520);
            sequenceTimersRef.current = [t1, t2, t3];
          } else if (isHit && def.onReportBreakCameraMissionId && def.onReportJumpscare) {
            // cam01_stand: glitch -> jump01.jpg jumpscare + camera breaks for repair
            sequenceBusyRef.current = true;
            setIsGlitching(true);

            const t1 = window.setTimeout(() => {
              setIsGlitching(false);
              sequenceBusyRef.current = false;
              onReportPointRef.current(coords.xPct, coords.yPct);
            }, 550);
            sequenceTimersRef.current = [t1];
          } else {
            soundManager.playSfx('static');
            onReportPointRef.current(coords.xPct, coords.yPct);
          }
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
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      state.rulesOpen ||
      state.pendingJumpscare ||
      sequenceBusyRef.current
    ) {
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
  const isPrep = state.shiftMinutes < PREP_END_MINUTE;
  const clockStr = formatShiftTime(state.shiftMinutes);
  const camDisplayName = currentCam.id.replace('-', ' ');
  const sanityColor =
    state.sanity < 40 ? '#d62828' : state.sanity < 70 ? '#e09f3e' : '#59a96a';

  const stepCam = (direction: -1 | 1) => {
    soundManager.unlock();
    soundManager.playSfx('static');
    onStepCamera(direction);
  };

  const lowPowerShot =
    state.generatorPower < 50 && currentCam.id !== 'CAM-06' && !isBroken;

  return (
    <div className={`cctv-fullscreen ${lowSanity ? 'low-sanity-shake' : ''}`}>
      <div
        className={`cctv-viewport cctv-fullscreen-viewport ${
          isGlitching ? 'is-glitching' : ''
        } ${lowPowerShot ? 'is-low-power' : ''}`}
      >
        <div
          ref={viewportRef}
          className="cctv-feed-stage cctv-fullscreen-stage"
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
          {currentCam.id === 'CAM-06' && (!isBroken || isGlitching) ? (
            <div className="gen-fade-stack" aria-label={currentCam.nameTh}>
              <img
                src="/assets/cameras/cam06_green.jpg"
                alt=""
                className="cctv-scene-img gen-fade-img"
                style={{ opacity: state.generatorPower >= 70 ? 1 : 0 }}
                draggable={false}
              />
              <img
                src="/assets/cameras/cam06_yellow.jpg"
                alt=""
                className="cctv-scene-img gen-fade-img"
                style={{
                  opacity:
                    state.generatorPower >= 50 && state.generatorPower < 70
                      ? 1
                      : 0,
                }}
                draggable={false}
              />
              <img
                src="/assets/cameras/cam06_red.jpg"
                alt=""
                className="cctv-scene-img gen-fade-img"
                style={{ opacity: state.generatorPower < 50 ? 1 : 0 }}
                draggable={false}
              />
            </div>
          ) : (
            <PlaceholderCameraScene
              camera={currentCam}
              activeAnomaly={!isBroken ? activeAnomalyDef : undefined}
            />
          )}

          {flashImage && (
            <img
              src={flashImage}
              alt=""
              className="cctv-scene-img"
              style={{ position: 'absolute', inset: 0, zIndex: 12, pointerEvents: 'none' }}
            />
          )}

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
                ? `ไฟ${activeMission.floorLabel} ดับ — ออกไปสับตู้ไฟที่ห้องยาม`
                : `กล้อง ${camDisplayName} สัญญาณขาดหาย — ต้องออกไปซ่อมที่จุดติดตั้ง`}
            </div>
            {activeMission && (
              <button
                type="button"
                className="btn-desk-mission"
                style={{ marginTop: 10 }}
                onClick={() => {
                  soundManager.unlock();
                  soundManager.playSfx('footstep');
                  onEnterFieldMission();
                }}
              >
                ออกไปซ่อมแซม
              </button>
            )}
          </div>
        )}

        {/* Blinking red-black banner when ignoring an anomaly */}
        {state.ignoreWarningActive && (
          <div className="cctv-ignore-banner">
            ⚠ สิ่งผิดปกติยังอยู่ ({state.ignoredAnomalyCount}/{MAX_IGNORED_ROUNDS})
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
        <div className={`crt-layer-vignette ${lowSanity ? 'low-sanity' : ''}`} />
        <div className="cctv-curved-edge" aria-hidden="true" />

        {/* Corner HUD overlays matching ref */}
        <div className="cctv-hud-tl">
          <span className="cctv-hud-rec">
            <span className="rec-dot" />
            REC
          </span>
          {onBackToRoom && (
            <button
              type="button"
              className="hsh-hud-link"
              onClick={onBackToRoom}
              title="กลับห้องยาม [ESC]"
            >
              กลับ [ESC]
            </button>
          )}
          <button
            type="button"
            className="hsh-hud-link"
            onClick={() => {
              soundManager.unlock();
              soundManager.playSfx('paper');
              onToggleRules();
            }}
            title="อ่านกฎการทำงาน [TAB]"
          >
            กฎ [TAB]
          </button>
          {onPause && (
            <button
              type="button"
              className="hsh-hud-link"
              onClick={onPause}
              title="หยุดเกม [P]"
            >
              หยุด [P]
            </button>
          )}
          {fullscreenSupported && (
            <button
              type="button"
              className="hsh-hud-link"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}
            >
              {isFullscreen ? 'หน้าต่าง' : 'เต็มจอ'}
            </button>
          )}
        </div>

        <div className="cctv-hud-tc">
          <div className="cctv-hud-cam-code">{camDisplayName}</div>
          <div className="cctv-hud-cam-room">{currentCam.nameTh}</div>
          {activeMission ? (
            <div className="cctv-hud-phase is-mission">
              ⚠ {state.objectiveText}
            </div>
          ) : isPrep ? (
            <div className="cctv-hud-phase is-prep">
              ช่วงจำห้องปกติ (กะจริงเริ่ม 00:00 น.)
            </div>
          ) : null}
        </div>

        <div className="cctv-hud-tr">{clockStr}</div>

        {/* Left / Right Camera Arrows (Q / E) */}
        <button
          type="button"
          className="cctv-nav-arrow left"
          aria-label="กล้องก่อนหน้า (Q)"
          title="กล้องก่อนหน้า [Q]"
          onClick={() => stepCam(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="cctv-nav-arrow right"
          aria-label="กล้องถัดไป (E)"
          title="กล้องถัดไป [E]"
          onClick={() => stepCam(1)}
        >
          ›
        </button>

        {/* Bottom-left: Sanity Bar */}
        <div className="cctv-hud-bl" aria-label={`ค่าสติ ${state.sanity}%`}>
          <span className="cctv-hud-sanity-label">ค่าสติ</span>
          <div className="cctv-sanity-track">
            <div
              className="cctv-sanity-fill"
              style={{
                width: `${Math.max(0, Math.min(100, state.sanity))}%`,
                backgroundColor: sanityColor,
              }}
            />
          </div>
          <span className="cctv-hud-sanity-val" style={{ color: sanityColor }}>
            {state.sanity}%
          </span>
        </div>

        {/* Bottom-center: Direct camera quick-jump strip (1-6) */}
        <div className="cctv-hud-bc" role="navigation" aria-label="เลือกกล้องด่วน">
          {CAMERAS.map((cam, idx) => {
            const active = cam.id === state.currentCamera;
            const broken = state.brokenCameras.includes(cam.id);
            return (
              <button
                key={cam.id}
                type="button"
                className={`cctv-quick-cam-btn ${active ? 'is-active' : ''} ${
                  broken ? 'is-broken' : ''
                }`}
                title={`${cam.id}: ${cam.nameTh} [${idx + 1}]`}
                onClick={() => {
                  if (cam.id === state.currentCamera) return;
                  soundManager.unlock();
                  soundManager.playSfx('static');
                  onSwitchCamera(cam.id);
                }}
              >
                0{idx + 1}
              </button>
            );
          })}
        </div>

        {/* Bottom-right: CAM-06 Generator charge control (above false report count) */}
        <div className="cctv-hud-br">
          {currentCam.id === 'CAM-06' && !isBroken && (
            <div
              className="cctv-gen-widget"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="cctv-gen-meta">
                <span>พลังงานไฟ</span>
                <span
                  style={{
                    color:
                      state.generatorPower >= 70
                        ? '#59a96a'
                        : state.generatorPower >= 50
                        ? '#e09f3e'
                        : '#d62828',
                  }}
                >
                  {Math.round(state.generatorPower)}%
                </span>
              </div>
              <div className="cctv-gen-track">
                <div
                  className="cctv-gen-fill"
                  style={{
                    width: `${Math.max(0, Math.min(100, state.generatorPower))}%`,
                    backgroundColor:
                      state.generatorPower >= 70
                        ? '#59a96a'
                        : state.generatorPower >= 50
                        ? '#e09f3e'
                        : '#d62828',
                  }}
                />
              </div>
              <button
                type="button"
                className={`cctv-gen-btn ${isChargingGen ? 'is-charging' : ''}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  soundManager.unlock();
                  setIsChargingGen(true);
                }}
                onPointerUp={() => setIsChargingGen(false)}
                onPointerLeave={() => setIsChargingGen(false)}
                onPointerCancel={() => setIsChargingGen(false)}
              >
                {isChargingGen ? 'กำลังปั่นไฟ...' : 'กดปั่นไฟ (ค้าง)'}
              </button>
            </div>
          )}
          <div className="cctv-hud-stat">
            รายงานผิด {state.falseReportCount}/{MAX_FALSE_REPORTS}
          </div>
        </div>
      </div>
    </div>
  );
};
