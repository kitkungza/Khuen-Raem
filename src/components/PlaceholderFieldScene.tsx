import React, { useEffect, useState } from 'react';
import { FieldNodeDef } from '../types/game';

interface Props {
  node: FieldNodeDef;
  overrideImagePath?: string;
}

export const PlaceholderFieldScene: React.FC<Props> = ({
  node,
  overrideImagePath,
}) => {
  const activeSrc = overrideImagePath ?? node.imagePath;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [activeSrc]);

  if (!imgFailed) {
    return (
      <img
        src={activeSrc}
        alt={node.labelTh}
        className="cctv-scene-img"
        draggable={false}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="cctv-scene-img"
      aria-label={node.labelTh}
    >
      <rect x="0" y="0" width="1280" height="720" fill="#0d130f" />
      {node.preset === 'stairs' && (
        <g stroke="#3b4d40" strokeWidth="3" fill="#131c16">
          {[0, 1, 2, 3, 4, 5].map((step) => (
            <rect
              key={step}
              x={220 + step * 34}
              y={560 - step * 62}
              width={840 - step * 68}
              height={46}
            />
          ))}
          <line x1="200" y1="580" x2="410" y2="180" stroke="#536858" strokeWidth="6" />
          <line x1="1080" y1="580" x2="870" y2="180" stroke="#536858" strokeWidth="6" />
        </g>
      )}
      {node.preset === 'breaker_wall' && (
        <g stroke="#4b5a50" strokeWidth="3" fill="#18201b">
          <rect x="440" y="130" width="400" height="460" />
          <rect x="490" y="180" width="300" height="340" fill="#232b27" />
          <circle cx="760" cy="350" r="14" fill="#d62828" />
          <text
            x="640"
            y="245"
            textAnchor="middle"
            fill="#e09f3e"
            fontSize="24"
            fontFamily="Chakra Petch, sans-serif"
          >
            ตู้ควบคุมไฟฟ้า
          </text>
        </g>
      )}
      {node.preset === 'camera_mount' && (
        <g stroke="#4b5a50" strokeWidth="3" fill="#151d18">
          <rect x="180" y="90" width="920" height="540" fill="#0c120e" />
          <rect x="520" y="140" width="220" height="120" fill="#1e2721" />
          <rect x="560" y="340" width="160" height="200" fill="#18201b" />
          <line x1="600" y1="260" x2="600" y2="340" stroke="#d62828" strokeWidth="4" />
          <line x1="650" y1="260" x2="680" y2="310" stroke="#e09f3e" strokeWidth="4" />
        </g>
      )}
      {(node.preset === 'booth_exit' ||
        node.preset === 'corridor_dark' ||
        node.preset === 'auditorium_door' ||
        node.preset === 'auditorium_inside') && (
        <g stroke="#36473b" strokeWidth="2.5" fill="none">
          <polygon points="0,0 430,200 430,510 0,720" fill="#111813" />
          <polygon points="1280,0 850,200 850,510 1280,720" fill="#111813" />
          <rect x="430" y="200" width="420" height="310" fill="#090e0b" />
          <rect x="510" y="240" width="260" height="270" fill="#151e18" />
        </g>
      )}
      <text
        x="50%"
        y="694"
        textAnchor="middle"
        fill="#445c4b"
        fontSize="15"
        fontFamily="JetBrains Mono, monospace"
      >
        [FIELD NODE PLACEHOLDER // {node.imagePath}]
      </text>
    </svg>
  );
};
