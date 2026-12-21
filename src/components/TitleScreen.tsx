import React, { useState } from 'react';
import { getCameraById } from '../data/cameras';
import { soundManager } from '../engine/soundManager';
import { useFullscreen } from '../hooks/useFullscreen';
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
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const titleCam = getCameraById('CAM-01');

  const handleVolumeChange = (key: keyof AudioSettings, value: number) => {
    const next = { ...volumes, [key]: value };
    setVolumes(next);
    soundManager.setVolumes({ [key]: value });
  };

  const handleStart = () => {
    soundManager.unlock();
    soundManager.playSfx('static');
    onStartShift();
  };

  return (
    <div className="title-screen hsh-title">
      <div className="title-bg hsh-bg">
        <PlaceholderCameraScene camera={titleCam} />
      </div>
      <div className="hsh-dark-gradient" aria-hidden="true" />
      <div className="crt-layer-vignette" />

      {!settingsOpen ? (
        <div className="hsh-menu-column">
          <div className="hsh-logo-wrap">
            <img
              src="/assets/brand/khuen_raem_logo.jpg"
              alt="KHUEN RAEM คืนแรม"
              className="hsh-logo-img"
              draggable={false}
            />
            <h1 className="sr-only">คืนแรม (KHUEN RAEM)</h1>
          </div>

          <nav className="hsh-menu-list" aria-label="เมนูหลัก">
            <button type="button" className="hsh-menu-btn" onClick={handleStart}>
              เริ่มเกม (NEW GAME)
            </button>

            <button
              type="button"
              className="hsh-menu-btn"
              onClick={() => {
                soundManager.unlock();
                soundManager.playSfx('static');
                setSettingsOpen(true);
              }}
            >
              ตั้งค่า (OPTIONS)
            </button>

            <button
              type="button"
              className="hsh-menu-btn"
              onClick={() => {
                soundManager.unlock();
                toggleFullscreen();
              }}
            >
              {isFullscreen ? 'หน้าต่าง (WINDOWED)' : 'เต็มจอ (FULLSCREEN)'}
            </button>
          </nav>

          <p className="hsh-footer-note">บทที่ 1 • อาคาร 6 (23:30 – 06:00 น.)</p>
        </div>
      ) : (
        <div className="hsh-settings-screen" role="dialog" aria-modal="true">
          <h2 className="hsh-settings-title">AUDIO &amp; DISPLAY</h2>

          <div className="hsh-settings-rows">
            <div className="hsh-setting-row">
              <span className="hsh-setting-label">เสียงหลัก (MASTER)</span>
              <div className="hsh-setting-control">
                <input
                  type="range"
                  className="hsh-slider"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volumes.master}
                  onChange={(e) => handleVolumeChange('master', Number(e.target.value))}
                />
                <span className="hsh-setting-val">
                  {Math.round(volumes.master * 100)}%
                </span>
              </div>
            </div>

            <div className="hsh-setting-row">
              <span className="hsh-setting-label">เอฟเฟกต์ (SFX)</span>
              <div className="hsh-setting-control">
                <input
                  type="range"
                  className="hsh-slider"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volumes.sfx}
                  onChange={(e) => handleVolumeChange('sfx', Number(e.target.value))}
                />
                <span className="hsh-setting-val">
                  {Math.round(volumes.sfx * 100)}%
                </span>
              </div>
            </div>

            <div className="hsh-setting-row">
              <span className="hsh-setting-label">บรรยากาศ (AMBIENT)</span>
              <div className="hsh-setting-control">
                <input
                  type="range"
                  className="hsh-slider"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volumes.ambient}
                  onChange={(e) =>
                    handleVolumeChange('ambient', Number(e.target.value))
                  }
                />
                <span className="hsh-setting-val">
                  {Math.round(volumes.ambient * 100)}%
                </span>
              </div>
            </div>

            <div className="hsh-setting-row">
              <span className="hsh-setting-label">โหมดแสดงผล (DISPLAY)</span>
              <div className="hsh-setting-control">
                <button
                  type="button"
                  className="hsh-inline-toggle"
                  onClick={toggleFullscreen}
                >
                  ‹ {isFullscreen ? 'FULLSCREEN' : 'WINDOWED'} ›
                </button>
              </div>
            </div>

            <div className="hsh-setting-row">
              <span className="hsh-setting-label">ทดสอบเสียง (TEST)</span>
              <div className="hsh-setting-control">
                <button
                  type="button"
                  className="hsh-inline-toggle"
                  onClick={() => soundManager.playSfx('alert')}
                >
                  เล่นเสียงตัวอย่าง ›
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="hsh-menu-btn hsh-back-btn"
            onClick={() => {
              soundManager.playSfx('static');
              setSettingsOpen(false);
            }}
          >
            กลับ (BACK)
          </button>
        </div>
      )}
    </div>
  );
};
