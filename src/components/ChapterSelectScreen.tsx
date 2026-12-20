import React, { useEffect, useState } from 'react';
import { CHAPTERS, ChapterDef } from '../data/chapters';
import { soundManager } from '../engine/soundManager';
import { useFullscreen } from '../hooks/useFullscreen';

interface Props {
  onSelectChapter: (chapter: ChapterDef) => void;
  onBackToTitle: () => void;
}

export const ChapterSelectScreen: React.FC<Props> = ({
  onSelectChapter,
  onBackToTitle,
}) => {
  const [selectedId, setSelectedId] = useState<ChapterDef['id']>('ch1');
  const [shotIndex, setShotIndex] = useState(0);
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } =
    useFullscreen();

  const selectedChapter =
    CHAPTERS.find((c) => c.id === selectedId) ?? CHAPTERS[0];
  const shots = selectedChapter.previewShots ?? [];
  const activeShot = shots[shotIndex] ?? shots[0];
  const previewSrc = activeShot?.imagePath ?? selectedChapter.previewImagePath;

  useEffect(() => {
    setShotIndex(0);
  }, [selectedId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundManager.playSfx('static');
        onBackToTitle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBackToTitle]);

  const handleChooseList = (chapter: ChapterDef) => {
    soundManager.unlock();
    soundManager.playSfx('static');
    setSelectedId(chapter.id);
  };

  const handleLaunch = () => {
    if (!selectedChapter.unlocked) return;
    soundManager.unlock();
    soundManager.playSfx('static');
    onSelectChapter(selectedChapter);
  };

  return (
    <div className="chapter-select-screen">
      <div className="crt-tracking-bar" />
      <div className="crt-layer-scanlines" />
      <div className="crt-layer-noise" />
      <div className="crt-glass-glare" />
      <div className="crt-layer-vignette" />

      <div className="title-dvr-topbar">
        <span className="title-rec-badge">
          <span className="rec-dot" />
          ARCHIVE // เลือกพื้นที่เข้าเวร (SELECT CHAPTER)
        </span>
        <div className="topbar-right-cluster">
          <span className="topbar-hide-mobile">DVR-TH2004 // วิทยาลัยอาชีวศึกษา</span>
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

      <div className="chapter-select-shell">
        {/* Left column: Chapter roster (1 unlocked, 2-4 locked) */}
        <aside className="chapter-list-panel" aria-label="รายการบท">
          <div className="chapter-panel-kicker">NIGHT WATCH ASSIGNMENTS</div>
          <h2 className="chapter-panel-heading">เลือกบทที่ต้องการเข้าเวร</h2>

          <div className="chapter-card-list">
            {CHAPTERS.map((chapter) => {
              const isSelected = chapter.id === selectedChapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  className={`chapter-card-btn ${isSelected ? 'is-selected' : ''} ${
                    chapter.unlocked ? 'is-unlocked' : 'is-locked'
                  }`}
                  onClick={() => handleChooseList(chapter)}
                  aria-pressed={isSelected}
                >
                  <div className="chapter-card-top">
                    <span className="chapter-card-code">{chapter.code}</span>
                    <span
                      className={`chapter-status-pill ${
                        chapter.unlocked ? 'unlocked' : 'locked'
                      }`}
                    >
                      {chapter.unlocked ? '● UNLOCKED' : '🔒 LOCKED'}
                    </span>
                  </div>

                  <div className="chapter-card-title">
                    {chapter.unlocked ? chapter.buildingNameTh : chapter.titleTh}
                  </div>

                  <div className="chapter-card-sub">
                    {chapter.unlocked
                      ? chapter.cameraSummary
                      : 'ยังไม่ปลดล็อก — เร็ว ๆ นี้'}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn-dvr-ghost chapter-back-btn"
            onClick={() => {
              soundManager.playSfx('static');
              onBackToTitle();
            }}
          >
            ← กลับเมนูหลัก [ESC]
          </button>
        </aside>

        {/* Right column: Building preview + intro dossier */}
        <section className="chapter-dossier-panel" aria-label="ข้อมูลอาคาร">
          <div className="chapter-preview-frame">
            {selectedChapter.unlocked && previewSrc ? (
              <>
                <img
                  src={previewSrc}
                  alt={selectedChapter.buildingNameTh}
                  className="chapter-preview-img"
                  draggable={false}
                />
                <div className="chapter-preview-scanlines" />
                <div className="chapter-preview-osd-top">
                  <span className="chapter-preview-badge">
                    <span className="rec-dot" />
                    PREVIEW // {activeShot?.label ?? selectedChapter.buildingNameTh}
                  </span>
                  <span className="chapter-preview-signal">SIGNAL: ONLINE</span>
                </div>

                {shots.length > 1 && (
                  <div className="chapter-preview-thumbs">
                    {shots.map((shot, idx) => (
                      <button
                        key={shot.label}
                        type="button"
                        className={`chapter-shot-chip ${
                          idx === shotIndex ? 'active' : ''
                        }`}
                        onClick={() => {
                          soundManager.playSfx('static');
                          setShotIndex(idx);
                        }}
                      >
                        CAM PREVIEW {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="chapter-preview-locked">
                <div className="chapter-locked-stamp">
                  <span className="chapter-locked-icon" aria-hidden="true">
                    🔒
                  </span>
                  <div className="chapter-locked-title">
                    ACCESS DENIED // {selectedChapter.code}
                  </div>
                  <div className="chapter-locked-sub">
                    NO SIGNAL — บทนี้ยังถูกล็อกไว้ (เปิดให้เล่นเฉพาะบทที่ 1 อาคาร 6)
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="chapter-dossier-body">
            <div className="chapter-dossier-header">
              <div>
                <div className="chapter-dossier-code">
                  {selectedChapter.code} // SITE BRIEFING
                </div>
                <h3 className="chapter-dossier-title">
                  {selectedChapter.buildingNameTh}
                </h3>
                <div className="chapter-dossier-tagline">
                  {selectedChapter.taglineTh}
                </div>
              </div>
            </div>

            <p className="chapter-dossier-intro">{selectedChapter.introTh}</p>

            <div className="chapter-meta-grid">
              <div className="chapter-meta-box">
                <span className="chapter-meta-label">เวลาเข้ากะ</span>
                <span className="chapter-meta-value">
                  {selectedChapter.shiftTime}
                </span>
              </div>
              <div className="chapter-meta-box">
                <span className="chapter-meta-label">จุดกล้องวงจรปิด</span>
                <span className="chapter-meta-value">
                  {selectedChapter.cameraSummary}
                </span>
              </div>
              <div className="chapter-meta-box">
                <span className="chapter-meta-label">สถานะพื้นที่</span>
                <span
                  className="chapter-meta-value"
                  style={{
                    color: selectedChapter.unlocked
                      ? 'var(--color-ok)'
                      : 'var(--color-danger)',
                  }}
                >
                  {selectedChapter.difficultyTh}
                </span>
              </div>
            </div>

            <div className="chapter-dossier-actions">
              {selectedChapter.unlocked ? (
                <button
                  type="button"
                  className="btn-dvr-primary chapter-launch-btn"
                  onClick={handleLaunch}
                >
                  ▶ เริ่มเข้าเวร — {selectedChapter.titleTh}
                </button>
              ) : (
                <button
                  type="button"
                  className="chapter-launch-btn is-disabled"
                  disabled
                >
                  🔒 {selectedChapter.code} ยังล็อกอยู่ (เร็ว ๆ นี้)
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
