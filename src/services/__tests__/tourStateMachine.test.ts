import {
  createInitialTourSnapshot,
  isMatchingPlayback,
  isTourActiveState,
  tourReducer,
} from '../tourStateMachine';

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

export function runTourStateMachineTestSuite(): { total: number; passed: number } {
  let passed = 0;
  const test = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`  ✅ [PASS] ${name}`);
  };

  console.log('\n[MODULE: Guided 3D Body Tour State Machine (18 Regression Cases)]');

  // 1. Narration lasts longer than previous 5s timer -> tour stays on current organ
  test('1. Tour remains on current organ while narration is playing (>5s)', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 4, autoAdvance: true });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    assert(s.state === 'narrating' && s.stepIndex === 0, 'Should stay on step 0 while narrating');
  });

  // 2. Tour remains on current organ until narration ends
  test('2. Tour does not advance on camera ready or loadingNarration', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    assert(s.state === 'loadingNarration' && s.stepIndex === 0, 'Must wait for narration');
  });

  // 3. Short narration completes and advances once
  test('3. Short narration completion transitions and advances exactly once', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: s.sessionId!, playbackId: s.playbackId! });
    assert(s.state === 'transitioning' && s.stepIndex === 0, 'Should enter transitioning before incrementing');
    s = tourReducer(s, { type: 'TRANSITION_NEXT', sessionId: s.sessionId!, playbackId: s.playbackId! });
    assert(s.state === 'preparing' && s.stepIndex === 1, 'Should advance to step 1');
  });

  // 4. Long multi-part narration completes fully before advancement (duplicate NARRATION_COMPLETED ignored)
  test('4. Duplicate NARRATION_COMPLETED cannot double-advance', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 4, autoAdvance: true });
    const sid = s.sessionId!;
    const pid = s.playbackId!;
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: sid, playbackId: pid });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: sid, playbackId: pid });
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: sid, playbackId: pid });
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: sid, playbackId: pid });
    s = tourReducer(s, { type: 'TRANSITION_NEXT', sessionId: sid, playbackId: pid });
    assert(s.stepIndex === 1, 'Step index must advance only once');
  });

  // 5. Pause prevents advancement
  test('5. Pause preserves organ and blocks late completion advancement', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    const sid = s.sessionId!;
    const pid = s.playbackId!;
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: sid, playbackId: pid });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: sid, playbackId: pid });
    s = tourReducer(s, { type: 'PAUSE' });
    assert(s.state === 'paused', 'State must be paused');
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: sid, playbackId: pid });
    assert(s.state === 'paused' && s.stepIndex === 0, 'Paused state must block advancement');
  });

  // 6. Resume continues current step
  test('6. Resume restores current step without restarting tour', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true, startIndex: 1 });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'PAUSE' });
    s = tourReducer(s, { type: 'RESUME' });
    assert(s.state === 'narrating' && s.stepIndex === 1, 'Resume must stay on step 1');
  });

  // 7. Next cancels previous narration (new playbackId)
  test('7. Next invalidates previous playbackId and moves to next organ', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    const oldPid = s.playbackId!;
    s = tourReducer(s, { type: 'NEXT' });
    assert(s.stepIndex === 1 && s.playbackId !== oldPid, 'Next must move to step 1 with fresh playbackId');
    assert(!isMatchingPlayback(s, s.sessionId!, oldPid), 'Old playbackId must be rejected');
  });

  // 8. Previous cancels previous narration
  test('8. Previous invalidates previous playbackId and returns to previous step', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true, startIndex: 2 });
    const oldPid = s.playbackId!;
    s = tourReducer(s, { type: 'PREV' });
    assert(s.stepIndex === 1 && s.playbackId !== oldPid, 'Prev must move to step 1 with fresh playbackId');
  });

  // 9. Replay does not increment tour index
  test('9. Replay keeps stepIndex unchanged and issues new playbackId', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true, startIndex: 1 });
    const oldPid = s.playbackId!;
    s = tourReducer(s, { type: 'REPLAY' });
    assert(s.stepIndex === 1 && s.playbackId !== oldPid && s.state === 'preparing', 'Replay keeps stepIndex=1');
  });

  // 10. Stop prevents further advancement
  test('10. Stop resets tour to idle and prevents further advancement', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    const sid = s.sessionId!;
    const pid = s.playbackId!;
    s = tourReducer(s, { type: 'STOP' });
    assert(!isTourActiveState(s.state), 'Stopped tour must be inactive');
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: sid, playbackId: pid });
    assert(s.state === 'idle', 'Old callback after STOP must be ignored');
  });

  // 11. Cancelled narration cannot advance tour
  test('11. Cancelled session ignores all subsequent completion events', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    const sid = s.sessionId!;
    const pid = s.playbackId!;
    s = tourReducer(s, { type: 'CANCEL' });
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: sid, playbackId: pid });
    assert(s.state === 'cancelled', 'Cancelled tour must ignore late events');
  });

  // 12. Playback failure pauses tour in error state
  test('12. Playback error enters error state without advancing stepIndex', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true, startIndex: 1 });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'ERROR', sessionId: s.sessionId!, playbackId: s.playbackId!, message: 'Audio failed' });
    assert(s.state === 'error' && s.stepIndex === 1 && s.errorMessage === 'Audio failed', 'Error preserves step 1');
  });

  // 13. Manual progression mode completes step without advancing
  test('13. Manual progression mode enters completedStep instead of advancing', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: false });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: s.sessionId!, playbackId: s.playbackId! });
    assert(s.state === 'completedStep' && s.stepIndex === 0, 'Manual mode waits on completedStep');
  });

  // 14. Language switching invalidates old narration callbacks & pauses on current organ
  test('14. Language switch pauses tour, preserves stepIndex, invalidates old playbackId', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 4, autoAdvance: true, startIndex: 2 });
    const oldPid = s.playbackId!;
    const sid = s.sessionId!;
    s = tourReducer(s, { type: 'LANGUAGE_CHANGE' });
    assert(s.state === 'paused' && s.stepIndex === 2 && s.playbackId !== oldPid, 'Language switch pauses at step 2');
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: sid, playbackId: oldPid });
    assert(s.state === 'paused' && s.stepIndex === 2, 'Old-language completion callback ignored');
  });

  // 15. Changing active report cancels previous tour
  test('15. Report change cancels active tour cleanly', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    s = tourReducer(s, { type: 'REPORT_CHANGE' });
    assert(s.state === 'idle' && s.sessionId === null, 'Report change resets tour');
  });

  // 16. Final step completes tour
  test('16. Final step narration completion transitions to completedTour', () => {
    let s = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 2, autoAdvance: true, startIndex: 1 });
    s = tourReducer(s, { type: 'CAMERA_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_READY', sessionId: s.sessionId!, playbackId: s.playbackId! });
    s = tourReducer(s, { type: 'NARRATION_COMPLETED', sessionId: s.sessionId!, playbackId: s.playbackId! });
    assert(s.state === 'completedTour', 'Last step must end in completedTour');
  });

  // 17. Starting a new tour creates a distinct sessionId (prevents duplicate tours)
  test('17. Restarting creates a unique sessionId isolating prior session', () => {
    const s1 = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    const s2 = tourReducer(s1, { type: 'START', totalSteps: 3, autoAdvance: true });
    assert(s1.sessionId !== s2.sessionId, 'New tour must get a new sessionId');
  });

  // 18. Late audio completion events cannot affect newer sessions
  test('18. Late callback from previous session is rejected by newer session', () => {
    const s1 = tourReducer(createInitialTourSnapshot(), { type: 'START', totalSteps: 3, autoAdvance: true });
    let s2 = tourReducer(s1, { type: 'START', totalSteps: 3, autoAdvance: true });
    s2 = tourReducer(s2, { type: 'CAMERA_READY', sessionId: s2.sessionId!, playbackId: s2.playbackId! });
    s2 = tourReducer(s2, { type: 'NARRATION_READY', sessionId: s2.sessionId!, playbackId: s2.playbackId! });
    const afterStale = tourReducer(s2, {
      type: 'NARRATION_COMPLETED',
      sessionId: s1.sessionId!,
      playbackId: s1.playbackId!,
    });
    assert(afterStale.state === 'narrating' && afterStale.stepIndex === 0, 'Stale session callback ignored');
  });

  return { total: 18, passed };
}

if (typeof process !== 'undefined' && process.argv[1]?.includes('tourStateMachine.test')) {
  const res = runTourStateMachineTestSuite();
  console.log(`\nTour State Machine Suite: ${res.passed}/${res.total} passed.`);
}
