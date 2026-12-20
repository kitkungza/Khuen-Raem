import React, { useEffect, useRef, useState } from 'react';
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
  onDrinkCoffee: () => void;
  onDismissGhostFlash: () => void;
}

export const FieldExplorationScreen: React.FC<Props> = ({
  state,
  onMoveForward,
  onTurnBack,
  onCompleteRepair,
  onDrinkCoffee,
  onDismissGhostFlash,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onDismissGhostFlashRef = useRef(onDismissGhostFlash);
  onDismissGhostFlashRef.current = onDismissGhostFlash;
  const triggeredPeeksRef = useRef<Set<string>>(new Set());
  const peekTimerRef = useRef<number | null>(null);
  const [activePeek, setActivePeek] = useState<{
    imagePath: string;
    captionTh: string;
  } | null>(null);
  const mission = getMissionById(state.activeMissionId);
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } =
    useFullscreen();

  // Preload field horror images and eerie repair audio cues so swaps & soundscapes feel instant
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
  }, [state.missionStage]);

  // Subtle directional sound cue on quiet hallway/stair node entry when no visual scare fires
  useEffect(() => {
    if (
      state.fieldNodeIndex <= 0 ||
      state.activeGhostFlashTh ||
      state.pendingJumpscare
    ) {
      return;
    }
    if (Math.random() >= 0.6) return;
    const timerId = window.setTimeout(() => {
      soundManager.playFieldEerieCue(false);
    }, 500);
    return () => window.clearTimeout(timerId);
  }, [state.fieldNodeIndex, state.activeMissionId]);

  // Clean up all field footsteps and eerie cues on leaving field exploration
  useEffect(() => {
    return () => {
      soundManager.stopFootsteps();
      soundManager.stopFieldCues();
    };
  }, []);

  if (!mission) {
    return null;
  }

  const currentNode =
    mission.nodes[Math.min(state.fieldNodeIndex, mission.nodes.length - 1)];
  const isAtFinalNode = state.fieldNodeIndex >= mission.nodes.length - 1;
  const isReturning = state.missionStage === 'returning';
  const lowSanity = state.sanity < 40;

  const updateFlashlight = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || !containerRef.current) return;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    containerRef.current.style.setProperty('--mx', `${x}%`);
    containerRef.current.style.setProperty('--my', `${y}%`);

    // Trigger rare edge-peek ghost scare when flashlight beam sweeps over the pillar edge
    const peek = currentNode.peekScare;
    if (
      peek &&
      !state.activeGhostFlashTh &&
      state.missionStage !== 'minigame' &&
      !state.pendingJumpscare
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

  // Seamless full-backdrop swap for ghost_flash silhouette or flashlight edge-peek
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

      {/* Flashlight Radial Mask */}
      <div className="field-flashlight-mask" />

      {/* Low-sanity darkness vignette */}
      {lowSanity && <div className="crt-layer-vignette low-sanity" />}

      {/* Top Minimal OBJECTIVE + Node indicator */}
      <div className="field-top-objective">OBJECTIVE: {state.objectiveText}</div>
      <div className="field-node-caption">
        {currentNode.labelTh} ({state.fieldNodeIndex + 1}/{mission.nodes.length})
      </div>

      {/* Subtle red scare caption when ghost silhouette or edge-peek flashes */}
      {activeHorrorCaption && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 136,
            transform: 'translateX(-50%)',
            zIndex: 25,
            padding: '8px 18px',
            background: 'rgba(7,10,8,0.88)',
            border: '1px solid var(--color-danger)',
            color: 'var(--color-danger)',
            fontWeight: 700,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            maxWidth: '92vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {activeHorrorCaption}
        </div>
      )}

      {state.feedbackText && !activeHorrorCaption && (
        <div
          className="cctv-feedback-toast"
          style={{ bottom: 132, zIndex: 24 }}
        >
          {state.feedbackText}
        </div>
      )}

      {/* Translucent Walk Controls */}
      {!isReturning && state.missionStage !== 'minigame' && (
        <button
          type="button"
          className="field-nav-forward"
          onClick={() => {
            soundManager.unlock();
            soundManager.playSfx('footstep');
            onMoveForward();
          }}
        >
          {isAtFinalNode
            ? mission.type === 'breaker'
              ? '⚙ เปิดตู้เบรกเกอร์'
              : '⚙ ตรวจสอบกล่องสายกล้อง'
            : '▲ เดินหน้า'}
        </button>
      )}

      {state.missionStage !== 'minigame' && (
        <button
          type="button"
          className="field-nav-back"
          onClick={() => {
            soundManager.unlock();
            soundManager.playSfx('footstep');
            onTurnBack();
          }}
        >
          {state.fieldNodeIndex === 0
            ? isReturning
              ? '↺ กลับเข้าป้อมยาม'
              : '↺ ถอยกลับป้อมยาม'
            : '↺ หันหลังเดินกลับ'}
        </button>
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
        {fullscreenSupported && (
          <button
            type="button"
            className="btn-desk"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? '⤢ ออกเต็มจอ' : '⛶ เต็มจอ'}
          </button>
        )}
      </div>

      {/* Minigame Modal Overlay */}
      {state.missionStage === 'minigame' &&
        (mission.type === 'breaker' ? (
          <BreakerMinigame
            floorLabel={mission.floorLabel}
            onSuccess={onCompleteRepair}
            onCancel={onTurnBack}
          />
        ) : (
          <CameraRepairMinigame
            targetCameraLabel={mission.affectedCameras.join(', ')}
            onSuccess={onCompleteRepair}
            onCancel={onTurnBack}
          />
        ))}
    </div>
  );
};
