import React from 'react';
import { RULES_PAPER_CONTENT } from '../data/rulesContent';

interface Props {
  isIntro: boolean;
  onClose: () => void;
}

export const RulesPaperModal: React.FC<Props> = ({ isIntro, onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <article className="rules-paper">
        <header className="rules-paper-header">
          <h2>{RULES_PAPER_CONTENT.collegeName}</h2>
          <p>{RULES_PAPER_CONTENT.docCode}</p>
        </header>

        <p style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600 }}>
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

        <div className="rules-actions">
          <button type="button" className="btn-paper-accept" onClick={onClose}>
            {isIntro ? 'รับทราบและเริ่มตรวจกล้อง (23:30 น.)' : 'พับเก็บกระดาษ [TAB]'}
          </button>
        </div>
      </article>
    </div>
  );
};
