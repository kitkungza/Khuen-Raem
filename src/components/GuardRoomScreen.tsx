import React, { useEffect, useState } from 'react';
import { formatShiftTime } from '../engine/gameEngine';
import { soundManager } from '../engine/soundManager';
import { useFullscreen } from '../hooks/useFullscreen';
import { GameState } from '../types/game';

interface Props {
  state: GameState;
  wakeFadeIn?: boolean;
  onOpenMonitor: () => void;
  onDrinkCoffee: () => void;
  onOpenRules: () => void;
  onEnterFieldMission: () => void;
}

type LayerId = 'door' | 'tv' | 'coffee' | 'rules';

interface RoomLayer {
  id: LayerId;
  label: string;
  clipPath: string;
  origin: string;
  labelPos: { left: string; top: string };
}

const GUARD_ROOM_IMG = '/assets/field/guard_room.jpg';

// shortcut: CSS polygon cutouts on the single 16:9 room image; replace with separate transparent PNGs if art team exports layered PSD assets later
const ROOM_LAYERS: RoomLayer[] = [
  {
    id: 'door',
    label: 'ออกไปซ่อมแซม',
    clipPath: 'polygon(77.6% 3%, 99.9% 1.8%, 99.9% 98.4%, 88.2% 97.3%, 77.6% 78.8%)',
    origin: '89% 50%',
    labelPos: { left: '88%', top: '44%' },
  },
  {
    id: 'tv',
    label: 'ดูกล้อง',
    clipPath: 'polygon(32.4% 29.5%, 67.8% 29.5%, 67.6% 84.5%, 32.8% 84.5%)',
    origin: '50% 57%',
    labelPos: { left: '50%', top: '55%' },
  },
  {
    id: 'coffee',
    label: 'ดื่มกาแฟ',
    clipPath: 'url(#guard-clip-coffee)',
    origin: '7% 91%',
    labelPos: { left: '8%', top: '76%' },
  },
  {
    id: 'rules',
    label: 'อ่านกฏการทำงาน',
    clipPath: 'polygon(17.7% 78.8%, 28.1% 76.2%, 30.8% 86.3%, 18.5% 90.8%)',
    origin: '24% 83%',
    labelPos: { left: '24%', top: '71%' },
  },
];

export const GuardRoomScreen: React.FC<Props> = ({
  state,
  wakeFadeIn = false,
  onOpenMonitor,
  onDrinkCoffee,
  onOpenRules,
  onEnterFieldMission,
}) => {
  const [hovered, setHovered] = useState<LayerId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [hasReadRules, setHasReadRules] = useState<boolean>(false);
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } =
    useFullscreen();

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2400);
    return () => window.clearTimeout(t);
  }, [notice]);

  const hasBrokenCamera =
    state.brokenCameras.length > 0 && state.activeMissionId !== null;

  const canDrinkCoffee =
    state.coffeeRemaining > 0 &&
    state.coffeeCooldownMs <= 0 &&
    state.sanity < 100;

  const handleClick = (id: LayerId) => {
    soundManager.unlock();
    if (id === 'tv') {
      soundManager.playSfx('static');
      onOpenMonitor();
      return;
    }
    if (id === 'coffee') {
      soundManager.playSfx(canDrinkCoffee ? 'coffee' : 'static');
      onDrinkCoffee();
      return;
    }
    if (id === 'rules') {
      setHasReadRules(true);
      soundManager.playSfx('paper');
      onOpenRules();
      return;
    }
    if (id === 'door') {
      if (hasBrokenCamera) {
        soundManager.playSfx('footstep');
        onEnterFieldMission();
      } else {
        setNotice('ไม่มีกล้องหรือตู้ไฟเสียในตอนนี้');
      }
    }
  };

  const activeLayer = ROOM_LAYERS.find((l) => l.id === hovered);
  const toastText = notice ?? state.feedbackText;

  return (
    <div className={`guard-room-screen ${wakeFadeIn ? 'is-waking' : ''}`}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <defs>
          <clipPath id="guard-clip-coffee" clipPathUnits="objectBoundingBox">
            <path
              clipRule="evenodd"
              d="M0.0425 0.868 L0.046 0.856 L0.055 0.847 L0.068 0.839 L0.083 0.834 L0.098 0.832 L0.109 0.834 L0.115 0.841 L0.115 0.875 L0.114 0.915 L0.11 0.945 L0.102 0.962 L0.09 0.973 L0.076 0.979 L0.062 0.977 L0.051 0.968 L0.048 0.958 L0.036 0.958 L0.025 0.951 L0.019 0.938 L0.017 0.922 L0.019 0.906 L0.025 0.894 L0.034 0.888 L0.043 0.888 Z M0.043 0.900 L0.034 0.901 L0.027 0.909 L0.025 0.922 L0.027 0.935 L0.035 0.943 L0.046 0.944 Z"
            />
          </clipPath>
        </defs>
      </svg>

      <div
        className="guard-room-stage"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      >
        <img
          src={GUARD_ROOM_IMG}
          alt="ห้องยาม"
          className="guard-room-base"
          draggable={false}
        />

        {ROOM_LAYERS.map((layer) => (
          <div
            key={layer.id}
            className={`guard-layer-wrap ${hovered === layer.id ? 'is-hovered' : ''}`}
            style={{ transformOrigin: layer.origin }}
          >
            <button
              type="button"
              className="guard-layer-hit"
              style={{ clipPath: layer.clipPath }}
              aria-label={layer.label}
              onMouseEnter={() => setHovered(layer.id)}
              onMouseLeave={() => setHovered((cur) => (cur === layer.id ? null : cur))}
              onFocus={() => setHovered(layer.id)}
              onBlur={() => setHovered((cur) => (cur === layer.id ? null : cur))}
              onClick={() => handleClick(layer.id)}
            >
              <img src={GUARD_ROOM_IMG} alt="" draggable={false} />
            </button>
          </div>
        ))}

        {/* Subtle interactive markers so new & mobile players see all clickable room objects */}
        <button
          type="button"
          className={`guard-hotspot-pin ${!canDrinkCoffee ? 'is-muted' : ''}`}
          style={{ left: '8%', top: '80%' }}
          onClick={() => handleClick('coffee')}
        >
          ☕ กาแฟ ({state.coffeeRemaining})
        </button>

        <button
          type="button"
          className={`guard-hotspot-pin ${!hasReadRules ? 'is-attention' : ''}`}
          style={{ left: '24%', top: '75%' }}
          onClick={() => handleClick('rules')}
        >
          📄 {!hasReadRules ? 'อ่านกฎเข้าเวร' : 'กฎ 4 ข้อ'}
        </button>

        <button
          type="button"
          className={`guard-hotspot-pin ${!hasBrokenCamera ? 'is-primary' : ''}`}
          style={{ left: '50%', top: '57%' }}
          onClick={() => handleClick('tv')}
        >
          📺 ดูกล้อง CCTV
        </button>

        <button
          type="button"
          className={`guard-hotspot-pin ${hasBrokenCamera ? 'is-urgent' : 'is-muted'}`}
          style={{ left: '88%', top: '48%' }}
          onClick={() => handleClick('door')}
        >
          {hasBrokenCamera ? '⚠ ออกไปซ่อมแซม!' : '🚪 ประตู'}
        </button>

        {activeLayer && (
          <div
            className="guard-hover-label"
            style={{ left: activeLayer.labelPos.left, top: activeLayer.labelPos.top }}
          >
            {activeLayer.label}
          </div>
        )}
      </div>

      <div className="guard-hud-top">
        <span>{formatShiftTime(state.shiftMinutes)} น.</span>
        <div className="guard-hud-right">
          <span>
            สติ {Math.round(state.sanity)}% | กาแฟ {state.coffeeRemaining}
          </span>
          {fullscreenSupported && (
            <button
              type="button"
              className="btn-fullscreen-mini"
              onClick={toggleFullscreen}
            >
              {isFullscreen ? '⤢ ออกเต็มจอ' : '⛶ เต็มจอ'}
            </button>
          )}
        </div>
      </div>

      {toastText && <div className="guard-notice-toast">{toastText}</div>}
    </div>
  );
};
