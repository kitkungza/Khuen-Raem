import React, { useEffect, useRef } from 'react';
import { FIELD_GHOST_IMAGE } from '../data/mediaManifest';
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
  const mission = getMissionById(state.activeMissionId);
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } =
    useFullscreen();

  useEffect(() => {
    if (!state.activeGhostFlashTh) return;
    soundManager.playSfx('alert');
    const timer = window.setTimeout(onDismissGhostFlash, 1300);
    return () => window.clearTimeout(timer);
  }, [state.activeGhostFlashTh, onDismissGhostFlash]);

  // Occasional faint, brief footsteps echoing behind the player while out in the dark
  useEffect(() => {
    let timerId = 0;
    const scheduleNext = () => {
      const delayMs = 8500 + Math.floor(Math.random() * 6500);
      timerId = window.setTimeout(() => {
        soundManager.playPhantomFootstep();
        scheduleNext();
      }, delayMs);
    };
    scheduleNext();

    return () => {
      window.clearTimeout(timerId);
      soundManager.stopFootsteps();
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
  };

  return (
    <div
      ref={containerRef}
      className={`field-screen ${lowSanity ? 'low-sanity-shake' : ''}`}
      onPointerMove={(e) => updateFlashlight(e.clientX, e.clientY)}
      onPointerDown={(e) => updateFlashlight(e.clientX, e.clientY)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="field-backdrop">
        <PlaceholderFieldScene node={currentNode} />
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

      {/* Ghost flash silhouette */}
      {state.activeGhostFlashTh && (
        <div className="ghost-flash-overlay">
          <img
            src={FIELD_GHOST_IMAGE}
            alt="เงาปริศนา"
            style={{
              maxHeight: '64vh',
              opacity: 0.72,
              filter: 'contrast(1.4)',
            }}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '22%',
              padding: '8px 18px',
              background: 'rgba(7,10,8,0.86)',
              border: '1px solid var(--color-danger)',
              color: 'var(--color-danger)',
              fontWeight: 700,
            }}
          >
            {state.activeGhostFlashTh}
          </div>
        </div>
      )}

      {state.feedbackText && !state.activeGhostFlashTh && (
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
