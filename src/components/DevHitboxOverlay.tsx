import React, { useState } from 'react';
import { CameraId, HitboxRect, ScreenMode } from '../types/game';

interface Props {
  currentCamera: CameraId;
  shiftMinutes: number;
  sanity: number;
  fastClock: boolean;
  drawHitboxMode: boolean;
  lastHitbox: HitboxRect | null;
  onToggleFastClock: () => void;
  onToggleDrawHitbox: () => void;
  onSetMinute: (min: number) => void;
  onForceAnomaly: (cam: CameraId) => void;
  onTriggerMission: (missionId: string) => void;
  onSetSanity: (sanity: number) => void;
  onJumpScreen: (screen: ScreenMode) => void;
}

export const DevHitboxOverlay: React.FC<Props> = ({
  currentCamera,
  shiftMinutes,
  sanity,
  fastClock,
  drawHitboxMode,
  lastHitbox,
  onToggleFastClock,
  onToggleDrawHitbox,
  onSetMinute,
  onForceAnomaly,
  onTriggerMission,
  onSetSanity,
  onJumpScreen,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const hitboxJson = lastHitbox ? JSON.stringify(lastHitbox) : null;

  const copyHitbox = () => {
    if (!hitboxJson || !navigator.clipboard) return;
    navigator.clipboard.writeText(hitboxJson).catch(() => undefined);
  };

  return (
    <aside className="dev-hitbox-overlay">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: 'var(--color-warning)',
          fontWeight: 700,
          borderBottom: collapsed ? 'none' : '1px solid #314237',
          paddingBottom: collapsed ? 0 : 6,
        }}
      >
        <span>DEV (?dev=1) m={shiftMinutes} | s={sanity}</span>
        <button
          type="button"
          className="dev-btn"
          style={{ padding: '2px 6px' }}
          onClick={() => setCollapsed((v) => !v)}
        >
          {collapsed ? 'เปิด' : 'ย่อ'}
        </button>
      </div>

      {!collapsed && (
        <>

      <div className="dev-hitbox-grid">
        <button
          type="button"
          className={`dev-btn ${drawHitboxMode ? 'active' : ''}`}
          onClick={onToggleDrawHitbox}
        >
          {drawHitboxMode ? '■ วาด Hitbox: ON' : 'วาด Hitbox'}
        </button>
        <button
          type="button"
          className={`dev-btn ${fastClock ? 'active' : ''}`}
          onClick={onToggleFastClock}
        >
          {fastClock ? '⏩ เวลา 12x: ON' : 'เวลา 12x'}
        </button>

        <button
          type="button"
          className="dev-btn"
          onClick={() => onForceAnomaly(currentCamera)}
        >
          + ผี ({currentCamera})
        </button>
        <button
          type="button"
          className="dev-btn"
          onClick={() => onSetMinute(30)}
        >
          ข้ามไป 00:00
        </button>

        <button
          type="button"
          className="dev-btn"
          onClick={() => onTriggerMission('mission_f2_breaker')}
        >
          ภารกิจตู้ไฟ ชั้น 2
        </button>
        <button
          type="button"
          className="dev-btn"
          onClick={() => onTriggerMission('mission_f3_camera')}
        >
          ภารกิจกล้อง ชั้น 3
        </button>

        <button
          type="button"
          className="dev-btn"
          onClick={() => onTriggerMission('mission_f3_stairs_camera')}
        >
          ภารกิจกล้อง โถงชั้น 3
        </button>
        <button
          type="button"
          className="dev-btn"
          onClick={() => onSetSanity(Math.max(0, sanity - 30))}
        >
          ลดสติ -30%
        </button>

        <button
          type="button"
          className="dev-btn"
          onClick={() => onSetSanity(0)}
        >
          เทสต์สติหมด (0%)
        </button>
        <button
          type="button"
          className="dev-btn"
          onClick={() => onJumpScreen('ending_win')}
        >
          เทสต์จบ 06:00
        </button>
      </div>

      {hitboxJson && (
        <div
          style={{
            marginTop: 8,
            padding: 6,
            background: '#050806',
            border: '1px solid #314237',
          }}
        >
          <div style={{ color: 'var(--color-ok)', marginBottom: 4 }}>
            Hitbox ล่าสุด (%):
          </div>
          <code style={{ wordBreak: 'break-all' }}>{hitboxJson}</code>
          <div style={{ marginTop: 4 }}>
            <button type="button" className="dev-btn" onClick={copyHitbox}>
              คัดลอกพิกัด
            </button>
          </div>
        </div>
      )}
        </>
      )}
    </aside>
  );
};
