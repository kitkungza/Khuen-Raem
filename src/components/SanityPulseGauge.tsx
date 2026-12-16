import React from 'react';

interface Props {
  sanity: number;
}

export const SanityPulseGauge: React.FC<Props> = ({ sanity }) => {
  const strokeColor =
    sanity < 40 ? '#d62828' : sanity < 70 ? '#e09f3e' : '#59a96a';

  return (
    <div className="sanity-gauge">
      <span className="sanity-label">ค่าสติ</span>
      <svg
        width="74"
        height="22"
        viewBox="0 0 74 22"
        aria-hidden="true"
        style={{ overflow: 'visible' }}
      >
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          points="0,12 14,12 20,4 25,19 31,2 37,16 42,12 74,12"
        />
      </svg>
      <span className="sanity-value" style={{ color: strokeColor }}>
        {sanity}%
      </span>
    </div>
  );
};
