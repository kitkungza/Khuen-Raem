import React, { useState } from 'react';
import { getCameraById } from '../data/cameras';
import { soundManager } from '../engine/soundManager';
import { AudioSettings } from '../types/game';
import { PlaceholderCameraScene } from './PlaceholderCameraScene';

interface Props {
  onStartShift: () => void;
}

export const TitleScreen: React.FC<Props> = ({ onStartShift }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [volumes, setVolumes] = useState<AudioSettings>(() =>
    soundManager.getVolumes()
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const titleCam = getCameraById('CAM-02');

  const handleVolumeChange = (key: keyof AudioSettings, value: number) => {
    const next = { ...volumes, [key]: value };
    setVolumes(next);
    soundManager.setVolumes({ [key]: value });
  };

  const toggleFullscreen = () => {
    soundManager.unlock();
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => undefined);
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => undefined);
    }
  };

  const handleStart = () => {
    soundManager.unlock();
    soundManager.playSfx('static');
    onStartShift();
  };

  return (
    <div className="title-screen">
      <div className="title-bg">
        <PlaceholderCameraScene camera={titleCam} />
      </div>
      <div className="crt-tracking-bar" />
      <div className="crt-layer-scanlines" />
      <div className="crt-layer-noise" />
      <div className="crt-glass-glare" />
      <div className="crt-layer-vignette" />

      <div className="title-dvr-topbar">
        <span className="title-rec-badge">
          <span className="rec-dot" />
          REC // CH-02 ทางเดิน ชั้น 2 อาคาร 6
        </span>
        <span>DVR-TH2004 // วิทยาลัยอาชีวศึกษา (7 CAMERAS)</span>
      </div>

      <div className="title-menu-panel">
        <div className="title-kicker">BUILDING 06 // NIGHT WATCH SYSTEM</div>
        <h1 className="title-heading">คืนแรม</h1>
        <p className="title-subtitle">
          บทที่ 1: อาคาร 6 (Web Demo) — เข้าเวรกะกลางคืน 23:30 – 06:00 น.
          <br />
          เฝ้ากล้องวงจรปิดทั้ง 7 จุด ตรวจจับสิ่งผิดปกติ และซ่อมระบบไฟเมื่อเกิดเหตุขัดข้อง
        </p>

        <div className="dvr-menu-list">
          <button type="button" className="dvr-menu-btn" onClick={handleStart}>
            <span className="dvr-btn-label">
              <span className="dvr-led" aria-hidden="true" />
              เริ่มกะ (NEW SHIFT)
            </span>
            <span className="btn-code">▶</span>
          </button>

          <button
            type="button"
            className="dvr-menu-btn"
            onClick={() => {
              soundManager.unlock();
              soundManager.playSfx('static');
              setSettingsOpen(true);
            }}
          >
            <span className="dvr-btn-label">
              <span className="dvr-led" aria-hidden="true" />
              ตั้งค่าเสียง (AUDIO)
            </span>
            <span className="btn-code">◈</span>
          </button>

          <button
            type="button"
            className="dvr-menu-btn"
            onClick={toggleFullscreen}
          >
            <span className="dvr-btn-label">
              <span className="dvr-led" aria-hidden="true" />
              {isFullscreen ? 'ออกจากเต็มจอ (WINDOWED)' : 'เต็มจอ (FULLSCREEN)'}
            </span>
            <span className="btn-code">⛶</span>
          </button>
        </div>

        <div className="title-footer-hint">
          TIP: ใช้ปุ่ม A/D หรือลูกศรสลับกล้อง • กดคลิกซ้ายค้างเพื่อรายงานสิ่งผิดปกติ
        </div>
      </div>

      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="dvr-dialog">
            <h2>ตั้งค่าระบบเสียง (AUDIO CONFIG)</h2>

            <div className="volume-row">
              <div className="volume-row-header">
                <span>เสียงหลัก (Master)</span>
                <span>{Math.round(volumes.master * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volumes.master}
                onChange={(e) => handleVolumeChange('master', Number(e.target.value))}
              />
            </div>

            <div className="volume-row">
              <div className="volume-row-header">
                <span>เอฟเฟกต์ &amp; หัวใจเต้น (SFX)</span>
                <span>{Math.round(volumes.sfx * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volumes.sfx}
                onChange={(e) => handleVolumeChange('sfx', Number(e.target.value))}
              />
            </div>

            <div className="volume-row">
              <div className="volume-row-header">
                <span>บรรยากาศกลางคืน (Ambient)</span>
                <span>{Math.round(volumes.ambient * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volumes.ambient}
                onChange={(e) =>
                  handleVolumeChange('ambient', Number(e.target.value))
                }
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn-dvr-ghost"
                onClick={() => soundManager.playSfx('alert')}
              >
                ทดสอบเสียง
              </button>
              <button
                type="button"
                className="btn-dvr-primary"
                onClick={() => setSettingsOpen(false)}
              >
                บันทึกและปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
