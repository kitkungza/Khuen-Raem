import React, { useEffect, useState } from 'react';
import {
  ENDING_FALLBACK_META,
  INTRO_FALLBACK_LINES,
  VIDEO_PATHS,
} from '../data/mediaManifest';

interface Props {
  mode: 'intro_video' | 'ending_win' | 'ending_sanity' | 'ending_cctv_fail';
  onIntroComplete: () => void;
  onRestartToTitle: () => void;
  onReplayShift: () => void;
  onQuickReplayShift?: () => void;
}

export const VideoCutscene: React.FC<Props> = ({
  mode,
  onIntroComplete,
  onRestartToTitle,
  onReplayShift,
  onQuickReplayShift,
}) => {
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);

  const videoSrc =
    mode === 'intro_video'
      ? VIDEO_PATHS.intro
      : mode === 'ending_win'
      ? VIDEO_PATHS.endingWin
      : mode === 'ending_sanity'
      ? VIDEO_PATHS.endingSanity
      : VIDEO_PATHS.endingCctvFail;

  useEffect(() => {
    setVideoFailed(false);
    setVideoEnded(false);
    setLineIndex(0);
  }, [mode]);

  // ESC shortcut to skip intro cutscene
  useEffect(() => {
    if (mode !== 'intro_video') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onIntroComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onIntroComplete]);

  // Auto-advance fallback dialogue lines during intro_video
  useEffect(() => {
    if (mode !== 'intro_video' || !videoFailed) return;
    const current = INTRO_FALLBACK_LINES[lineIndex];
    if (!current) {
      onIntroComplete();
      return;
    }
    const timer = window.setTimeout(() => {
      if (lineIndex + 1 >= INTRO_FALLBACK_LINES.length) {
        onIntroComplete();
      } else {
        setLineIndex((prev) => prev + 1);
      }
    }, current.durationMs);
    return () => window.clearTimeout(timer);
  }, [mode, videoFailed, lineIndex, onIntroComplete]);

  const handleAdvanceIntroLine = () => {
    if (lineIndex + 1 >= INTRO_FALLBACK_LINES.length) {
      onIntroComplete();
    } else {
      setLineIndex((prev) => prev + 1);
    }
  };

  if (mode === 'intro_video') {
    const activeLine =
      INTRO_FALLBACK_LINES[
        Math.min(lineIndex, INTRO_FALLBACK_LINES.length - 1)
      ];

    return (
      <div className="cutscene-screen">
        <div className="crt-layer-scanlines" />
        <div className="crt-layer-vignette" />

        <button
          type="button"
          className="cutscene-skip-btn"
          onClick={onIntroComplete}
        >
          ข้ามคัตซีน [ESC] ⏭
        </button>

        {!videoFailed ? (
          <video
            key={videoSrc}
            src={videoSrc}
            className="cutscene-video"
            autoPlay
            playsInline
            onEnded={onIntroComplete}
            onError={() => setVideoFailed(true)}
          />
        ) : (
          <div className="cutscene-fallback-stage">
            <div className="cutscene-vhs-osd">
              <span>PLAY ▶</span>
              <span>SP // 00:00:{String(lineIndex * 4).padStart(2, '0')}</span>
            </div>
            <div className="cutscene-badge">
              INTERVIEW TAPE // HR กฤษดา &amp; อัด (รอวางไฟล์ {videoSrc})
            </div>

            <div className="cutscene-dialogue-box">
              <div className="cutscene-speaker">{activeLine.speaker}</div>
              <div className="cutscene-line">“{activeLine.text}”</div>
            </div>

            <div className="cutscene-controls">
              <span>
                บทสนทนา {lineIndex + 1} / {INTRO_FALLBACK_LINES.length}
              </span>
              <button
                type="button"
                className="btn-dvr-primary"
                onClick={handleAdvanceIntroLine}
              >
                {lineIndex + 1 >= INTRO_FALLBACK_LINES.length
                  ? 'ไปต่อ →'
                  : 'ประโยคถัดไป →'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const meta = ENDING_FALLBACK_META[mode];

  return (
    <div className="cutscene-screen">
      <div className="crt-layer-scanlines" />
      <div className="crt-layer-vignette" />

      {!videoFailed && !videoEnded ? (
        <>
          <video
            key={videoSrc}
            src={videoSrc}
            className="cutscene-video"
            autoPlay
            playsInline
            onEnded={() => setVideoEnded(true)}
            onError={() => setVideoFailed(true)}
          />
          <button
            type="button"
            className="cutscene-skip-btn"
            onClick={() => setVideoEnded(true)}
          >
            ข้ามวิดีโอ ⏭
          </button>
        </>
      ) : (
        <div className="cutscene-fallback-stage">
          <div
            className="cutscene-badge"
            style={{
              color: mode === 'ending_win' ? 'var(--color-ok)' : 'var(--color-danger)',
            }}
          >
            {meta.badge}
          </div>

          <h2 style={{ margin: 0, fontSize: 32 }}>{meta.titleTh}</h2>

          <div
            className="cutscene-dialogue-box"
            style={{
              borderLeftColor:
                mode === 'ending_win' ? 'var(--color-ok)' : 'var(--color-danger)',
            }}
          >
            {meta.lines.map((line, i) => (
              <p
                key={i}
                style={{
                  margin: '4px 0',
                  fontSize: 17,
                  lineHeight: 1.6,
                  color: i === meta.lines.length - 1 ? 'var(--color-warning)' : 'var(--text-primary)',
                }}
              >
                {line}
              </p>
            ))}
          </div>

          <div className="cutscene-controls">
            <span style={{ fontSize: 11 }}>
              ไฟล์วิดีโอคัตซีนจบ: {videoSrc}
            </span>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-dvr-ghost"
                onClick={onRestartToTitle}
              >
                กลับเมนูหลัก
              </button>
              <button
                type="button"
                className="btn-dvr-ghost"
                onClick={onReplayShift}
              >
                เริ่มใหม่ตั้งแต่คัตซีน
              </button>
              {onQuickReplayShift && (
                <button
                  type="button"
                  className="btn-dvr-primary"
                  onClick={onQuickReplayShift}
                >
                  ⚡ เข้าเวรใหม่ทันที
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
