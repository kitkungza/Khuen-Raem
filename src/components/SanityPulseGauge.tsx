import React from 'react';

interface Props {
  sanity: number;
}

export const SanityPulseGauge: React.FC<Props> = ({ sanity }) => {
  const strokeColor =
    sanity < 40 ? '#d62828' : sanity < 70 ? '#e09f3e' : '#59a96a';
  const pulseDuration =
    sanity < 40 ? '0.85s' : sanity < 70 ? '1.5s' : '2.4s';

  return (
    <div className="sanity-gauge">
      <div className="sanity-title-stack">
        <span
          className="sanity-status-dot"
          style={{
            backgroundColor: strokeColor,
            boxShadow: `0 0 8px ${strokeColor}`,
            animationDuration: pulseDuration,
          }}
        />
        <span className="sanity-label">ค่าสติ</span>
      </div>

      <div className="sanity-scope">
        <svg
          width="88"
          height="26"
          viewBox="0 0 88 26"
          aria-hidden="true"
          style={{ display: 'block' }}
        >
          {/* Faint glow trace */}
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeOpacity="0.26"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="0,14 16,14 23,5 28,22 35,3 41,18 47,14 88,14"
          />
          {/* Animated live ECG trace */}
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="160"
            style={{
              animation: `ecgSweep ${pulseDuration} linear infinite`,
            }}
            points="0,14 16,14 23,5 28,22 35,3 41,18 47,14 88,14"
          />
        </svg>
      </div>

      <span className="sanity-value" style={{ color: strokeColor }}>
        {sanity}%
      </span>
    </div>
  );
};
