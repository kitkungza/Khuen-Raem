import { describe, expect, it } from 'vitest';
import { ANOMALIES, getAnomalyById } from '../data/anomalies';
import { CAMERAS } from '../data/cameras';
import { CHAPTERS } from '../data/chapters';
import { MISSIONS } from '../data/missions';
import { GameState } from '../types/game';
import {
  COFFEE_COOLDOWN_MS,
  COFFEE_HEAL,
  createInitialState,
  FALSE_REPORT_SANITY_PENALTY,
  formatShiftTime,
  gameReducer,
  GENERATOR_CHARGE_MS,
  GENERATOR_DRAIN_MS,
  IGNORE_TICK_MS,
  MAX_FALSE_REPORTS,
  MAX_IGNORED_ROUNDS,
  MIN_CAMERA_DWELL_FOR_IGNORE_MS,
  MS_PER_GAME_MINUTE,
  POST_MISSION_GRACE_MS,
  PREP_END_MINUTE,
  SHIFT_END_MINUTE,
} from './gameEngine';

describe('khuen-raem gameEngine', () => {
  it('formats shift minutes from 23:30 through 06:00 and exposes 6 cameras (CAM-01..CAM-06)', () => {
    expect(CAMERAS.map((c) => c.id)).toEqual([
      'CAM-01',
      'CAM-02',
      'CAM-03',
      'CAM-04',
      'CAM-05',
      'CAM-06',
    ]);
    expect(formatShiftTime(0)).toBe('23:30');
    expect(formatShiftTime(30)).toBe('00:00');
    expect(formatShiftTime(120)).toBe('01:30');
    expect(formatShiftTime(210)).toBe('03:00');
    expect(formatShiftTime(300)).toBe('04:30');
    expect(formatShiftTime(390)).toBe('06:00');
  });

  it('opens chapter_select with only Chapter 1 unlocked and Chapters 2-4 locked', () => {
    expect(CHAPTERS).toHaveLength(4);
    expect(CHAPTERS[0].unlocked).toBe(true);
    expect(CHAPTERS[0].buildingNameTh).toContain('อาคาร 6');
    expect(CHAPTERS.slice(1).every((c) => !c.unlocked)).toBe(true);

    let state = createInitialState();
    state = gameReducer(state, { type: 'OPEN_CHAPTER_SELECT' });
    expect(state.screen).toBe('chapter_select');

    state = gameReducer(state, { type: 'START_NEW_SHIFT' });
    expect(state.screen).toBe('intro_video');
  });

  it('transitions through intro flow and reaches ending_win at 06:00', () => {
    let state = createInitialState();
    state = gameReducer(state, { type: 'START_NEW_SHIFT' });
    expect(state.screen).toBe('intro_video');

    state = gameReducer(state, { type: 'FINISH_INTRO_VIDEO' });
    expect(state.screen).toBe('transition_card');

    state = gameReducer(state, { type: 'FINISH_TRANSITION_CARD' });
    expect(state.screen).toBe('cctv');
    expect(state.rulesOpen).toBe(false);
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
      anomalyId: 'cam01_door',
    });
    expect(state.activeAnomalies).toHaveLength(1);

    // Accumulate 2 false reports and 2 ignored rounds before finding the real anomaly (-10% sanity each)
    state = { ...state, ignoredAnomalyCount: 2, ignoreWarningActive: true };
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 5, yPct: 5 });
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 5, yPct: 5 });
    expect(state.falseReportCount).toBe(2);
    expect(state.ignoredAnomalyCount).toBe(2);
    expect(state.sanity).toBe(100 - 2 * FALSE_REPORT_SANITY_PENALTY);

    const anom = getAnomalyById('cam01_door')!;
    const hitX = anom.hitbox.x + anom.hitbox.w / 2;
    const hitY = anom.hitbox.y + anom.hitbox.h / 2;

    // Reporting the real anomaly resolves it and resets BOTH falseReportCount and ignoredAnomalyCount to 0/5
    state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: hitX, yPct: hitY });
    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.falseReportCount).toBe(0);
    expect(state.ignoredAnomalyCount).toBe(0);
    expect(state.ignoreWarningActive).toBe(false);
    expect(state.sanity).toBe(80);

    // Miss 5 times on empty camera (-10% sanity each -> fails at 5/5)
    for (let i = 1; i <= MAX_FALSE_REPORTS; i += 1) {
      state = gameReducer(state, { type: 'REPORT_AT_POINT', xPct: 5, yPct: 5 });
      expect(state.falseReportCount).toBe(i);
      expect(state.sanity).toBe(80 - i * FALSE_REPORT_SANITY_PENALTY);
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
      anomalyId: 'cam01_door',
    });

    // Switch away without reporting -> +1 ignore & warning active
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-02' });
    expect(state.ignoredAnomalyCount).toBe(1);
    expect(state.ignoreWarningActive).toBe(true);
    expect(state.sanity).toBe(100);

    // Leave anomaly unresolved for 60s in CCTV mode (keeping generator charged) -> +1 ignore
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: IGNORE_TICK_MS,
      isChargingGenerator: true,
    });
    expect(state.ignoredAnomalyCount).toBe(2);
    expect(state.sanity).toBe(100);

    // Ignore timer must PAUSE while in Field Mode
    state = gameReducer(state, { type: 'DEV_TRIGGER_MISSION', missionId: 'mission_f3_camera' });
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    expect(state.screen).toBe('field');
    const beforeFieldTickIgnores = state.ignoredAnomalyCount;
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: IGNORE_TICK_MS * 2 });
    expect(state.ignoredAnomalyCount).toBe(beforeFieldTickIgnores);

    // Back in CCTV mode (after mission cleared) with an active anomaly on CAM-01, ignore up to 5 -> ending_cctv_fail
    state = {
      ...state,
      screen: 'cctv',
      activeMissionId: null,
      missionStage: null,
      currentCamera: 'CAM-01',
      ignoredAnomalyCount: MAX_IGNORED_ROUNDS - 1,
    };
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_door',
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
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD', rng: () => 0.05 }); // node 2 (rare jumpscare hits -> -35 -> 0)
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
    expect(state.brokenCameras).toEqual(['CAM-01', 'CAM-02', 'CAM-03']);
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

    // All stair nodes across missions must share the unified stairs_f2_f3.jpg scene
    const stairNodes = MISSIONS.flatMap((m) =>
      m.nodes.filter((n) => n.preset === 'stairs')
    );
    expect(stairNodes.length).toBeGreaterThanOrEqual(4);
    expect(
      stairNodes.every((n) => n.imagePath === '/assets/field/stairs_f2_f3.jpg')
    ).toBe(true);
  });

  it('cycles and resolves real CAM-01 and CAM-02 anomalies inside their hitboxes', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 20,
      currentCamera: 'CAM-01',
    };

    // Cycle CAM-01 anomalies via DEV_FORCE_ANOMALY (first is cam01_door, later reaches cam01_run)
    state = gameReducer(state, { type: 'DEV_FORCE_ANOMALY', cameraId: 'CAM-01' });
    expect(state.activeAnomalies[0].anomalyId).toBe('cam01_door');

    const door = getAnomalyById('cam01_door')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: door.hitbox.x + door.hitbox.w / 2,
      yPct: door.hitbox.y + door.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);

    // Explicit video anomaly on CAM-01 (cam01_run)
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_run',
    });
    const runAnom = getAnomalyById('cam01_run')!;
    expect(runAnom.videoPath).toBe('/assets/cameras/cam01_run.mp4');
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: runAnom.hitbox.x + runAnom.hitbox.w / 2,
      yPct: runAnom.hitbox.y + runAnom.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);

    // Switch to CAM-02 and resolve real classroom projector & cat anomalies
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-02' });
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-02',
      anomalyId: 'cam02_projecter',
    });
    const proj = getAnomalyById('cam02_projecter')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: proj.hitbox.x + proj.hitbox.w / 2,
      yPct: proj.hitbox.y + proj.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);

    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-02',
      anomalyId: 'cam02_jumpccat',
    });
    const cat = getAnomalyById('cam02_jumpccat')!;
    expect(cat.onViewSfx).toBe('cat');
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: cat.hitbox.x + cat.hitbox.w / 2,
      yPct: cat.hitbox.y + cat.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);
  });

  it('resolves CAM-03 real anomalies and verifies onViewSfx sound mappings', () => {
    expect(getAnomalyById('cam01_jump01')?.onViewSfx).toBe('jumpscare');
    expect(getAnomalyById('cam02_jump01')?.onViewSfx).toBe('jumpscare');
    expect(getAnomalyById('cam02_blood')?.onViewSfx).toBe('wangweng');
    expect(getAnomalyById('cam03_text')?.onViewSfx).toBe('wangweng');
    expect(getAnomalyById('cam03_scp')?.onViewSfx).toBe('jump01');
    expect(getAnomalyById('cam03_seeka')?.onViewSfx).toBe('kontoodluk');

    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 30,
      currentCamera: 'CAM-03',
    };

    for (const id of ['cam03_com', 'cam03_text', 'cam03_seeka']) {
      state = gameReducer(state, {
        type: 'DEV_FORCE_ANOMALY',
        cameraId: 'CAM-03',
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

  it('triggers jumscare04 post-report jumpscare when reporting cam04_ghostcam04 and resolves CAM-05 anomalies', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 60,
      currentCamera: 'CAM-04',
      falseReportCount: 2,
    };

    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-04',
      anomalyId: 'cam04_ghostcam04',
    });

    const ghost = getAnomalyById('cam04_ghostcam04')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: ghost.hitbox.x + ghost.hitbox.w / 2,
      yPct: ghost.hitbox.y + ghost.hitbox.h / 2,
    });

    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.falseReportCount).toBe(0);
    expect(state.sanity).toBe(100);
    expect(state.pendingJumpscare?.imagePath).toBe('/assets/cameras/cam04_jumscare04.jpg');
    expect(state.pendingJumpscare?.sfx).toBe('longgirlscream');
    expect(state.pendingJumpscare?.triggersSanityEnding).toBe(false);

    state = gameReducer(state, { type: 'FINISH_JUMPSCARE' });
    expect(state.pendingJumpscare).toBeNull();
    expect(state.screen).toBe('cctv');

    // Verify CAM-05 real anomaly
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-05' });
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-05',
      anomalyId: 'cam05_noheadkid',
    });
    const nohead = getAnomalyById('cam05_noheadkid')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: nohead.hitbox.x + nohead.hitbox.w / 2,
      yPct: nohead.hitbox.y + nohead.hitbox.h / 2,
    });
    expect(state.activeAnomalies).toHaveLength(0);
  });

  it('prevents sudden game over after field repair by clearing anomalies, pausing in Guard Room/missions, and capping 1 ignore per 60s round', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 119,
      currentCamera: 'CAM-01',
      ignoredAnomalyCount: MAX_IGNORED_ROUNDS - 1, // 4/5 ignores already
    };

    // Place two active anomalies on unaffected cameras (CAM-04 and CAM-05) right before breaker mission
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-04',
      anomalyId: 'cam04_bloodfloor',
    });
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-05',
      anomalyId: 'cam05_redlight',
    });
    expect(state.activeAnomalies).toHaveLength(2);

    // 01:30 arrives -> mission_f2_breaker triggers and clears ALL active anomalies
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: MS_PER_GAME_MINUTE });
    expect(state.activeMissionId).toBe('mission_f2_breaker');
    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.screen).toBe('cctv');

    // Even if time passes before entering field mode, no anomalies spawn or kill the player
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: IGNORE_TICK_MS * 2 });
    expect(state.screen).toBe('cctv');
    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.ignoredAnomalyCount).toBe(MAX_IGNORED_ROUNDS - 1);

    // Complete Floor 2 breaker repair and return to guard booth
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'DISMISS_GHOST_FLASH' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'COMPLETE_REPAIR_MINIGAME' });
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' });
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' });
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' });
    state = gameReducer(state, { type: 'FIELD_TURN_BACK' });

    expect(state.screen).toBe('cctv');
    expect(state.activeMissionId).toBeNull();
    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.spawnCooldownMs).toBe(POST_MISSION_GRACE_MS);

    // Standing in Guard Room (isViewingMonitor: false) must NOT spawn anomalies or trigger game over
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: IGNORE_TICK_MS * 2,
      isViewingMonitor: false,
    });
    expect(state.screen).toBe('cctv');
    expect(state.activeAnomalies).toHaveLength(0);
    expect(state.ignoredAnomalyCount).toBe(MAX_IGNORED_ROUNDS - 1);

    // Switching across cameras immediately after opening monitor must NOT trigger game over
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-02' });
    state = gameReducer(state, { type: 'SWITCH_CAMERA', cameraId: 'CAM-04' });
    expect(state.screen).toBe('cctv');
    expect(state.ignoredAnomalyCount).toBe(MAX_IGNORED_ROUNDS - 1);

    // Multiple concurrent anomalies only count +1 ignore per full 60s window
    let multi: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 160,
      completedMissionIds: ['mission_f2_breaker'],
      currentCamera: 'CAM-01',
    };
    multi = gameReducer(multi, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-04',
      anomalyId: 'cam04_bloodfloor',
    });
    multi = gameReducer(multi, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-05',
      anomalyId: 'cam05_redlight',
    });
    multi = gameReducer(multi, {
      type: 'TICK_CLOCK',
      deltaMs: IGNORE_TICK_MS,
      isChargingGenerator: true,
    });
    expect(multi.ignoredAnomalyCount).toBe(1);
    expect(multi.screen).toBe('cctv');
  });

  it('keeps cam01_jump01 and cam01_onefream out of random spawn, breaks CAM-01 on stand report, and flashes onefream on home report', () => {
    expect(getAnomalyById('cam01_jump01')?.noRandomSpawn).toBe(true);
    expect(getAnomalyById('cam01_onefream')?.noRandomSpawn).toBe(true);
    expect(getAnomalyById('cam01_home')?.onReportFlash?.imagePath).toBe(
      '/assets/cameras/cam01_onefream.jpg'
    );

    // Ensure random spawning across the full range never picks jump01 or onefream
    for (let i = 0; i < 20; i += 1) {
      let s: GameState = {
        ...createInitialState(),
        screen: 'cctv',
        shiftMinutes: 250,
        spawnCooldownMs: 0,
      };
      s = gameReducer(s, {
        type: 'TICK_CLOCK',
        deltaMs: 250,
        isViewingMonitor: true,
        rng: () => i / 20,
      });
      const spawnedIds = s.activeAnomalies.map((a) => a.anomalyId);
      expect(spawnedIds).not.toContain('cam01_jump01');
      expect(spawnedIds).not.toContain('cam01_onefream');
    }

    // Reporting cam01_stand triggers jump01 jumpscare, does NOT resolve it, and breaks CAM-01
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 250,
      currentCamera: 'CAM-01',
    };
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_stand',
    });
    const stand = getAnomalyById('cam01_stand')!;
    state = gameReducer(state, {
      type: 'REPORT_AT_POINT',
      xPct: stand.hitbox.x + stand.hitbox.w / 2,
      yPct: stand.hitbox.y + stand.hitbox.h / 2,
    });
    expect(state.pendingJumpscare?.imagePath).toBe('/assets/cameras/cam01_jump01.jpg');
    expect(state.resolvedAnomalyIds).not.toContain('cam01_stand');
    expect(state.brokenCameras).toContain('CAM-01');
    expect(state.activeMissionId).toBe('mission_cam01_repair');

    // Finish jumpscare -> repair camera -> CAM-01 returns to normal
    state = gameReducer(state, { type: 'FINISH_JUMPSCARE' });
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'FIELD_MOVE_FORWARD' });
    state = gameReducer(state, { type: 'COMPLETE_REPAIR_MINIGAME' });
    expect(state.brokenCameras).not.toContain('CAM-01');

    // Reporting cam01_home resolves it cleanly
    let homeState: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 150,
      currentCamera: 'CAM-01',
    };
    homeState = gameReducer(homeState, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-01',
      anomalyId: 'cam01_home',
    });
    const home = getAnomalyById('cam01_home')!;
    homeState = gameReducer(homeState, {
      type: 'REPORT_AT_POINT',
      xPct: home.hitbox.x + home.hitbox.w / 2,
      yPct: home.hitbox.y + home.hitbox.h / 2,
    });
    expect(homeState.activeAnomalies).toHaveLength(0);
    expect(homeState.brokenCameras).toHaveLength(0);
  });

  it('makes field jumpscares rare via chance roll and delivers quiet tension caption when skipped', () => {
    let quietState: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 210,
      sanity: 100,
    };
    quietState = gameReducer(quietState, {
      type: 'DEV_TRIGGER_MISSION',
      missionId: 'mission_f3_camera',
    });
    quietState = gameReducer(quietState, { type: 'ENTER_FIELD_MISSION' });
    quietState = gameReducer(quietState, { type: 'FIELD_MOVE_FORWARD' }); // node 1
    quietState = gameReducer(quietState, {
      type: 'FIELD_MOVE_FORWARD',
      rng: () => 0.95, // above 0.25 chance -> skip jumpscare
    });
    expect(quietState.pendingJumpscare).toBeNull();
    expect(quietState.sanity).toBe(100);
    expect(quietState.feedbackText).toContain('เสียงกระซิบ');

    let rareHitState: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 210,
      sanity: 100,
    };
    rareHitState = gameReducer(rareHitState, {
      type: 'DEV_TRIGGER_MISSION',
      missionId: 'mission_f3_camera',
    });
    rareHitState = gameReducer(rareHitState, { type: 'ENTER_FIELD_MISSION' });
    rareHitState = gameReducer(rareHitState, { type: 'FIELD_MOVE_FORWARD' }); // node 1
    rareHitState = gameReducer(rareHitState, {
      type: 'FIELD_MOVE_FORWARD',
      rng: () => 0.05, // below 0.25 chance -> triggers rare field jumpscare
    });
    expect(rareHitState.pendingJumpscare?.imagePath).toBe('/assets/field/field_jumpscare.jpg');
    expect(rareHitState.sanity).toBe(65);
  });

  it('protects fast camera scrolling (<2.5s dwell) from unfair ignore penalty, gives coffee feedback at 100% sanity, covers CAM-06 anomalies, and supports QUICK_REPLAY_SHIFT', () => {
    // 1. Fast scrolling past an unseen anomaly on CAM-02 (<2.5s dwell) must NOT penalize
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 15,
      currentCamera: 'CAM-01',
    };
    state = gameReducer(state, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-02',
      anomalyId: 'cam02_com',
    });

    // Step onto CAM-02 (dwell becomes 0ms) and immediately step past to CAM-03 after only 400ms
    state = gameReducer(state, { type: 'STEP_CAMERA', direction: 1 });
    expect(state.currentCamera).toBe('CAM-02');
    state = gameReducer(state, { type: 'TICK_CLOCK', deltaMs: 400 });
    state = gameReducer(state, { type: 'STEP_CAMERA', direction: 1 });
    expect(state.currentCamera).toBe('CAM-03');
    expect(state.ignoredAnomalyCount).toBe(0);

    // Return to CAM-02, dwell >= 2.5s, then step away -> now counts as ignored (+1)
    state = gameReducer(state, { type: 'STEP_CAMERA', direction: -1 });
    expect(state.currentCamera).toBe('CAM-02');
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: MIN_CAMERA_DWELL_FOR_IGNORE_MS + 100,
    });
    state = gameReducer(state, { type: 'STEP_CAMERA', direction: 1 });
    expect(state.ignoredAnomalyCount).toBe(1);

    // 2. Drinking coffee at 100% sanity leaves cup count intact and returns helpful toast
    const coffeeAttempt = gameReducer(state, { type: 'DRINK_COFFEE' });
    expect(coffeeAttempt.coffeeRemaining).toBe(3);
    expect(coffeeAttempt.feedbackText).toContain('100%');

    // 3. CAM-06 now has real anomalies that resolve inside their hitbox
    let cam6State: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: 260,
      currentCamera: 'CAM-06',
    };
    cam6State = gameReducer(cam6State, {
      type: 'DEV_FORCE_ANOMALY',
      cameraId: 'CAM-06',
      anomalyId: 'cam06_peek',
    });
    const peekDef = getAnomalyById('cam06_peek')!;
    cam6State = gameReducer(cam6State, {
      type: 'REPORT_AT_POINT',
      xPct: peekDef.hitbox.x + peekDef.hitbox.w / 2,
      yPct: peekDef.hitbox.y + peekDef.hitbox.h / 2,
    });
    expect(cam6State.activeAnomalies).toHaveLength(0);

    // 4. QUICK_REPLAY_SHIFT jumps straight to 23:30 cctv/guard room without replaying intro video
    const replayed = gameReducer(cam6State, { type: 'QUICK_REPLAY_SHIFT' });
    expect(replayed.screen).toBe('cctv');
    expect(replayed.shiftMinutes).toBe(0);
  });

  it('never spawns an anomaly on the currently viewed camera or recycles resolved anomalies', () => {
    for (let i = 0; i < 20; i += 1) {
      let s: GameState = {
        ...createInitialState(),
        screen: 'cctv',
        currentCamera: 'CAM-01',
        shiftMinutes: 250,
        spawnCooldownMs: 0,
      };
      s = gameReducer(s, {
        type: 'TICK_CLOCK',
        deltaMs: 250,
        isViewingMonitor: true,
        rng: () => i / 20,
      });
      if (s.activeAnomalies.length > 0) {
        expect(s.activeAnomalies[0].cameraId).not.toBe('CAM-01');
      }
    }

    // Once all anomalies are resolved, nothing should recycle
    const allIds = ANOMALIES.map((a) => a.id);
    let exhausted: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      currentCamera: 'CAM-01',
      shiftMinutes: 250,
      spawnCooldownMs: 0,
      resolvedAnomalyIds: allIds,
    };
    exhausted = gameReducer(exhausted, {
      type: 'TICK_CLOCK',
      deltaMs: 250,
      isViewingMonitor: true,
      rng: () => 0.3,
    });
    expect(exhausted.activeAnomalies).toHaveLength(0);
  });

  it('drains CAM-06 generator over 40s, charges over 10s, pauses in field, and requires breaker + camera repair on outage', () => {
    let state: GameState = {
      ...createInitialState(),
      screen: 'cctv',
      shiftMinutes: PREP_END_MINUTE + 10,
      generatorPower: 100,
    };

    // Half drain (20s) -> 50%
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: GENERATOR_DRAIN_MS / 2,
    });
    expect(state.generatorPower).toBeCloseTo(50, 1);

    // Charge 5s -> +50% back to 100%
    state = gameReducer(state, {
      type: 'CHARGE_GENERATOR',
      deltaMs: GENERATOR_CHARGE_MS / 2,
    });
    expect(state.generatorPower).toBeCloseTo(100, 1);

    // In field mode, generator power must NOT drain
    const inField: GameState = { ...state, screen: 'field', generatorPower: 60 };
    const afterField = gameReducer(inField, {
      type: 'TICK_CLOCK',
      deltaMs: GENERATOR_DRAIN_MS,
    });
    expect(afterField.generatorPower).toBe(60);

    // Full drain in CCTV triggers mission_power_outage and breaks all 6 cameras
    state = gameReducer(state, {
      type: 'TICK_CLOCK',
      deltaMs: GENERATOR_DRAIN_MS,
    });
    expect(state.generatorPower).toBe(0);
    expect(state.brokenCameras).toHaveLength(6);
    expect(state.activeMissionId).toBe('mission_power_outage');

    // Finish breaker repair -> moves to camera repair, cameras still broken
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    state = gameReducer(state, { type: 'COMPLETE_REPAIR_MINIGAME' });
    expect(state.brokenCameras).toHaveLength(6);
    state = gameReducer(state, { type: 'FINISH_FIELD_RETURN' });
    expect(state.activeMissionId).toBe('mission_power_cam_repair');

    // Finish camera repair -> restores all 6 cameras & 100% power
    state = gameReducer(state, { type: 'ENTER_FIELD_MISSION' });
    state = gameReducer(state, { type: 'COMPLETE_REPAIR_MINIGAME' });
    expect(state.brokenCameras).toHaveLength(0);
    expect(state.generatorPower).toBe(100);
  });
});
