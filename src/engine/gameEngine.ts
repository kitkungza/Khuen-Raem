import { ANOMALIES, getAnomalyById } from '../data/anomalies';
import { CAMERAS } from '../data/cameras';
import { FIELD_JUMPSCARE_IMAGE } from '../data/mediaManifest';
import { getMissionById, MISSIONS } from '../data/missions';
import {
  ActiveAnomaly,
  AnomalyDef,
  CameraId,
  GameAction,
  GameState,
  HitboxRect,
} from '../types/game';

export const MS_PER_GAME_MINUTE = 2770; // 390 mins * 2.77s ≈ 18 minutes full shift
export const PREP_END_MINUTE = 30; // 00:00
export const SHIFT_END_MINUTE = 390; // 06:00
export const MAX_FALSE_REPORTS = 5;
export const MAX_IGNORED_ROUNDS = 5;
export const IGNORE_TICK_MS = 60000;
export const MIN_CAMERA_DWELL_FOR_IGNORE_MS = 2500;
export const COFFEE_INITIAL = 3;
export const COFFEE_HEAL = 30;
export const COFFEE_COOLDOWN_MS = 5000;
export const BASE_SPAWN_INTERVAL_MS = 22000;
export const POST_MISSION_GRACE_MS = 15000;
export const MAX_CONCURRENT_ANOMALIES = 2;
export const FALSE_REPORT_SANITY_PENALTY = 10;
export const GENERATOR_CHARGE_MS = 10000; // 10s hold to charge 0 -> 100%
export const GENERATOR_DRAIN_MS = 20000; // 20s to drain 100 -> 0%

export const DEFAULT_OBJECTIVE = 'เช็กความเรียบร้อยกล้องวงจรปิด';
export const PREP_OBJECTIVE = 'จำสภาพห้องปกติของกล้องทั้ง 6 ตัว (กะจริงเริ่ม 00:00 น.)';

export function createInitialState(): GameState {
  return {
    screen: 'title',
    shiftMinutes: 0,
    msRemainder: 0,
    currentCamera: 'CAM-01',
    cameraDwellMs: MIN_CAMERA_DWELL_FOR_IGNORE_MS,
    rulesOpen: false,

    sanity: 100,
    generatorPower: 100,
    coffeeRemaining: COFFEE_INITIAL,
    coffeeCooldownMs: 0,

    falseReportCount: 0,
    ignoredAnomalyCount: 0,
    ignoreWarningActive: false,

    activeAnomalies: [],
    spawnCooldownMs: 9000,
    resolvedAnomalyIds: [],

    brokenCameras: [],
    activeMissionId: null,
    completedMissionIds: [],
    missionStage: null,
    fieldNodeIndex: 0,
    triggeredFieldScareKeys: [],

    objectiveText: PREP_OBJECTIVE,
    feedbackText: null,
    feedbackTimerMs: 0,

    pendingJumpscare: null,
    activeGhostFlashTh: null,
  };
}

export function formatShiftTime(shiftMinutes: number): string {
  const clamped = Math.max(0, Math.min(SHIFT_END_MINUTE, Math.floor(shiftMinutes)));
  const totalMinutesFromMidnight = (23 * 60 + 30 + clamped) % (24 * 60);
  const hours = Math.floor(totalMinutesFromMidnight / 60);
  const mins = totalMinutesFromMidnight % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function isPointInHitbox(
  xPct: number,
  yPct: number,
  hitbox: HitboxRect
): boolean {
  return (
    xPct >= hitbox.x &&
    xPct <= hitbox.x + hitbox.w &&
    yPct >= hitbox.y &&
    yPct <= hitbox.y + hitbox.h
  );
}

function getAllowedMaxLevel(shiftMinutes: number): 1 | 2 | 3 {
  if (shiftMinutes < 120) return 1; // 00:00 - 01:30
  if (shiftMinutes < 240) return 2; // 01:30 - 03:30
  return 3; // 03:30 - 06:00
}

function getSpawnIntervalMs(shiftMinutes: number): number {
  if (shiftMinutes < 120) return BASE_SPAWN_INTERVAL_MS; // 22s
  if (shiftMinutes < 240) return 17500;
  if (shiftMinutes < 330) return 14500;
  return 11500; // Final hour escalation
}

function getMaxConcurrentAnomalies(shiftMinutes: number): number {
  if (shiftMinutes < 150) return 1; // 00:00 - 02:00: 1 anomaly at a time so early shift stays fair
  return MAX_CONCURRENT_ANOMALIES; // 02:00 - 06:00: up to 2 concurrent anomalies
}

function pickAnomalyToSpawn(
  state: GameState,
  shiftMinutes: number,
  rng: () => number
): AnomalyDef | null {
  if (state.activeAnomalies.length >= getMaxConcurrentAnomalies(shiftMinutes)) {
    return null;
  }

  const occupiedCams = new Set<CameraId>([
    state.currentCamera,
    ...state.brokenCameras,
    ...state.activeAnomalies.map((a) => a.cameraId),
  ]);

  const maxLevel = getAllowedMaxLevel(shiftMinutes);
  const candidates = ANOMALIES.filter((a) => {
    if (a.noRandomSpawn || occupiedCams.has(a.cameraId) || a.level > maxLevel) {
      return false;
    }
    if (state.resolvedAnomalyIds.includes(a.id)) {
      return false;
    }
    if (
      a.onReportBreakCameraMissionId &&
      (state.activeMissionId === a.onReportBreakCameraMissionId ||
        state.completedMissionIds.includes(a.onReportBreakCameraMissionId))
    ) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) {
    return null;
  }

  const index = Math.min(
    candidates.length - 1,
    Math.floor(Math.max(0, Math.min(0.9999, rng())) * candidates.length)
  );
  return candidates[index];
}

function activateMission(state: GameState, missionId: string): GameState {
  const mission = getMissionById(missionId);
  if (!mission) return state;

  const brokenCameras = Array.from(
    new Set([...state.brokenCameras, ...mission.affectedCameras])
  );

  const alertMsg =
    mission.type === 'breaker'
      ? `ไฟฟ้าขัดข้อง! ${mission.floorLabel} กล้องดับ`
      : `สัญญาณกล้องขาดหาย! (${mission.affectedCameras.join(', ')})`;

  // Clear all active anomalies while a repair mission is in progress so unseen
  // anomalies on other cameras cannot silently stack ignore penalties and end
  // the game as soon as the player returns from repairing.
  return {
    ...state,
    brokenCameras,
    activeAnomalies: [],
    ignoreWarningActive: false,
    activeMissionId: mission.id,
    missionStage: 'to_target',
    fieldNodeIndex: 0,
    objectiveText: mission.objectiveToTarget,
    feedbackText: alertMsg,
    feedbackTimerMs: 4200,
  };
}

function checkCameraIgnorePenalty(
  state: GameState,
  leavingCamera: CameraId
): GameState {
  if (
    state.shiftMinutes < PREP_END_MINUTE ||
    state.activeMissionId ||
    state.cameraDwellMs < MIN_CAMERA_DWELL_FOR_IGNORE_MS
  ) {
    return state;
  }
  const hasUnresolvedOnCam = state.activeAnomalies.some(
    (a) => a.cameraId === leavingCamera
  );
  if (!hasUnresolvedOnCam) {
    return state;
  }

  const nextIgnored = state.ignoredAnomalyCount + 1;
  if (nextIgnored >= MAX_IGNORED_ROUNDS) {
    return {
      ...state,
      ignoredAnomalyCount: nextIgnored,
      ignoreWarningActive: true,
      screen: 'ending_cctv_fail',
    };
  }

  // Reset the left camera's ignore timer so switching away does not immediately
  // double-penalize with a 60s timeout on the next tick.
  const resetAnomalies = state.activeAnomalies.map((a) =>
    a.cameraId === leavingCamera ? { ...a, ignoreElapsedMs: 0 } : a
  );

  return {
    ...state,
    activeAnomalies: resetAnomalies,
    ignoredAnomalyCount: nextIgnored,
    ignoreWarningActive: true,
    feedbackText: `สิ่งผิดปกติยังอยู่! (เพิกเฉย ${nextIgnored}/${MAX_IGNORED_ROUNDS})`,
    feedbackTimerMs: 3200,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'OPEN_CHAPTER_SELECT':
      return {
        ...createInitialState(),
        screen: 'chapter_select',
      };

    case 'START_NEW_SHIFT':
      return {
        ...createInitialState(),
        screen: 'intro_video',
      };

    case 'QUICK_REPLAY_SHIFT':
      return {
        ...createInitialState(),
        screen: 'cctv',
        rulesOpen: false,
      };

    case 'FINISH_INTRO_VIDEO':
      return {
        ...state,
        screen: 'transition_card',
      };

    case 'FINISH_TRANSITION_CARD':
      return {
        ...state,
        screen: 'cctv',
        rulesOpen: false,
      };

    case 'DISMISS_RULES_INTRO':
      return {
        ...state,
        screen: 'cctv',
        rulesOpen: false,
      };

    case 'TOGGLE_RULES_MODAL': {
      if (state.screen !== 'cctv') return state;
      const open = action.open !== undefined ? action.open : !state.rulesOpen;
      return {
        ...state,
        rulesOpen: open,
      };
    }

    case 'RESTART_TO_TITLE':
      return createInitialState();

    case 'TICK_CLOCK': {
      if (state.screen !== 'cctv' && state.screen !== 'field') {
        return state;
      }
      if (state.pendingJumpscare) {
        return state;
      }
      if (action.deltaMs <= 0) {
        return state;
      }

      const rng = action.rng ?? Math.random;
      const coffeeCooldownMs = Math.max(0, state.coffeeCooldownMs - action.deltaMs);
      let feedbackTimerMs = Math.max(0, state.feedbackTimerMs - action.deltaMs);
      let feedbackText = feedbackTimerMs === 0 ? null : state.feedbackText;

      const totalMs = state.msRemainder + action.deltaMs;
      const minutesGained = Math.floor(totalMs / MS_PER_GAME_MINUTE);
      const msRemainder = totalMs % MS_PER_GAME_MINUTE;
      const prevMinutes = state.shiftMinutes;
      const nextMinutes = Math.min(SHIFT_END_MINUTE, prevMinutes + minutesGained);

      if (nextMinutes >= SHIFT_END_MINUTE) {
        return {
          ...state,
          shiftMinutes: SHIFT_END_MINUTE,
          msRemainder: 0,
          coffeeCooldownMs,
          screen: 'ending_win',
          rulesOpen: false,
        };
      }

      let nextState: GameState = {
        ...state,
        shiftMinutes: nextMinutes,
        msRemainder,
        coffeeCooldownMs,
        feedbackText,
        feedbackTimerMs,
      };

      // Update objective cleanly when 00:00 arrives
      if (
        prevMinutes < PREP_END_MINUTE &&
        nextMinutes >= PREP_END_MINUTE &&
        !nextState.activeMissionId
      ) {
        nextState = {
          ...nextState,
          objectiveText: DEFAULT_OBJECTIVE,
          feedbackText: '00:00 น. เริ่มกะตรวจตรา — สิ่งผิดปกติเริ่มปรากฏแล้ว',
          feedbackTimerMs: 3600,
        };
      }

      // Check scheduled field missions
      if (!nextState.activeMissionId) {
        const dueMission = MISSIONS.find(
          (m) =>
            m.triggerMinute <= nextMinutes &&
            !nextState.completedMissionIds.includes(m.id)
        );
        if (dueMission) {
          nextState = activateMission(nextState, dueMission.id);
        }
      }

      // CAM-06 generator power drains only in guard room/monitor during active shift (pauses while out repairing in field)
      if (
        nextState.screen === 'cctv' &&
        nextMinutes >= PREP_END_MINUTE &&
        !nextState.rulesOpen &&
        !action.isChargingGenerator &&
        !nextState.activeMissionId
      ) {
        const drainAmt = (action.deltaMs / GENERATOR_DRAIN_MS) * 100;
        const nextPower = Math.max(0, nextState.generatorPower - drainAmt);
        nextState = { ...nextState, generatorPower: nextPower };
        if (nextPower <= 0) {
          nextState = activateMission(nextState, 'mission_power_outage');
        }
      }

      // Anomaly spawn & ignore tick run ONLY when actively watching the CCTV monitor,
      // with no rules overlay and no active field repair mission blocking the cameras.
      const isViewingMonitor = action.isViewingMonitor ?? true;
      if (nextState.screen === 'cctv' && isViewingMonitor && !nextState.rulesOpen) {
        nextState = {
          ...nextState,
          cameraDwellMs: nextState.cameraDwellMs + action.deltaMs,
        };
      }
      if (
        nextState.screen === 'cctv' &&
        isViewingMonitor &&
        !nextState.rulesOpen &&
        !nextState.activeMissionId &&
        nextMinutes >= PREP_END_MINUTE
      ) {
        // Advance ignore elapsed on active anomalies (at most +1 ignore round per full 60s window)
        let roundTimedOut = false;
        let updatedAnomalies: ActiveAnomaly[] = nextState.activeAnomalies.map(
          (anom) => {
            const elapsed = anom.ignoreElapsedMs + action.deltaMs;
            if (elapsed >= IGNORE_TICK_MS) {
              roundTimedOut = true;
            }
            return { ...anom, ignoreElapsedMs: elapsed };
          }
        );

        if (roundTimedOut) {
          updatedAnomalies = updatedAnomalies.map((anom) => ({
            ...anom,
            ignoreElapsedMs: 0,
          }));
        }

        nextState = {
          ...nextState,
          activeAnomalies: updatedAnomalies,
        };

        if (roundTimedOut) {
          const nextIgnored = nextState.ignoredAnomalyCount + 1;
          if (nextIgnored >= MAX_IGNORED_ROUNDS) {
            return {
              ...nextState,
              ignoredAnomalyCount: MAX_IGNORED_ROUNDS,
              ignoreWarningActive: true,
              screen: 'ending_cctv_fail',
            };
          }
          nextState = {
            ...nextState,
            ignoredAnomalyCount: nextIgnored,
            ignoreWarningActive: true,
            feedbackText: `สิ่งผิดปกติยังอยู่! (${nextIgnored}/${MAX_IGNORED_ROUNDS})`,
            feedbackTimerMs: 3200,
          };
        }

        // Handle anomaly spawn timer
        let spawnCooldown = nextState.spawnCooldownMs - action.deltaMs;
        if (spawnCooldown <= 0) {
          const candidate = pickAnomalyToSpawn(nextState, nextMinutes, rng);
          if (candidate) {
            nextState = {
              ...nextState,
              activeAnomalies: [
                ...nextState.activeAnomalies,
                {
                  anomalyId: candidate.id,
                  cameraId: candidate.cameraId,
                  level: candidate.level,
                  spawnedAtMinute: nextMinutes,
                  ignoreElapsedMs: 0,
                },
              ],
            };
          }
          spawnCooldown = getSpawnIntervalMs(nextMinutes);
        }
        nextState = { ...nextState, spawnCooldownMs: spawnCooldown };
      }

      return nextState;
    }

    case 'SWITCH_CAMERA': {
      if (state.screen !== 'cctv' || state.rulesOpen) return state;
      if (action.cameraId === state.currentCamera) return state;

      const afterPenalty = checkCameraIgnorePenalty(state, state.currentCamera);
      if (afterPenalty.screen === 'ending_cctv_fail') {
        return afterPenalty;
      }

      return {
        ...afterPenalty,
        currentCamera: action.cameraId,
        cameraDwellMs: 0,
      };
    }

    case 'STEP_CAMERA': {
      if (state.screen !== 'cctv' || state.rulesOpen) return state;
      const currentIdx = CAMERAS.findIndex((c) => c.id === state.currentCamera);
      const nextIdx = (currentIdx + action.direction + CAMERAS.length) % CAMERAS.length;
      const targetId = CAMERAS[nextIdx].id;
      const afterPenalty = checkCameraIgnorePenalty(state, state.currentCamera);
      if (afterPenalty.screen === 'ending_cctv_fail') {
        return afterPenalty;
      }
      return {
        ...afterPenalty,
        currentCamera: targetId,
        cameraDwellMs: 0,
      };
    }

    case 'REPORT_AT_POINT': {
      if (state.screen !== 'cctv' || state.rulesOpen || state.pendingJumpscare) {
        return state;
      }
      if (state.shiftMinutes < PREP_END_MINUTE) {
        return {
          ...state,
          feedbackText: 'ยังไม่เริ่มกะจริง (00:00 น.) — ยังไม่มีสิ่งผิดปกติให้รายงาน',
          feedbackTimerMs: 2600,
        };
      }
      if (state.brokenCameras.includes(state.currentCamera)) {
        return {
          ...state,
          feedbackText: 'กล้องขัดข้องไม่สามารถรายงานได้ — ต้องออกไปซ่อมก่อน',
          feedbackTimerMs: 2400,
        };
      }

      const activeOnCam = state.activeAnomalies.filter(
        (a) => a.cameraId === state.currentCamera
      );

      const matched = activeOnCam.find((active) => {
        const def = getAnomalyById(active.anomalyId);
        return def ? isPointInHitbox(action.xPct, action.yPct, def.hitbox) : false;
      });

      if (matched) {
        const def = getAnomalyById(matched.anomalyId);
        const reportScare = def?.onReportJumpscare;
        const scareDamage = reportScare?.sanityDamage ?? 0;
        const nextSanity = Math.max(0, state.sanity - scareDamage);
        const pendingJumpscare = reportScare
          ? {
              sanityDamage: scareDamage,
              captionTh: reportScare.captionTh,
              triggersSanityEnding: nextSanity <= 0,
              imagePath: reportScare.imagePath,
              sfx: reportScare.sfx,
              durationMs: reportScare.durationMs ?? 1350,
            }
          : state.pendingJumpscare;

        // Special case (cam01_stand): anomaly does NOT clear — camera breaks & needs repair
        if (def?.onReportBreakCameraMissionId) {
          const brokenBase: GameState = {
            ...state,
            sanity: nextSanity,
            brokenCameras: Array.from(
              new Set([...state.brokenCameras, state.currentCamera])
            ),
            falseReportCount: 0,
            ignoredAnomalyCount: 0,
            ignoreWarningActive: false,
            pendingJumpscare,
            feedbackText: `กล้อง ${state.currentCamera} เสีย! ต้องออกไปซ่อมกล้องที่จุดติดตั้ง`,
            feedbackTimerMs: 3600,
          };
          if (!state.activeMissionId) {
            return {
              ...activateMission(brokenBase, def.onReportBreakCameraMissionId),
              activeAnomalies: state.activeAnomalies,
              pendingJumpscare,
              feedbackText: `กล้อง ${state.currentCamera} เสีย! ต้องออกไปซ่อมกล้องที่จุดติดตั้ง`,
            };
          }
          return brokenBase;
        }

        const remaining = state.activeAnomalies
          .filter((a) => a.anomalyId !== matched.anomalyId)
          .map((a) => ({ ...a, ignoreElapsedMs: 0 }));

        return {
          ...state,
          sanity: nextSanity,
          activeAnomalies: remaining,
          resolvedAnomalyIds: [...state.resolvedAnomalyIds, matched.anomalyId],
          falseReportCount: 0,
          ignoredAnomalyCount: 0,
          ignoreWarningActive: false,
          feedbackText: `รายงานสำเร็จ: ${def?.titleTh ?? 'แก้ไขความผิดปกติแล้ว'}`,
          feedbackTimerMs: 3200,
          pendingJumpscare,
        };
      }

      // Wrong spot or false alarm -> increments falseReportCount AND reduces sanity by 10%
      const nextFalseCount = state.falseReportCount + 1;
      const nextSanity = Math.max(0, state.sanity - FALSE_REPORT_SANITY_PENALTY);
      if (nextFalseCount >= MAX_FALSE_REPORTS) {
        return {
          ...state,
          sanity: nextSanity,
          falseReportCount: nextFalseCount,
          screen: 'ending_cctv_fail',
        };
      }
      if (nextSanity <= 0) {
        return {
          ...state,
          sanity: 0,
          falseReportCount: nextFalseCount,
          pendingJumpscare: {
            sanityDamage: FALSE_REPORT_SANITY_PENALTY,
            captionTh: 'สติแตกจากความหวาดระแวง...',
            triggersSanityEnding: true,
          },
        };
      }

      return {
        ...state,
        sanity: nextSanity,
        falseReportCount: nextFalseCount,
        feedbackText: `ไม่พบสิ่งผิดปกติในจุดนี้ (-10% สติ • รายงานผิด ${nextFalseCount}/${MAX_FALSE_REPORTS})`,
        feedbackTimerMs: 2800,
      };
    }

    case 'CHARGE_GENERATOR': {
      if (state.screen !== 'cctv' || state.rulesOpen || state.brokenCameras.includes('CAM-06')) {
        return state;
      }
      const gain = (action.deltaMs / GENERATOR_CHARGE_MS) * 100;
      const nextPower = Math.min(100, state.generatorPower + gain);
      return {
        ...state,
        generatorPower: nextPower,
      };
    }

    case 'DRINK_COFFEE': {
      if (state.screen !== 'cctv' && state.screen !== 'field') return state;
      if (state.coffeeRemaining <= 0) {
        return {
          ...state,
          feedbackText: 'กาแฟหมดแล้ว (0/3 แก้ว)',
          feedbackTimerMs: 2200,
        };
      }
      if (state.coffeeCooldownMs > 0) {
        return {
          ...state,
          feedbackText: `รอกาแฟออกฤทธิ์อีก ${Math.ceil(state.coffeeCooldownMs / 1000)} วินาที`,
          feedbackTimerMs: 2000,
        };
      }
      if (state.sanity >= 100) {
        return {
          ...state,
          feedbackText: 'ค่าสติยังเต็มอยู่ (100%) — เก็บกาแฟไว้ดื่มตอนสติลด',
          feedbackTimerMs: 2400,
        };
      }

      const nextSanity = Math.min(100, state.sanity + COFFEE_HEAL);
      return {
        ...state,
        sanity: nextSanity,
        coffeeRemaining: state.coffeeRemaining - 1,
        coffeeCooldownMs: COFFEE_COOLDOWN_MS,
        feedbackText: `ดื่มกาแฟแล้ว (+${nextSanity - state.sanity}% ค่าสติ)`,
        feedbackTimerMs: 2400,
      };
    }

    case 'ENTER_FIELD_MISSION': {
      if (state.screen !== 'cctv' || !state.activeMissionId) return state;
      return {
        ...state,
        screen: 'field',
        rulesOpen: false,
        fieldNodeIndex: 0,
        missionStage: state.missionStage ?? 'to_target',
      };
    }

    case 'FIELD_MOVE_FORWARD': {
      if (state.screen !== 'field' || !state.activeMissionId || state.pendingJumpscare) {
        return state;
      }
      const mission = getMissionById(state.activeMissionId);
      if (!mission) return state;

      if (state.missionStage === 'to_target') {
        const lastIndex = mission.nodes.length - 1;
        if (state.fieldNodeIndex >= lastIndex) {
          return {
            ...state,
            missionStage: 'minigame',
          };
        }

        const nextIdx = state.fieldNodeIndex + 1;
        const nextNode = mission.nodes[nextIdx];
        let nextState: GameState = {
          ...state,
          fieldNodeIndex: nextIdx,
          activeGhostFlashTh: null,
        };

        if (nextNode.scare) {
          const scareKey = `${mission.id}:${nextNode.id}`;
          if (!state.triggeredFieldScareKeys.includes(scareKey)) {
            const updatedKeys = [...state.triggeredFieldScareKeys, scareKey];
            const rng = action.rng ?? Math.random;

            if (nextNode.scare.kind === 'heartbeat') {
              nextState = {
                ...nextState,
                triggeredFieldScareKeys: updatedKeys,
                feedbackText: nextNode.scare.captionTh,
                feedbackTimerMs: 3600,
              };
            } else if (rng() >= (nextNode.scare.chance ?? 1)) {
              // Scare skipped by low probability -> eerie audio-only tension beat
              nextState = {
                ...nextState,
                triggeredFieldScareKeys: updatedKeys,
                feedbackText: nextNode.scare.quietCaptionTh ?? nextNode.scare.captionTh,
                feedbackTimerMs: 3600,
              };
            } else {
              const nextSanity = Math.max(0, state.sanity - nextNode.scare.sanityDamage);
              if (nextNode.scare.kind === 'ghost_flash') {
                nextState = {
                  ...nextState,
                  triggeredFieldScareKeys: updatedKeys,
                  sanity: nextSanity,
                  activeGhostFlashTh: nextNode.scare.captionTh,
                  feedbackText: nextNode.scare.captionTh,
                  feedbackTimerMs: 3600,
                  pendingJumpscare:
                    nextSanity <= 0
                      ? {
                          sanityDamage: 0,
                          captionTh: 'ค่าสติหมดลงกลางความมืด...',
                          triggersSanityEnding: true,
                          imagePath: FIELD_JUMPSCARE_IMAGE,
                          sfx: 'scream',
                          durationMs: 1350,
                        }
                      : null,
                };
              } else if (nextNode.scare.kind === 'jumpscare') {
                nextState = {
                  ...nextState,
                  triggeredFieldScareKeys: updatedKeys,
                  sanity: nextSanity,
                  pendingJumpscare: {
                    sanityDamage: nextNode.scare.sanityDamage,
                    captionTh: nextNode.scare.captionTh,
                    triggersSanityEnding: nextSanity <= 0,
                    imagePath: nextNode.scare.imagePath ?? FIELD_JUMPSCARE_IMAGE,
                    sfx: 'longgirlscream',
                    durationMs: 1350,
                  },
                };
              }
            }
          }
        }

        return nextState;
      }

      return state;
    }

    case 'FIELD_TURN_BACK': {
      if (state.screen !== 'field' || !state.activeMissionId || state.pendingJumpscare) {
        return state;
      }
      const mission = getMissionById(state.activeMissionId);
      if (!mission) return state;

      if (state.missionStage === 'minigame') {
        return {
          ...state,
          missionStage: 'to_target',
        };
      }

      if (state.fieldNodeIndex > 0) {
        return {
          ...state,
          fieldNodeIndex: state.fieldNodeIndex - 1,
          activeGhostFlashTh: null,
        };
      }

      // At node 0: returning to the guard booth
      if (state.missionStage === 'returning') {
        return {
          ...state,
          screen: 'cctv',
          activeMissionId: null,
          missionStage: null,
          completedMissionIds: [...state.completedMissionIds, mission.id],
          fieldNodeIndex: 0,
          activeAnomalies: [],
          ignoreWarningActive: false,
          spawnCooldownMs: POST_MISSION_GRACE_MS,
          objectiveText: DEFAULT_OBJECTIVE,
          feedbackText: 'กลับมาถึงป้อมยามแล้ว — ตรวจกล้องต่อได้ทันที',
          feedbackTimerMs: 3200,
        };
      }

      // Backing out before finishing repair
      return {
        ...state,
        screen: 'cctv',
        feedbackText: 'กลับป้อมยามชั่วคราว — ภารกิจซ่อมยังไม่เสร็จสิ้น',
        feedbackTimerMs: 3000,
      };
    }

    case 'COMPLETE_REPAIR_MINIGAME': {
      if (state.screen !== 'field' || !state.activeMissionId) return state;
      const mission = getMissionById(state.activeMissionId);
      if (!mission) return state;

      // Power outage requires repairing BOTH breaker box AND camera box before cameras recover
      if (mission.id === 'mission_power_outage') {
        return {
          ...state,
          activeAnomalies: [],
          ignoreWarningActive: false,
          missionStage: 'returning',
          objectiveText: mission.objectiveReturn,
          feedbackText: 'ซ่อมตู้ไฟแล้ว! ต่อไปต้องออกไปซ่อมกล่องกล้องด้วย',
          feedbackTimerMs: 3600,
        };
      }

      const restoredSet = new Set(mission.affectedCameras);
      const remainingBroken = state.brokenCameras.filter((id) => !restoredSet.has(id));
      const restorePower = mission.id === 'mission_power_cam_repair';

      return {
        ...state,
        brokenCameras: remainingBroken,
        generatorPower: restorePower ? 100 : state.generatorPower,
        activeAnomalies: [],
        ignoreWarningActive: false,
        missionStage: 'returning',
        objectiveText: mission.objectiveReturn,
        feedbackText: 'ซ่อมสำเร็จ! รีบเดินกลับไปที่ป้อมยาม',
        feedbackTimerMs: 3600,
      };
    }

    case 'FINISH_FIELD_RETURN': {
      if (state.screen !== 'field' || !state.activeMissionId) return state;
      const mission = getMissionById(state.activeMissionId);
      if (mission?.id === 'mission_power_outage') {
        return {
          ...activateMission(
            { ...state, screen: 'cctv', activeMissionId: null, missionStage: null },
            'mission_power_cam_repair'
          ),
          feedbackText: 'ซ่อมตู้ไฟแล้ว! ออกไปซ่อมกล่องสัญญาณกล้องต่อ (2/2)',
        };
      }
      const completedMissionIds = mission
        ? Array.from(new Set([...state.completedMissionIds, mission.id]))
        : state.completedMissionIds;
      return {
        ...state,
        screen: 'cctv',
        activeMissionId: null,
        missionStage: null,
        completedMissionIds,
        fieldNodeIndex: 0,
        activeAnomalies: [],
        spawnCooldownMs: POST_MISSION_GRACE_MS,
        ignoreWarningActive: false,
        objectiveText:
          state.shiftMinutes < PREP_END_MINUTE ? PREP_OBJECTIVE : DEFAULT_OBJECTIVE,
        feedbackText: null,
        feedbackTimerMs: 0,
      };
    }

    case 'DISMISS_GHOST_FLASH':
      return {
        ...state,
        activeGhostFlashTh: null,
      };

    case 'FINISH_JUMPSCARE': {
      if (!state.pendingJumpscare) return state;
      const shouldEndSanity =
        state.pendingJumpscare.triggersSanityEnding || state.sanity <= 0;

      return {
        ...state,
        pendingJumpscare: null,
        activeGhostFlashTh: null,
        screen: shouldEndSanity ? 'ending_sanity' : state.screen,
      };
    }

    // ==================== DEV MODE ACTIONS (?dev=1) ====================
    case 'DEV_SET_MINUTE': {
      const clamped = Math.max(0, Math.min(SHIFT_END_MINUTE - 1, action.shiftMinutes));
      return {
        ...state,
        screen: state.screen === 'title' ? 'cctv' : state.screen,
        rulesOpen: false,
        shiftMinutes: clamped,
        msRemainder: 0,
        objectiveText:
          clamped < PREP_END_MINUTE
            ? PREP_OBJECTIVE
            : state.activeMissionId
            ? state.objectiveText
            : DEFAULT_OBJECTIVE,
      };
    }

    case 'DEV_FORCE_ANOMALY': {
      let target = action.anomalyId ? getAnomalyById(action.anomalyId) : undefined;
      if (!target) {
        const camPool = ANOMALIES.filter((a) => a.cameraId === action.cameraId);
        if (camPool.length > 0) {
          const currentActive = state.activeAnomalies.find(
            (act) => act.cameraId === action.cameraId
          );
          const currentIndex = currentActive
            ? camPool.findIndex((a) => a.id === currentActive.anomalyId)
            : -1;
          target = camPool[(currentIndex + 1) % camPool.length];
        }
      }

      if (!target) return state;
      const filtered = state.activeAnomalies.filter(
        (a) => a.cameraId !== target.cameraId
      );
      return {
        ...state,
        shiftMinutes: Math.max(state.shiftMinutes, PREP_END_MINUTE),
        cameraDwellMs:
          target.cameraId === state.currentCamera
            ? Math.max(state.cameraDwellMs, MIN_CAMERA_DWELL_FOR_IGNORE_MS)
            : state.cameraDwellMs,
        brokenCameras: state.brokenCameras.filter((id) => id !== target.cameraId),
        activeAnomalies: [
          ...filtered,
          {
            anomalyId: target.id,
            cameraId: target.cameraId,
            level: target.level,
            spawnedAtMinute: Math.max(state.shiftMinutes, PREP_END_MINUTE),
            ignoreElapsedMs: 0,
          },
        ],
        feedbackText: `[DEV] บังคับเกิด Anomaly ที่ ${target.cameraId}`,
        feedbackTimerMs: 2500,
      };
    }

    case 'DEV_TRIGGER_MISSION':
      return activateMission(
        {
          ...state,
          screen: 'cctv',
          rulesOpen: false,
          shiftMinutes: Math.max(state.shiftMinutes, PREP_END_MINUTE),
        },
        action.missionId
      );

    case 'DEV_SET_SANITY': {
      const nextSanity = Math.max(0, Math.min(100, action.sanity));
      if (nextSanity <= 0) {
        return {
          ...state,
          sanity: 0,
          pendingJumpscare: {
            sanityDamage: 0,
            captionTh: '[DEV] ทดสอบค่าสติหมด',
            triggersSanityEnding: true,
            imagePath: FIELD_JUMPSCARE_IMAGE,
            sfx: 'scream',
            durationMs: 1350,
          },
        };
      }
      return {
        ...state,
        sanity: nextSanity,
      };
    }

    case 'DEV_JUMP_SCREEN':
      return {
        ...state,
        screen: action.screen,
        rulesOpen: action.screen === 'rules_intro',
        pendingJumpscare: null,
      };

    default:
      return state;
  }
}
