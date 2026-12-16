import { describe, expect, it } from 'vitest';
import { getAnomalyById } from '../data/anomalies';
import { GameState } from '../types/game';
import {
  COFFEE_COOLDOWN_MS,
  COFFEE_HEAL,
  createInitialState,
  formatShiftTime,
  gameReducer,
  IGNORE_TICK_MS,
  MAX_FALSE_REPORTS,
  MAX_IGNORED_ROUNDS,
  MS_PER_GAME_MINUTE,
  PREP_END_MINUTE,
  SHIFT_END_MINUTE,
} from './gameEngine';

describe('khuen-raem gameEngine', () => {
  it('formats shift minutes from 23:30 through 06:00', () => {
    expect(formatShiftTime(0)).toBe('23:30');
    expect(formatShiftTime(30)).toBe('00:00');
    expect(formatShiftTime(120)).toBe('01:30');
    expect(formatShiftTime(210)).toBe('03:00');
    expect(formatShiftTime(300)).toBe('04:30');
    expect(formatShiftTime(390)).toBe('06:00');
  });

  it('transitions through intro flow and reaches ending_win at 06:00', () => {
    let state = createInitialState();
    state = gameReducer(state, { type: 'START_NEW_SHIFT' });
    expect(state.screen).toBe('intro_video');

    state = gameReducer(state, { type: 'FINISH_INTRO_VIDEO' });
    expect(state.screen).toBe('transition_card');

    state = gameReducer(state, { type: 'FINISH_TRANSITION_CARD' });
    expect(state.screen).toBe('rules_intro');
    expect(state.rulesOpen).toBe(true);

    state = gameReducer(state, { type: 'DISMISS_RULES_INTRO' });
    expect(state.screen).toBe('cctv');
    expect(state.shiftMinutes).toBe(0);

    // Reach 06:00 (390 minutes)
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: SHIFT_END_MINUTE * MS_PER_GAME_MINUTE,
    });
    expect(state.screen).toBe('ending_win');
  });

  it('keeps prep window (23:30-00:00) safe from anomalies and false reports', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
    };

    // Advance 25 minutes (still 23:55 < 00:00)
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: 25 * MS_PER_GAME_MINUTE,
      rng: () => 0.1,
    });
    expect(state.shiftMinutes).toBe(25);
    expect(state.activeAnomalies).toHaveLength(0);

    // Clicking anywhere during prep should NOT count as false report
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 50, yPct: 50 });
    expect(state.falseReportCount).toBe(0);
    expect(state.sanity).toBe(100);
  });

  it('resolves anomaly when reported inside hitbox and fails on 5 false reports without touching sanity', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 10,
      currentCamera: 'CAM-01',
    };

    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_anom01',
    });
    expect(state.activeAnomalies).toHaveLength(1);

    // Accumulate 2 false reports before finding the real anomaly
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 5, yPct: 5 });
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 5, yPct: 5 });
    expect(state.falseReportCount).toBe(2);
    expect(state.sanity).toBe(100);

    const anom = getAnomalyById('cam01_anom01')!;
    const hitX = anom.hitbox.x + anom.hitbox.w / 2;
    const hitY = anom.hitbox.y + anom.hitbox.h / 2;

    // Reporting the real anomaly resolves it and resets falseReportCount to 0/5
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: hitX, yPct: hitY });
    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.falseReportCount).toBe(0);
    expect(state.sanity).toBe(100);

    // Miss 5 times on empty camera
    for (let i = 1; i <= MAX_FALSE_REPORTS; i += 1) {
      state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 5, yPct: 5 });
      expect(state.falseReportCount).toBe(i);
      expect(state.sanity).toBe(100); // CCTV errors must NOT reduce sanity
    }
    expect(state.screen).toBe('ending_cctv_fail');
  });

  it('triggers ignore warning on switching away from anomaly or timing out, failing at 5 ignores', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 5,
      currentCamera: 'CAM-01',
    };

    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_anom01',
    });

    // Switch away without reporting -> +1 ignore & warning active
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-02' });
    expect(state.ignoredAnomalyCount).toBe(1);
    expect(state.ignoreWarningActive).toBe(true);
    expect(state.sanity).toBe(100);

    // Leave anomaly unresolved for 25s in CCTV mode -> +1 ignore
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: IGNORE_TICK_MS });
    expect(state.ignoredAnomalyCount).toBe(2);
    expect(state.sanity).toBe(100);

    // Ignore timer must PAUSE while in Field Mode
    state = gameReducer(state, { type: 'DEV_TRIGGER_MISSION', missionId: 'mission_f3_camera' });
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    expect(state.screen).toBe('field');
    const beforeFieldTickIgnores = state.ignoredAnomalyCount;
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: IGNORE_TICK_MS * 2 });
    expect(state.ignoredAnomalyCount).toBe(beforeFieldTickIgnores);

    // Back in CCTV mode with an active anomaly on CAM-01, ignore up to 5 -> ending_cctv_fail
    state = {
      ...state,
      screen: 'cctv',
      currentCamera: 'CAM-01',
      ignoredAnomalyCount: MAX_IGNORED_ROUNDS - 1,
    };
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_anom01',
    });
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-02' });
    expect(state.ignoredAnomalyCount).toBe(MAX_IGNORED_ROUNDS);
    expect(state.screen).toBe('ending_cctv_fail');
    expect(state.sanity).toBe(100);
  });

  it('handles coffee healing, cooldown, cap, and sanity-zero jumpscare ending', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      sanity: 55,
    };

    // Drink coffee -> +30 = 85
    state = gameReducer(state, { type: 'DRINK_COFFEE' });
    expect(state.sanity).toBe(55 + COFFEE_HEAL);
    expect(state.coffeeRemaining).toBe(2);
    expect(state.coffeeCooldownMs).toBe(COFFEE_COOLDOWN_MS);

    // Blocked during cooldown
    state = gameReducer(state, { type: 'DRINK_COFFEE' });
    expect(state.coffeeRemaining).toBe(2);

    // Cooldown clears and caps at 100
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: COFFEE_COOLDOWN_MS });
    state = gameReducer(state, { type: 'DRINK_COFFEE' });
    expect(state.sanity).toBe(100);
    expect(state.coffeeRemaining).toBe(1);

    // Blocked when sanity already 100
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: COFFEE_COOLDOWN_MS });
    state = gameReducer(state, { type: 'DRINK_COFFEE' });
    expect(state.coffeeRemaining).toBe(1);

    // Sanity reaching 0 in field mission triggers jumpscare -> ending_sanity
    state = gameReducer(state, {
      type: 'DEV_TRIGGER_MISSION',
      missionId: 'mission_f3_camera',
    });
    state = { ...state, sanity: 30 };
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' }); // node 1 (heartbeat)
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' }); // node 2 (jumpscare -35 -> 0)
    expect(state.sanity).toBe(0);
    expect(state.pendingJumpscare?.triggersSanityEnding).toBe(true);

    state = gameReducer(state, { type: 'FINISH_JUMPSCARE' });
    expect(state.screen).toBe('ending_sanity');
  });

  it('runs complete Floor 2 breaker mission lifecycle and restores cameras upon return', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 119,
    };

    // Cross 01:30 (minute 120) -> Floor 2 cameras go offline
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: MS_PER_GAME_MINUTE });
    expect(state.shiftMinutes).toBe(120);
    expect(state.activeMissionId).toBe('mission_f2_breaker');
    expect(state.brokenCameras).toEqual(['CAM-02', 'CAM-03', 'CAM-04']);
    expect(state.objectiveText).toBe('ไปซ่อมตู้ไฟ ชั้น 2 ตึก 6');

    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    expect(state.screen).toBe('field');
    expect(state.fieldNodeIndex).toBe(0);

    // Walk forward to breaker (nodes 0 -> 1 -> 2 -> 3, then open minigame)
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'DISMISS_GHOST_FLASH' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    expect(state.fieldNodeIndex).toBe(3);

    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    expect(state.missionStage).toBe('minigame');

    // Complete repair -> cameras restored and objective changes to return
    state = gameReducer(state, { type: 'COMPLETE_REPAIR_MINIGAME' });
    expect(state.brokenCameras).toEqual([]);
    expect(state.missionStage).toBe('returning');
    expect(state.objectiveText).toBe('กลับไปที่ป้อมยาม');

    // Turn back to node 0 and return to booth
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' }); // 2
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' }); // 1
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' }); // 0
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' }); // exit to cctv
    expect(state.screen).toBe('cctv');
    expect(state.activeMissionId).toBeNull();
    expect(state.completedMissionIds).toContain('mission_f2_breaker');
  });

  it('cycles and resolves real CAM-02 and CAM-03 anomalies inside their hitboxes', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 20,
      currentCamera: 'CAM-02',
    };

    // Cycle CAM-02 anomalies via DEV_FORCE_ANOMALY (first is cam02_door, later reaches cam02_run)
    state = gameReducer(state, { type: 'DEV_FORCE_ANOMALY', cameraId: 'CAM-02' });
    expect(state.activeAnomalies[0].anomalyId).toBe('cam02_door');

    const door = getAnomalyById('cam02_door')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: door.hitbox.x + door.hitbox.w / 2,
      yPct: door.hitbox.y + door.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);

    // Explicit video anomaly on CAM-02 (cam02_run)
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-02',
      anomalyId: 'cam02_run',
    });
    const runAnom = getAnomalyById('cam02_run')!;
    expect(runAnom.videoPath).toBe('/assets/cameras/cam02_run.mp4');
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: runAnom.hitbox.x + runAnom.hitbox.w / 2,
      yPct: runAnom.hitbox.y + runAnom.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);

    // Switch to CAM-03 and resolve real classroom projector & cat anomalies
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-03' });
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-03',
      anomalyId: 'cam03_projecter',
    });
    const proj = getAnomalyById('cam03_projecter')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: proj.hitbox.x + proj.hitbox.w / 2,
      yPct: proj.hitbox.y + proj.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);

    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-03',
      anomalyId: 'cam03_jumpccat',
    });
    const cat = getAnomalyById('cam03_jumpccat')!;
    expect(cat.onViewSfx).toBe('cat');
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: cat.hitbox.x + cat.hitbox.w / 2,
      yPct: cat.hitbox.y + cat.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);
  });

  it('resolves CAM-04 real anomalies and verifies onViewSfx sound mappings', () => {
    expect(getAnomalyById('cam02_jump01')?.onViewSfx).toBe('jumpscare');
    expect(getAnomalyById('cam03_jump01')?.onViewSfx).toBe('jumpscare');
    expect(getAnomalyById('cam03_blood')?.onViewSfx).toBe('wangweng');
    expect(getAnomalyById('cam04_text')?.onViewSfx).toBe('wangweng');
    expect(getAnomalyById('cam04_scp')?.onViewSfx).toBe('jump01');
    expect(getAnomalyById('cam04_seeka')?.onViewSfx).toBe('kontoodluk');

    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 30,
      currentCamera: 'CAM-04',
    };

    for (const id of ['cam04_com', 'cam04_text', 'cam04_seeka']) {
      state = gameReducer(state, {
        type: 'DEV_FORCE_ANOMALY',
        cameraId: 'CAM-04',
        anomalyId: id,
      });
      const def = getAnomalyById(id)!;
      state = gameReducer(state, {
        type: 'REPORT_AT_POINT',
        xPct: def.hitbox.x + def.hitbox.w / 2,
        yPct: def.hitbox.y + def.hitbox.h / 2,
      });
      expect(state.activeAnomalies).toHaveLength(0);
    }
  });
});
