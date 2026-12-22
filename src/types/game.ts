export type ScreenMode =
  | 'title'
  | 'chapter_select'
  | 'intro_video'
  | 'transition_card'
  | 'rules_intro'
  | 'cctv'
  | 'field'
  | 'ending_win'
  | 'ending_sanity'
  | 'ending_cctv_fail';

export type CameraId =
  | 'CAM-01'
  | 'CAM-02'
  | 'CAM-03'
  | 'CAM-04'
  | 'CAM-05'
  | 'CAM-06';

export type CameraPreset =
  | 'ground_lobby'
  | 'hallway'
  | 'classroom_1'
  | 'classroom_2'
  | 'auditorium';

export interface HitboxRect {
  x: number; // 0..100 percentage from left
  y: number; // 0..100 percentage from top
  w: number; // 0..100 width percentage
  h: number; // 0..100 height percentage
}

export interface CameraDef {
  id: CameraId;
  floor: number;
  nameTh: string;
  normalImagePath: string;
  preset: CameraPreset;
}

export type AnomalyPlaceholderKind =
  | 'extra_chair_turned'
  | 'whiteboard_text'
  | 'door_ajar'
  | 'red_monitors'
  | 'wet_footprints'
  | 'dark_stain_door'
  | 'shadow_figure'
  | 'handprints_window'
  | 'sacred_thread'
  | 'tall_silhouette'
  | 'crouching_desk'
  | 'pale_hand'
  | 'glowing_eyes'
  | 'figure_near_lens';

export interface AnomalyReportJumpscare {
  imagePath: string;
  sfx?: string;
  captionTh: string;
  sanityDamage?: number;
  durationMs?: number;
}

export interface AnomalyReportFlash {
  imagePath: string;
  sfx?: string;
  flashDurationMs?: number;
}

export interface AnomalyDef {
  id: string;
  cameraId: CameraId;
  level: 1 | 2 | 3;
  titleTh: string;
  imagePath: string;
  videoPath?: string;
  onViewSfx?: string;
  noRandomSpawn?: boolean;
  onReportJumpscare?: AnomalyReportJumpscare;
  onReportBreakCameraMissionId?: string;
  onReportFlash?: AnomalyReportFlash;
  hitbox: HitboxRect;
  placeholderKind: AnomalyPlaceholderKind;
}

export interface ActiveAnomaly {
  anomalyId: string;
  cameraId: CameraId;
  level: 1 | 2 | 3;
  spawnedAtMinute: number;
  ignoreElapsedMs: number;
}

export type FieldNodeScareKind = 'heartbeat' | 'ghost_flash' | 'jumpscare';

export type FieldScenePreset =
  | 'booth_exit'
  | 'stairs'
  | 'corridor_dark'
  | 'breaker_wall'
  | 'camera_mount'
  | 'auditorium_door'
  | 'auditorium_inside';

export interface FieldNodeDef {
  id: string;
  labelTh: string;
  imagePath: string;
  preset: FieldScenePreset;
  scare?: {
    kind: FieldNodeScareKind;
    sanityDamage: number;
    captionTh: string;
    imagePath?: string;
    chance?: number;
    quietCaptionTh?: string;
  };
  peekScare?: {
    imagePath: string;
    triggerZone: {
      xMin: number;
      xMax: number;
      yMin: number;
      yMax: number;
    };
    durationMs?: number;
    captionTh: string;
    chance?: number;
  };
}

export type FieldMissionType = 'breaker' | 'camera';

export interface FieldMissionDef {
  id: string;
  type: FieldMissionType;
  triggerMinute: number;
  floorLabel: string;
  affectedCameras: CameraId[];
  objectiveToTarget: string;
  objectiveReturn: string;
  nodes: FieldNodeDef[];
}

export interface AudioSettings {
  master: number;
  sfx: number;
  ambient: number;
}

export interface PendingJumpscare {
  sanityDamage: number;
  captionTh: string;
  triggersSanityEnding: boolean;
  imagePath?: string;
  sfx?: string;
  durationMs?: number;
}

export interface GameState {
  screen: ScreenMode;
  shiftMinutes: number; // 0 = 23:30, 30 = 00:00, 390 = 06:00
  msRemainder: number;
  currentCamera: CameraId;
  cameraDwellMs: number;
  rulesOpen: boolean;

  sanity: number;
  generatorPower: number; // 0..100 (CAM-06 generator energy)
  coffeeRemaining: number;
  coffeeCooldownMs: number;

  falseReportCount: number;
  ignoredAnomalyCount: number;
  ignoreWarningActive: boolean;

  activeAnomalies: ActiveAnomaly[];
  spawnCooldownMs: number;
  resolvedAnomalyIds: string[];

  brokenCameras: CameraId[];
  activeMissionId: string | null;
  completedMissionIds: string[];
  missionStage: 'to_target' | 'minigame' | 'returning' | null;
  fieldNodeIndex: number;
  triggeredFieldScareKeys: string[];

  objectiveText: string;
  feedbackText: string | null;
  feedbackTimerMs: number;

  pendingJumpscare: PendingJumpscare | null;
  activeGhostFlashTh: string | null;
}

export type GameAction =
  | { type: 'OPEN_CHAPTER_SELECT' }
  | { type: 'START_NEW_SHIFT' }
  | { type: 'QUICK_REPLAY_SHIFT' }
  | { type: 'FINISH_INTRO_VIDEO' }
  | { type: 'FINISH_TRANSITION_CARD' }
  | { type: 'DISMISS_RULES_INTRO' }
  | { type: 'TOGGLE_RULES_MODAL'; open?: boolean }
  | { type: 'RESTART_TO_TITLE' }
  | {
      type: 'TICK_CLOCK';
      deltaMs: number;
      rng?: () => number;
      isViewingMonitor?: boolean;
      isChargingGenerator?: boolean;
    }
  | { type: 'CHARGE_GENERATOR'; deltaMs: number }
  | { type: 'SWITCH_CAMERA'; cameraId: CameraId }
  | { type: 'STEP_CAMERA'; direction: -1 | 1 }
  | { type: 'REPORT_AT_POINT'; xPct: number; yPct: number }
  | { type: 'DRINK_COFFEE' }
  | { type: 'ENTER_FIELD_MISSION' }
  | { type: 'FIELD_MOVE_FORWARD'; rng?: () => number }
  | { type: 'FIELD_TURN_BACK' }
  | { type: 'COMPLETE_REPAIR_MINIGAME' }
  | { type: 'FINISH_FIELD_RETURN' }
  | { type: 'DISMISS_GHOST_FLASH' }
  | { type: 'FINISH_JUMPSCARE' }
  | { type: 'DEV_SET_MINUTE'; shiftMinutes: number }
  | { type: 'DEV_FORCE_ANOMALY'; cameraId: CameraId; anomalyId?: string }
  | { type: 'DEV_TRIGGER_MISSION'; missionId: string }
  | { type: 'DEV_SET_SANITY'; sanity: number }
  | { type: 'DEV_JUMP_SCREEN'; screen: ScreenMode };
