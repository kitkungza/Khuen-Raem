import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FIELD_GHOST_IMAGE,
  FIELD_JUMPSCARE_IMAGE,
  FIELD_PEEK_GHOST_IMAGE,
} from '../data/mediaManifest';
import { getMissionById } from '../data/missions';
import { soundManager } from '../engine/soundManager';
import { useFullscreen } from '../hooks/useFullscreen';
import { GameState } from '../types/game';
import { BreakerMinigame } from './BreakerMinigame';
import { CameraRepairMinigame } from './CameraRepairMinigame';
import { PlaceholderFieldScene } from './PlaceholderFieldScene';
import { SanityPulseGauge } from './SanityPulseGauge';

interface Props {
  state: GameState;
  onMoveForward: () => void;
  onTurnBack: () => void;
  onCompleteRepair: () => void;
  onFinishReturnToBooth?: () => void;
  onDrinkCoffee: () => void;
  onDismissGhostFlash: () => void;
}

const WALK_COOLDOWN_MS = 5000;
const HOLD_INTERACT_MS = 850;
const RETURN_FADE_MS = 5000;

export const FieldExplorationScreen: React.FC<Props> = ({
  state,
  onMoveForward,
  onTurnBack,
  onCompleteRepair,
  onFinishReturnToBooth,
  onDrinkCoffee,
  onDismissGhostFlash,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onDismissGhostFlashRef = useRef(onDismissGhostFlash);
  onDismissGhostFlashRef.current = onDismissGhostFlash;
  const onMoveForwardRef = useRef(onMoveForward);
  onMoveForwardRef.current = onMoveForward;
  const onTurnBackRef = useRef(onTurnBack);
  onTurnBackRef.current = onTurnBack;
  const onFinishReturnRef = useRef(onFinishReturnToBooth);
  onFinishReturnRef.current = onFinishReturnToBooth;

  const triggeredPeeksRef = useRef<Set<string>>(new Set());
  const peekTimerRef = useRef<number | null>(null);
  const [activePeek, setActivePeek] = useState<{
    imagePath: string;
    captionTh: string;
  } | null>(null);

  const [walkCooldownMs, setWalkCooldownMs] = useState(0);
  const [isAimingTarget, setIsAimingTarget] = useState(false);
  const [holdEProgress, setHoldEProgress] = useState(0);
  const holdERafRef = useRef<number | null>(null);
  const holdingERef = useRef(false);
  const [isReturningFade, setIsReturningFade] = useState(false);

  const mission = getMissionById(state.activeMissionId);
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } =
    useFullscreen();

  const isAtFinalNode = mission
    ? state.fieldNodeIndex >= mission.nodes.length - 1
    : false;
  const isReturning = state.missionStage === 'returning';
  const lowSanity = state.sanity < 40;

  // Preload field horror images and eerie repair audio cues
  useEffect(() => {
    soundManager.preloadFieldCues();
    for (const src of [
      FIELD_GHOST_IMAGE,
      FIELD_PEEK_GHOST_IMAGE,
      FIELD_JUMPSCARE_IMAGE,
    ]) {
      const img = new Image();
      img.src = src;
    }
  }, []);

  // Countdown tick for 5-second walk cooldown
  useEffect(() => {
    if (walkCooldownMs <= 0) return;
    const t = window.setInterval(() => {
      setWalkCooldownMs((prev) => Math.max(0, prev - 250));
    }, 250);
    return () => window.clearInterval(t);
  }, [walkCooldownMs > 0]);

  useEffect(() => {
    if (!state.activeGhostFlashTh) return;
    soundManager.playSfx('wangweng');
    const timer = window.setTimeout(() => {
      onDismissGhostFlashRef.current();
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [state.activeGhostFlashTh]);

  // Clear peek scare cleanly if leaving the node
  useEffect(() => {
    setActivePeek(null);
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, [state.fieldNodeIndex, state.activeMissionId, state.missionStage]);

  // Atmospheric horror sound director while walking and actively repairing
  useEffect(() => {
    if (isReturningFade) return;
    let timerId = 0;
    const inMinigame = state.missionStage === 'minigame';
    const scheduleNext = () => {
      const minMs = inMinigame ? 4500 : 6500;
      const spanMs = inMinigame ? 4000 : 5000;
      const delayMs = minMs + Math.floor(Math.random() * spanMs);
      timerId = window.setTimeout(() => {
        soundManager.playFieldEerieCue(inMinigame);
        scheduleNext();
      }, delayMs);
    };
    scheduleNext();

    return () => {
      window.clearTimeout(timerId);
    };
  }, [state.missionStage, isReturningFade]);

  // Subtle directional sound cue on quiet hallway/stair node entry when no visual scare fires
  useEffect(() => {
    if (
      state.fieldNodeIndex <= 0 ||
      state.activeGhostFlashTh ||
      state.pendingJumpscare ||
      isReturningFade
    ) {
      return;
    }
    if (Math.random() >= 0.6) return;
    const timerId = window.setTimeout(() => {
      soundManager.playFieldEerieCue(false);
    }, 500);
    return () => window.clearTimeout(timerId);
  }, [state.fieldNodeIndex, state.activeMissionId, isReturningFade]);

  // Clean up all field footsteps and eerie cues on leaving field exploration
  useEffect(() => {
    return () => {
      soundManager.stopFootsteps();
      soundManager.stopFieldCues();
      if (holdERafRef.current !== null) {
        window.cancelAnimationFrame(holdERafRef.current);
      }
    };
  }, []);

  const stopHoldE = useCallback(() => {
    holdingERef.current = false;
    if (holdERafRef.current !== null) {
      window.cancelAnimationFrame(holdERafRef.current);
      holdERafRef.current = null;
    }
    setHoldEProgress(0);
  }, []);

  // Cancel hold-E if player looks away or stage changes
  useEffect(() => {
    if (!isAimingTarget || !isAtFinalNode || state.missionStage !== 'to_target') {
      stopHoldE();
    }
  }, [isAimingTarget, isAtFinalNode, state.missionStage, stopHoldE]);

  const tryMoveForward = useCallback(() => {
    if (
      isReturning ||
      isReturningFade ||
      state.missionStage === 'minigame' ||
      state.pendingJumpscare ||
      walkCooldownMs > 0 ||
      isAtFinalNode
    ) {
      return;
    }
    soundManager.unlock();
    soundManager.playSfx('footstep');
    setWalkCooldownMs(WALK_COOLDOWN_MS);
    onMoveForwardRef.current();
  }, [
    isReturning,
    isReturningFade,
    state.missionStage,
    state.pendingJumpscare,
    walkCooldownMs,
    isAtFinalNode,
  ]);

  const tryMoveBack = useCallback(() => {
    if (
      isReturningFade ||
      state.missionStage === 'minigame' ||
      state.pendingJumpscare ||
      walkCooldownMs > 0
    ) {
      return;
    }
    soundManager.unlock();
    soundManager.playSfx('footstep');
    setWalkCooldownMs(WALK_COOLDOWN_MS);
    onTurnBackRef.current();
  }, [isReturningFade, state.missionStage, state.pendingJumpscare, walkCooldownMs]);

  // Keyboard controls: W forward, S back, hold E to interact at repair target
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.missionStage === 'minigame' || isReturningFade || state.pendingJumpscare) {
        return;
      }
      if (
        e.code === 'KeyW' ||
        e.code === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W' ||
        e.key === 'ArrowUp'
      ) {
        if (!e.repeat) tryMoveForward();
      } else if (
        e.code === 'KeyS' ||
        e.code === 'ArrowDown' ||
        e.key === 's' ||
        e.key === 'S' ||
        e.key === 'ArrowDown'
      ) {
        if (!e.repeat) tryMoveBack();
      } else if (
        (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') &&
        !e.repeat &&
        isAtFinalNode &&
        isAimingTarget &&
        !holdingERef.current
      ) {
        soundManager.unlock();
        holdingERef.current = true;
        const startAt = performance.now();
        const step = (now: number) => {
          if (!holdingERef.current) return;
          const pct = Math.min(1, (now - startAt) / HOLD_INTERACT_MS);
          setHoldEProgress(pct);
          if (pct >= 1) {
            holdingERef.current = false;
            holdERafRef.current = null;
            setHoldEProgress(0);
            soundManager.playSfx('breaker');
            onMoveForwardRef.current(); // opens minigame at final node
            return;
          }
          holdERafRef.current = window.requestAnimationFrame(step);
        };
        holdERafRef.current = window.requestAnimationFrame(step);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
        stopHoldE();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    state.missionStage,
    state.pendingJumpscare,
    isReturningFade,
    isAtFinalNode,
    isAimingTarget,
    tryMoveForward,
    tryMoveBack,
    stopHoldE,
  ]);

  // Repair success: fade to black, play footsteps for 5s, return to guard room
  const handleRepairSuccess = useCallback(() => {
    onCompleteRepair();
    setIsReturningFade(true);
    soundManager.stopFieldCues();
    soundManager.playSfx('footstep');
    const stepInterval = window.setInterval(() => {
      soundManager.playSfx('footstep');
    }, 950);
    window.setTimeout(() => {
      window.clearInterval(stepInterval);
      soundManager.stopFootsteps();
      onFinishReturnRef.current?.();
    }, RETURN_FADE_MS);
  }, [onCompleteRepair]);

  if (!mission) {
    return null;
  }

  const currentNode =
    mission.nodes[Math.min(state.fieldNodeIndex, mission.nodes.length - 1)];
  const cooldownSec = Math.ceil(walkCooldownMs / 1000);

  const updateFlashlight = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || !containerRef.current) return;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    containerRef.current.style.setProperty('--mx', `${x}%`);
    containerRef.current.style.setProperty('--my', `${y}%`);

    // Player must shine flashlight onto the center repair box/mount to show "กด E ค้าง เพื่อโต้ตอบ"
    const aiming = x >= 24 && x <= 76 && y >= 16 && y <= 84;
    setIsAimingTarget((prev) => (prev === aiming ? prev : aiming));

    // Trigger rare edge-peek ghost scare when flashlight beam sweeps over the pillar edge
    const peek = currentNode.peekScare;
    if (
      peek &&
      !state.activeGhostFlashTh &&
      state.missionStage !== 'minigame' &&
      !state.pendingJumpscare &&
      !isReturningFade
    ) {
      const peekKey = `${mission.id}:${currentNode.id}`;
      if (!triggeredPeeksRef.current.has(peekKey)) {
        const z = peek.triggerZone;
        if (x >= z.xMin && x <= z.xMax && y >= z.yMin && y <= z.yMax) {
          triggeredPeeksRef.current.add(peekKey);
          soundManager.unlock();
          if (Math.random() >= (peek.chance ?? 1)) {
            soundManager.playFieldEerieCue(false);
            return;
          }
          soundManager.playSfx('wangweng');
          setActivePeek({
            imagePath: peek.imagePath,
            captionTh: peek.captionTh,
          });
          if (peekTimerRef.current !== null) {
            window.clearTimeout(peekTimerRef.current);
          }
          peekTimerRef.current = window.setTimeout(() => {
            setActivePeek(null);
            peekTimerRef.current = null;
          }, peek.durationMs ?? 720);
        }
      }
    }
  };

  const backdropOverride = state.activeGhostFlashTh
    ? currentNode.scare?.imagePath ?? FIELD_GHOST_IMAGE
    : activePeek?.imagePath;

  const activeHorrorCaption = state.activeGhostFlashTh ?? activePeek?.captionTh;

  return (
    <div
      ref={containerRef}
      className={`field-screen ${lowSanity ? 'low-sanity-shake' : ''}`}
      onPointerMove={(e) => updateFlashlight(e.clientX, e.clientY)}
      onPointerDown={(e) => updateFlashlight(e.clientX, e.clientY)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="field-backdrop">
        <PlaceholderFieldScene
          node={currentNode}
          overrideImagePath={backdropOverride}
        />
      </div>

      {/* Larger, brighter flashlight radial mask */}
      <div className="field-flashlight-mask" />

      {lowSanity && <div className="crt-layer-vignette low-sanity" />}

      {/* Top Minimal OBJECTIVE + Node indicator */}
      <div className="field-top-objective">OBJECTIVE: {state.objectiveText}</div>
      <div className="field-node-caption">
        {currentNode.labelTh} ({state.fieldNodeIndex + 1}/{mission.nodes.length})
      </div>

      {activeHorrorCaption && (
        <div className="cctv-ignore-banner" style={{ top: 'auto', bottom: 136 }}>
          {activeHorrorCaption}
        </div>
      )}

      {state.feedbackText && !activeHorrorCaption && !isReturningFade && (
        <div className="cctv-feedback-toast" style={{ bottom: 132, zIndex: 24 }}>
          {state.feedbackText}
        </div>
      )}

      {/* Interact prompt ONLY when shining flashlight on the repair object */}
      {isAtFinalNode &&
        isAimingTarget &&
        !isReturning &&
        !isReturningFade &&
        state.missionStage === 'to_target' && (
          <div className="field-interact-prompt">
            <span>กด E ค้าง เพื่อโต้ตอบ</span>
            <div className="field-interact-track">
              <div
                className="field-interact-fill"
                style={{ width: `${Math.round(holdEProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

      {/* Keyboard walking indicator (W forward / S back) with 5s cooldown */}
      {state.missionStage !== 'minigame' && !isReturningFade && (
        <div className="field-key-hint">
          {cooldownSec > 0
            ? `กำลังเดิน... (${cooldownSec} วิ)`
            : isAtFinalNode
            ? 'ส่องไฟฉายไปที่อุปกรณ์ • กด S ถอยหลัง'
            : 'กด W เดินหน้า • กด S ถอยหลัง'}
        </div>
      )}

      {/* Minimal Bottom Corner HUD: Sanity + Coffee */}
      <div className="field-bottom-bar">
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
          <span>ดื่มกาแฟ</span>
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
        {fullscreenSupported && (
          <button
            type="button"
            className="hsh-hud-link"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? 'หน้าต่าง' : 'เต็มจอ'}
          </button>
        )}
      </div>

      {/* Minigame Modal Overlay */}
      {state.missionStage === 'minigame' &&
        !isReturningFade &&
        (mission.type === 'breaker' ? (
          <BreakerMinigame
            floorLabel={mission.floorLabel}
            onSuccess={handleRepairSuccess}
            onCancel={onTurnBack}
          />
        ) : (
          <CameraRepairMinigame
            targetCameraLabel={mission.affectedCameras.join(', ')}
            onSuccess={handleRepairSuccess}
            onCancel={onTurnBack}
          />
        ))}

      {/* 5-second fade-to-black return screen after repair */}
      {isReturningFade && (
        <div className="field-returning-overlay" role="status">
          <div className="field-returning-text">
            ซ่อมอุปกรณ์ที่เสียหายแล้ว กำลังกลับไปยังห้องยาม...
          </div>
        </div>
      )}
    </div>
  );
};
