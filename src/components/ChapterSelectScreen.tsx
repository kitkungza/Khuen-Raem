import React, { useEffect, useState } from 'react';
import { CHAPTERS, ChapterDef } from '../data/chapters';
import { soundManager } from '../engine/soundManager';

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
    <div className="title-screen hsh-title hsh-chapter-screen">
      {selectedChapter.unlocked && previewSrc ? (
        <div className="title-bg hsh-bg">
          <img
            src={previewSrc}
            alt={selectedChapter.buildingNameTh}
            className="hsh-chapter-bg-img"
            draggable={false}
          />
        </div>
      ) : (
        <div className="title-bg hsh-bg hsh-chapter-bg-locked" />
      )}
      <div className="hsh-dark-gradient hsh-chapter-gradient" aria-hidden="true" />
      <div className="crt-layer-vignette" />

      <div className="hsh-chapter-layout">
        {/* Left: borderless chapter roster */}
        <aside className="hsh-chapter-list" aria-label="รายการบท">
          <h2 className="hsh-settings-title" style={{ marginBottom: 22 }}>
            เลือกคืน
          </h2>

          <div className="hsh-menu-list">
            {CHAPTERS.map((chapter) => {
              const isSelected = chapter.id === selectedChapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  className={`hsh-menu-btn hsh-chapter-btn ${
                    isSelected ? 'is-active' : ''
                  } ${chapter.unlocked ? '' : 'is-locked'}`}
                  onClick={() => handleChooseList(chapter)}
                  aria-pressed={isSelected}
                >
                  <span>
                    {chapter.code} —{' '}
                    {chapter.unlocked ? chapter.buildingNameTh : 'ล็อกอยู่'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="hsh-menu-btn hsh-back-btn"
            style={{ marginTop: 32 }}
            onClick={() => {
              soundManager.playSfx('static');
              onBackToTitle();
            }}
          >
            กลับ (BACK)
          </button>
        </aside>

        {/* Right: minimal dossier text floating directly on dark gradient */}
        <section className="hsh-chapter-info" aria-label="ข้อมูลอาคาร">
          <div className="hsh-chapter-code">{selectedChapter.code}</div>
          <h3 className="hsh-chapter-title">{selectedChapter.buildingNameTh}</h3>
          <p className="hsh-chapter-tagline">{selectedChapter.taglineTh}</p>
          <p className="hsh-chapter-desc">{selectedChapter.introTh}</p>

          <div className="hsh-chapter-meta">
            <span>เวลา: {selectedChapter.shiftTime}</span>
            <span>{selectedChapter.cameraSummary}</span>
            <span>{selectedChapter.difficultyTh}</span>
          </div>

          {selectedChapter.unlocked && shots.length > 1 && (
            <div className="hsh-chapter-shots">
              {shots.map((shot, idx) => (
                <button
                  key={shot.label}
                  type="button"
                  className={`hsh-hud-link ${idx === shotIndex ? 'is-active' : ''}`}
                  onClick={() => {
                    soundManager.playSfx('static');
                    setShotIndex(idx);
                  }}
                >
                  มุมกล้อง {idx + 1}
                </button>
              ))}
            </div>
          )}

          {selectedChapter.unlocked ? (
            <button
              type="button"
              className="hsh-menu-btn hsh-launch-btn"
              onClick={handleLaunch}
            >
              ▶ เริ่มเข้าเวร — {selectedChapter.titleTh}
            </button>
          ) : (
            <div className="hsh-locked-note">บทนี้ยังถูกล็อกอยู่ — เร็ว ๆ นี้</div>
          )}
        </section>
      </div>
    </div>
  );
};
