import React, { useEffect, useState } from 'react';
import { AnomalyDef, CameraDef } from '../types/game';

interface Props {
  camera: CameraDef;
  activeAnomaly?: AnomalyDef;
}

function renderAnomalyOverlaySvg(anomaly: AnomalyDef): React.ReactNode {
  const { x, y, w, h } = anomaly.hitbox;
  const cx = x + w / 2;
  const cy = y + h / 2;

  switch (anomaly.placeholderKind) {
    case 'extra_chair_turned':
      return (
        <g>
          <rect
            x={`${x + 2}%`}
            y={`${y + 2}%`}
            width={`${w - 4}%`}
            height={`${h - 4}%`}
            fill="#1f2c24"
            stroke="#d4ddd6"
            strokeWidth="1.5"
            opacity="0.9"
          />
          <line
            x1={`${x + 4}%`}
            y1={`${y + 8}%`}
            x2={`${x + w - 4}%`}
            y2={`${y + 8}%`}
            stroke="#e09f3e"
            strokeWidth="2"
          />
        </g>
      );
    case 'whiteboard_text':
      return (
        <g>
          <rect
            x={`${x}%`}
            y={`${y}%`}
            width={`${w}%`}
            height={`${h}%`}
            fill="#141e18"
            stroke="#8ea394"
            strokeWidth="1.5"
          />
          <text
            x={`${cx}%`}
            y={`${cy + 2}%`}
            textAnchor="middle"
            fill="#d62828"
            fontSize="24"
            fontWeight="700"
          >
            อย่ามองกล้อง
          </text>
        </g>
      );
    case 'door_ajar':
      return (
        <g>
          <rect
            x={`${x}%`}
            y={`${y}%`}
            width={`${w}%`}
            height={`${h}%`}
            fill="#020302"
            stroke="#6f8074"
            strokeWidth="2"
          />
          <polygon
            points={`${x * 12.8},${y * 7.2} ${(x + w * 0.55) * 12.8},${(y + 4) * 7.2} ${(x + w * 0.55) * 12.8},${(y + h - 3) * 7.2} ${x * 12.8},${(y + h) * 7.2}`}
            fill="#1f2d24"
            stroke="#8ea394"
          />
        </g>
      );
    case 'red_monitors':
      return (
        <g>
          <rect
            x={`${x}%`}
            y={`${y}%`}
            width={`${w * 0.44}%`}
            height={`${h}%`}
            fill="#7a1111"
            stroke="#d62828"
            strokeWidth="2"
          />
          <rect
            x={`${x + w * 0.54}%`}
            y={`${y}%`}
            width={`${w * 0.44}%`}
            height={`${h}%`}
            fill="#7a1111"
            stroke="#d62828"
            strokeWidth="2"
          />
          <circle cx={`${x + w * 0.22}%`} cy={`${cy}%`} r="7" fill="#ffdddd" />
          <circle cx={`${x + w * 0.76}%`} cy={`${cy}%`} r="7" fill="#ffdddd" />
        </g>
      );
    case 'wet_footprints':
      return (
        <g opacity="0.9">
          {[0, 1, 2, 3, 4].map((step) => (
            <ellipse
              key={step}
              cx={`${x + 3 + step * (w / 5)}%`}
              cy={`${y + 6 + (step % 2) * 8}%`}
              rx="10"
              ry="18"
              fill="#030504"
              stroke="#3a4c40"
            />
          ))}
        </g>
      );
    case 'dark_stain_door':
      return (
        <ellipse
          cx={`${cx}%`}
          cy={`${cy + 3}%`}
          rx={`${w * 0.52}%`}
          ry={`${h * 0.45}%`}
          fill="#1b0505"
          stroke="#6b1111"
          strokeWidth="2"
        />
      );
    case 'handprints_window':
      return (
        <g fill="#a6b5aa" opacity="0.72">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <circle
                cx={`${x + 4 + (i % 2) * 9}%`}
                cy={`${y + 8 + Math.floor(i / 2) * 11}%`}
                r="10"
              />
              <rect
                x={`${x + 3 + (i % 2) * 9}%`}
                y={`${y + 4 + Math.floor(i / 2) * 11}%`}
                width="3"
                height="12"
              />
            </g>
          ))}
        </g>
      );
    case 'sacred_thread':
      return (
        <g>
          <line
            x1={`${x}%`}
            y1={`${y + 4}%`}
            x2={`${x + w}%`}
            y2={`${y + h - 4}%`}
            stroke="#d4ddd6"
            strokeWidth="3"
            strokeDasharray="6 4"
          />
          <line
            x1={`${x}%`}
            y1={`${y + h - 4}%`}
            x2={`${x + w}%`}
            y2={`${y + 4}%`}
            stroke="#d4ddd6"
            strokeWidth="2.5"
          />
        </g>
      );
    case 'glowing_eyes':
      return (
        <g>
          <rect
            x={`${x}%`}
            y={`${y}%`}
            width={`${w}%`}
            height={`${h}%`}
            fill="#020302"
            opacity="0.92"
          />
          <circle cx={`${cx - 2.2}%`} cy={`${cy}%`} r="6" fill="#eef6ef" />
          <circle cx={`${cx + 2.2}%`} cy={`${cy}%`} r="6" fill="#eef6ef" />
        </g>
      );
    case 'pale_hand':
      return (
        <g>
          <path
            d={`M ${cx * 12.8 - 25} ${(y + h) * 7.2} L ${cx * 12.8 - 10} ${(y + 6) * 7.2} L ${cx * 12.8 + 15} ${(y + 3) * 7.2} L ${cx * 12.8 + 25} ${(y + h) * 7.2} Z`}
            fill="#b7c2b9"
            stroke="#4e5951"
          />
        </g>
      );
    case 'crouching_desk':
    case 'tall_silhouette':
    case 'shadow_figure':
    case 'figure_near_lens':
    default:
      return (
        <g>
          <ellipse
            cx={`${cx}%`}
            cy={`${y + h * 0.24}%`}
            rx={`${w * 0.24}%`}
            ry={`${h * 0.16}%`}
            fill="#040605"
            stroke="#4d5d51"
            strokeWidth="1.5"
          />
          <path
            d={`M ${(cx - w * 0.34) * 12.8} ${(y + h) * 7.2} Q ${cx * 12.8} ${(y + h * 0.32) * 7.2} ${(cx + w * 0.34) * 12.8} ${(y + h) * 7.2} Z`}
            fill="#040605"
            stroke="#36443a"
            strokeWidth="1.5"
          />
          <circle cx={`${cx - 1.5}%`} cy={`${y + h * 0.23}%`} r="3.5" fill="#d62828" />
          <circle cx={`${cx + 1.5}%`} cy={`${y + h * 0.23}%`} r="3.5" fill="#d62828" />
        </g>
      );
  }
}

function renderRoomGeometry(camera: CameraDef): React.ReactNode {
  switch (camera.preset) {
    case 'ground_lobby':
      return (
        <g stroke="#2a3a2f" strokeWidth="2" fill="none">
          <rect x="40" y="40" width="1200" height="640" fill="#090f0b" />
          {/* Pillars */}
          <rect x="170" y="90" width="65" height="470" fill="#101913" />
          <rect x="1040" y="90" width="65" height="470" fill="#101913" />
          {/* Open yard horizon & notice board */}
          <line x1="80" y1="520" x2="1200" y2="520" />
          <rect x="470" y="180" width="340" height="145" fill="#0d1510" />
          <rect x="300" y="400" width="170" height="60" fill="#121c15" />
          <rect x="810" y="400" width="170" height="60" fill="#121c15" />
        </g>
      );
    case 'classroom_1':
      return (
        <g stroke="#2c3e32" strokeWidth="2" fill="none">
          <rect x="0" y="0" width="1280" height="720" fill="#080e0a" />
          {/* Whiteboard */}
          <rect x="330" y="130" width="620" height="200" fill="#111a14" stroke="#455b4c" />
          {/* Rows of student desks */}
          {[0, 1, 2].map((col) => (
            <g key={col}>
              <rect x={220 + col * 300} y="410" width="160" height="75" fill="#101812" />
              <rect x={200 + col * 300} y="530" width="190" height="90" fill="#121c15" />
            </g>
          ))}
        </g>
      );
    case 'classroom_2':
      return (
        <g stroke="#2c3e32" strokeWidth="2" fill="none">
          <rect x="0" y="0" width="1280" height="720" fill="#080e0a" />
          {/* Computer lab desks + Teacher desk */}
          <rect x="260" y="310" width="380" height="150" fill="#0e1611" />
          <rect x="290" y="250" width="140" height="95" fill="#141f18" />
          <rect x="460" y="250" width="140" height="95" fill="#141f18" />
          <rect x="780" y="430" width="270" height="140" fill="#121b15" />
        </g>
      );
    case 'auditorium':
      return (
        <g stroke="#2b3d31" strokeWidth="2" fill="none">
          <rect x="0" y="0" width="1280" height="720" fill="#070c09" />
          {/* Large stage curtains & elevated platform */}
          <rect x="240" y="120" width="800" height="260" fill="#0c140f" />
          <line x1="140" y1="540" x2="1140" y2="540" />
          <rect x="310" y="340" width="660" height="120" fill="#101a13" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={240 + i * 165} y="555" width="120" height="75" fill="#0e1610" />
          ))}
        </g>
      );
    case 'hallway':
    default:
      return (
        <g stroke="#2b3d31" strokeWidth="2" fill="none">
          <rect x="0" y="0" width="1280" height="720" fill="#080d0a" />
          {/* Perspective corridor */}
          <polygon points="0,0 440,210 440,490 0,720" fill="#0c140f" />
          <polygon points="1280,0 840,210 840,490 1280,720" fill="#0c140f" />
          <rect x="440" y="210" width="400" height="280" fill="#060907" />
          {/* Side doors & louvered windows */}
          <rect x="200" y="215" width="190" height="295" fill="#101913" />
          <rect x="890" y="215" width="190" height="295" fill="#101913" />
          {/* Ceiling fluorescent fixture */}
          <rect x="550" y="65" width="180" height="16" fill="#2c4434" />
        </g>
      );
  }
}

export const PlaceholderCameraScene: React.FC<Props> = ({
  camera,
  activeAnomaly,
}) => {
  const imageSrc = activeAnomaly ? activeAnomaly.imagePath : camera.normalImagePath;
  const videoSrc = activeAnomaly?.videoPath;
  const [imgFailed, setImgFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setVideoFailed(false);
  }, [imageSrc, videoSrc]);

  if (videoSrc && !videoFailed) {
    return (
      <video
        key={videoSrc}
        src={videoSrc}
        className="cctv-scene-img"
        autoPlay
        loop
        muted
        playsInline
        controls={false}
        disablePictureInPicture
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onError={() => setVideoFailed(true)}
      />
    );
  }

  if (!imgFailed) {
    return (
      <img
        src={imageSrc}
        alt={camera.nameTh}
        className="cctv-scene-img"
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="cctv-scene-img"
      aria-label={camera.nameTh}
    >
      {renderRoomGeometry(camera)}
      <text
        x="50%"
        y="692"
        textAnchor="middle"
        fill="#395240"
        fontSize="15"
        fontFamily="JetBrains Mono, monospace"
      >
        [SIMULATED FEED // {camera.id} PLACEHOLDER — DROP REAL PHOTO AT {imageSrc}]
      </text>
      {activeAnomaly && renderAnomalyOverlaySvg(activeAnomaly)}
    </svg>
  );
};
