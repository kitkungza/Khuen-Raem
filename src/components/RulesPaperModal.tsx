import React, { useEffect } from 'react';
import { RULES_PAPER_CONTENT } from '../data/rulesContent';
import { soundManager } from '../engine/soundManager';

interface Props {
  isIntro: boolean;
  onClose: () => void;
}

export const RulesPaperModal: React.FC<Props> = ({ isIntro, onClose }) => {
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    soundManager.playSfx('paper');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return (
    <div className="modal-backdrop rules-paper-stage" role="dialog" aria-modal="true">
      <article className="rules-paper">
        {/* Masking / Scotch Tape Strips holding the note */}
        <div className="paper-tape top-left" aria-hidden="true" />
        <div className="paper-tape top-right" aria-hidden="true" />

        {/* Crumpled paper fibers, fold lines, and coffee ring stain overlay */}
        <svg
          className="paper-crumple-svg"
          viewBox="0 0 640 780"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <filter id="paperNoiseFilter" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.032"
                numOctaves="4"
                seed="14"
                result="noise"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.45  0 0 0 0 0.34  0 0 0 0 0.22  0 0 0 0.22 0"
                in="noise"
                result="coloredNoise"
              />
            </filter>
          </defs>

          {/* Organic blotchy paper texture */}
          <rect
            width="640"
            height="780"
            filter="url(#paperNoiseFilter)"
            opacity="0.72"
          />

          {/* Horizontal center fold (folded in half) */}
          <line
            x1="0"
            y1="388"
            x2="640"
            y2="394"
            stroke="rgba(72, 50, 24, 0.28)"
            strokeWidth="2.5"
          />
          <line
            x1="0"
            y1="390.5"
            x2="640"
            y2="396.5"
            stroke="rgba(255, 250, 238, 0.55)"
            strokeWidth="1.5"
          />

          {/* Vertical off-center fold */}
          <line
            x1="316"
            y1="0"
            x2="322"
            y2="780"
            stroke="rgba(72, 50, 24, 0.16)"
            strokeWidth="2"
          />
          <line
            x1="318"
            y1="0"
            x2="324"
            y2="780"
            stroke="rgba(255, 250, 238, 0.35)"
            strokeWidth="1.2"
          />

          {/* Crumple & diagonal crinkle ridges */}
          <path
            d="M 18 110 L 145 190 L 210 155 M 480 42 L 420 140 L 535 230 M 65 540 L 175 495 L 250 580 M 445 645 L 555 575 L 625 630 M 140 28 L 220 96 M 560 320 L 470 392 L 590 460"
            fill="none"
            stroke="rgba(76, 52, 24, 0.2)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 18 112 L 145 192 L 210 157 M 480 44 L 420 142 L 535 232 M 65 542 L 175 497 L 250 582 M 445 647 L 555 577 L 625 632"
            fill="none"
            stroke="rgba(255, 252, 242, 0.48)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Coffee cup ring stain near bottom-left */}
          <g opacity="0.55">
            <ellipse
              cx="118"
              cy="672"
              rx="48"
              ry="44"
              fill="none"
              stroke="rgba(104, 64, 28, 0.28)"
              strokeWidth="4.5"
              strokeDasharray="18 3 42 2 28 4"
            />
            <ellipse
              cx="120"
              cy="670"
              rx="45"
              ry="42"
              fill="none"
              stroke="rgba(116, 74, 34, 0.14)"
              strokeWidth="8"
            />
            <circle cx="174" cy="642" r="3.5" fill="rgba(104, 64, 28, 0.22)" />
            <circle cx="64" cy="708" r="2.5" fill="rgba(104, 64, 28, 0.2)" />
          </g>
        </svg>

        {/* Weathered Thai office rubber stamp */}
        <div className="paper-stamp" aria-hidden="true">
          <div>ฝ่ายอาคารสถานที่</div>
          <div>เวรกะดึก • อาคาร 6</div>
        </div>

        <div className="rules-paper-content">
          <header className="rules-paper-header">
            <h2>{RULES_PAPER_CONTENT.collegeName}</h2>
            <p>{RULES_PAPER_CONTENT.docCode}</p>
          </header>

          <p style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 600 }}>
            {RULES_PAPER_CONTENT.introNote}
          </p>

          <ol className="rules-list">
            {RULES_PAPER_CONTENT.rules.map((rule) => (
              <li key={rule.number}>
                <span>{rule.text}</span>
                {rule.redNote && (
                  <span className="rules-red-note">{rule.redNote}</span>
                )}
              </li>
            ))}
          </ol>

          <div className="rules-liability">
            หมายเหตุท้ายสัญญา: “{RULES_PAPER_CONTENT.liabilityFooter}”
          </div>
        </div>
      </article>

      <div className="rules-actions">
        <button type="button" className="btn-paper-accept" onClick={onClose}>
          {isIntro ? 'เริ่มงาน' : 'พับเก็บกระดาษ [ESC / TAB]'}
        </button>
      </div>
    </div>
  );
};
