import React, { useEffect, useReducer, useRef, useState } from 'react';
import { CctvMonitorScreen } from './components/CctvMonitorScreen';
import { ChapterSelectScreen } from './components/ChapterSelectScreen';
import { DevHitboxOverlay } from './components/DevHitboxOverlay';
import { FieldExplorationScreen } from './components/FieldExplorationScreen';
import { GuardRoomScreen } from './components/GuardRoomScreen';
import { JumpscareOverlay } from './components/JumpscareOverlay';
import { RulesPaperModal } from './components/RulesPaperModal';
import { TitleScreen } from './components/TitleScreen';
import { TransitionCard } from './components/TransitionCard';
import { VideoCutscene } from './components/VideoCutscene';
import { createInitialState, gameReducer } from './engine/gameEngine';
import { soundManager } from './engine/soundManager';
import { HitboxRect } from './types/game';

export const App: React.FC = () => {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState);
  const [fastClock, setFastClock] = useState(false);
  const [drawHitboxMode, setDrawHitboxMode] = useState(false);
  const [lastHitbox, setLastHitbox] = useState<HitboxRect | null>(null);
  const [inMonitorView, setInMonitorView] = useState(false);
  const [wakeRoomFade, setWakeRoomFade] = useState(false);

  const isDevMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('dev') === '1';

  const prevMissionRef = useRef<string | null>(null);
  const prevIgnoreWarnRef = useRef<boolean>(false);

  // Main shift clock loop (250ms tick)
  useEffect(() => {
    if (state.screen !== 'cctv' && state.screen !== 'field') return;
    const interval = window.setInterval(() => {
      dispatch({
        type: 'TICK_CLOCK',
        deltaMs: fastClock ? 250 * 12 : 250,
        isViewingMonitor: state.screen === 'cctv' ? inMonitorView : false,
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [state.screen, fastClock, inMonitorView]);

  // Ambient + Heartbeat audio synchronization
  useEffect(() => {
    const inGameplay = state.screen === 'cctv' || state.screen === 'field';
    soundManager.setAmbientRunning(state.screen === 'cctv' && inMonitorView);
    soundManager.setFieldAmbientRunning(state.screen === 'field');

    if (!inGameplay) {
      soundManager.setHeartbeatLevel(0);
      return;
    }

    if (state.sanity < 20) {
      soundManager.setHeartbeatLevel(3);
    } else if (
      state.sanity < 40 ||
      (state.screen === 'field' && state.missionStage === 'minigame')
    ) {
      soundManager.setHeartbeatLevel(2);
    } else if (state.screen === 'field') {
      soundManager.setHeartbeatLevel(1);
    } else {
      soundManager.setHeartbeatLevel(0);
    }
  }, [state.screen, state.sanity, state.missionStage, inMonitorView]);

  // Glitch SFX when cameras break on a new mission; Alert SFX on ignore warning
  useEffect(() => {
    if (state.activeMissionId && prevMissionRef.current !== state.activeMissionId) {
      soundManager.playSfx('tvGlitch');
    }
    prevMissionRef.current = state.activeMissionId;
  }, [state.activeMissionId]);

  useEffect(() => {
    if (state.ignoreWarningActive && !prevIgnoreWarnRef.current) {
      soundManager.playSfx('alert');
    }
    prevIgnoreWarnRef.current = state.ignoreWarningActive;
  }, [state.ignoreWarningActive]);

  // Reset dev draw mode and monitor zoom when leaving CCTV screen
  useEffect(() => {
    if (state.screen === 'title' || state.screen === 'intro_video') {
      setDrawHitboxMode(false);
    }
    if (state.screen !== 'cctv') {
      setInMonitorView(false);
      setWakeRoomFade(false);
    }
  }, [state.screen]);

  // TAB shortcut to toggle A4 Rules Paper in CCTV view
  useEffect(() => {
    if (state.screen !== 'cctv') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        soundManager.unlock();
        if (!state.rulesOpen) {
          soundManager.playSfx('paper');
        }
        dispatch({ type: 'TOGGLE_RULES_MODAL' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.screen, state.rulesOpen]);

  return (
    <main className="app-root">
      {state.screen === 'title' && (
        <TitleScreen onStartShift={() => dispatch({ type: 'OPEN_CHAPTER_SELECT' })} />
      )}

      {state.screen === 'chapter_select' && (
        <ChapterSelectScreen
          onSelectChapter={(chapter) => {
            if (chapter.unlocked) {
              dispatch({ type: 'START_NEW_SHIFT' });
            }
          }}
          onBackToTitle={() => dispatch({ type: 'RESTART_TO_TITLE' })}
        />
      )}

      {(state.screen === 'intro_video' ||
        state.screen === 'ending_win' ||
        state.screen === 'ending_sanity' ||
        state.screen === 'ending_cctv_fail') && (
        <VideoCutscene
          mode={state.screen}
          onIntroComplete={() => dispatch({ type: 'FINISH_INTRO_VIDEO' })}
          onRestartToTitle={() => dispatch({ type: 'RESTART_TO_TITLE' })}
          onReplayShift={() => dispatch({ type: 'START_NEW_SHIFT' })}
          onQuickReplayShift={() => {
            soundManager.unlock();
            setWakeRoomFade(true);
            dispatch({ type: 'QUICK_REPLAY_SHIFT' });
          }}
        />
      )}

      {state.screen === 'transition_card' && (
        <TransitionCard
          onDone={() => {
            soundManager.unlock();
            setWakeRoomFade(true);
            dispatch({ type: 'FINISH_TRANSITION_CARD' });
          }}
        />
      )}

      {state.screen === 'rules_intro' && (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: '#050806',
          }}
        >
          <RulesPaperModal
            isIntro
            onClose={() => {
              soundManager.unlock();
              dispatch({ type: 'DISMISS_RULES_INTRO' });
            }}
          />
        </div>
      )}

      {state.screen === 'cctv' && (
        <>
          {inMonitorView ? (
            <CctvMonitorScreen
              state={state}
              devDrawEnabled={isDevMode && drawHitboxMode}
              onDrawnHitbox={(rect) => {
                setLastHitbox(rect);
                setDrawHitboxMode(false);
              }}
              onSwitchCamera={(cameraId) =>
                dispatch({ type: 'SWITCH_CAMERA', cameraId })
              }
              onStepCamera={(direction) =>
                dispatch({ type: 'STEP_CAMERA', direction })
              }
              onReportPoint={(xPct, yPct) =>
                dispatch({ type: 'REPORT_AT_POINT', xPct, yPct })
              }
              onDrinkCoffee={() => dispatch({ type: 'DRINK_COFFEE' })}
              onToggleRules={() => dispatch({ type: 'TOGGLE_RULES_MODAL' })}
              onEnterFieldMission={() => dispatch({ type: 'ENTER_FIELD_MISSION' })}
              onBackToRoom={() => setInMonitorView(false)}
            />
          ) : (
            <GuardRoomScreen
              state={state}
              wakeFadeIn={wakeRoomFade}
              onOpenMonitor={() => {
                setWakeRoomFade(false);
                setInMonitorView(true);
              }}
              onDrinkCoffee={() => dispatch({ type: 'DRINK_COFFEE' })}
              onOpenRules={() => dispatch({ type: 'TOGGLE_RULES_MODAL', open: true })}
              onEnterFieldMission={() => dispatch({ type: 'ENTER_FIELD_MISSION' })}
            />
          )}

          {state.rulesOpen && (
            <RulesPaperModal
              isIntro={false}
              onClose={() => dispatch({ type: 'TOGGLE_RULES_MODAL', open: false })}
            />
          )}
        </>
      )}

      {state.screen === 'field' && (
        <FieldExplorationScreen
          state={state}
          onMoveForward={() => dispatch({ type: 'FIELD_MOVE_FORWARD' })}
          onTurnBack={() => dispatch({ type: 'FIELD_TURN_BACK' })}
          onCompleteRepair={() => dispatch({ type: 'COMPLETE_REPAIR_MINIGAME' })}
          onDrinkCoffee={() => dispatch({ type: 'DRINK_COFFEE' })}
          onDismissGhostFlash={() => dispatch({ type: 'DISMISS_GHOST_FLASH' })}
        />
      )}

      {state.pendingJumpscare && (
        <JumpscareOverlay
          jumpscare={state.pendingJumpscare}
          onFinish={() => dispatch({ type: 'FINISH_JUMPSCARE' })}
        />
      )}

      {isDevMode && (state.screen === 'cctv' || state.screen === 'field') && (
        <DevHitboxOverlay
          currentCamera={state.currentCamera}
          shiftMinutes={state.shiftMinutes}
          sanity={state.sanity}
          fastClock={fastClock}
          drawHitboxMode={drawHitboxMode}
          lastHitbox={lastHitbox}
          onToggleFastClock={() => setFastClock((v) => !v)}
          onToggleDrawHitbox={() => setDrawHitboxMode((v) => !v)}
          onSetMinute={(shiftMinutes) =>
            dispatch({ type: 'DEV_SET_MINUTE', shiftMinutes })
          }
          onForceAnomaly={(cameraId) =>
            dispatch({ type: 'DEV_FORCE_ANOMALY', cameraId })
          }
          onTriggerMission={(missionId) =>
            dispatch({ type: 'DEV_TRIGGER_MISSION', missionId })
          }
          onSetSanity={(sanity) => dispatch({ type: 'DEV_SET_SANITY', sanity })}
          onJumpScreen={(screen) => dispatch({ type: 'DEV_JUMP_SCREEN', screen })}
        />
      )}
    </main>
  );
};

export default App;
