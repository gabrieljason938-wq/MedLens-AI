/**
 * Event-Driven Guided 3D Body Tour State Machine
 *
 * Replaces unreliable fixed-interval timers with strict session & playback ID
 * guards so the tour NEVER advances before the current narration genuinely completes.
 */

export type TourState =
  | 'idle'
  | 'preparing'
  | 'focusing'
  | 'loadingNarration'
  | 'narrating'
  | 'paused'
  | 'completedStep'
  | 'transitioning'
  | 'completedTour'
  | 'error'
  | 'cancelled';

export interface ValidatedTourStep {
  stepId: string;
  reportId: string;
  reportVersion: string;
  anatomicalStructureId: string;
  meshIds: string[];
  verifiedBiomarkerIds: string[];
  organDisplayName: string;
  localizedBiologicalDescription: string;
  localizedMedicalExplanation: string;
  narrationLanguage: string;
  narrationText: string;
}

export function validateTourStep(step: ValidatedTourStep): { valid: boolean; reason?: string } {
  if (!step.stepId || !step.reportId || !step.anatomicalStructureId || !step.organDisplayName) {
    return { valid: false, reason: 'Missing required tour step identifiers.' };
  }
  if (!step.verifiedBiomarkerIds || step.verifiedBiomarkerIds.length === 0) {
    return { valid: false, reason: 'Tour step has no verified biomarker IDs.' };
  }
  // Guard against known cross-organ mismatches (e.g. Thyroid narration on Pancreas, or Hemoglobin on Pancreas)
  const organLower = step.organDisplayName.toLowerCase();
  const bioLower = step.localizedBiologicalDescription.toLowerCase();
  if (organLower.includes('pancreas') && bioLower.includes('thyroid')) {
    return { valid: false, reason: 'Inconsistent thyroid biological description on pancreas step.' };
  }
  if (organLower.includes('thyroid') && bioLower.includes('pancreas')) {
    return { valid: false, reason: 'Inconsistent pancreas biological description on thyroid step.' };
  }
  return { valid: true };
}

export interface TourMachineSnapshot {
  state: TourState;
  sessionId: string | null;
  playbackId: string | null;
  stepIndex: number;
  totalSteps: number;
  autoAdvance: boolean;
  errorMessage: string | null;
  errorCode: string | null;
  pausedFromState: TourState | null;
}

export type TourEvent =
  | { type: 'START'; totalSteps: number; autoAdvance: boolean; startIndex?: number }
  | { type: 'CAMERA_READY'; sessionId: string; playbackId: string }
  | { type: 'NARRATION_READY'; sessionId: string; playbackId: string }
  | { type: 'NARRATION_COMPLETED'; sessionId: string; playbackId: string }
  | { type: 'TRANSITION_NEXT'; sessionId: string; playbackId: string }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'REPLAY' }
  | { type: 'STOP' }
  | { type: 'CANCEL' }
  | { type: 'LANGUAGE_CHANGE' }
  | { type: 'REPORT_CHANGE' }
  | { type: 'ERROR'; sessionId: string; playbackId: string; message: string; code?: string };

let sessionSeq = 0;
let playbackSeq = 0;

export function createTourSessionId(): string {
  sessionSeq += 1;
  return `tour-session-${sessionSeq}-${Date.now()}`;
}

export function createTourPlaybackId(): string {
  playbackSeq += 1;
  return `tour-play-${playbackSeq}-${Date.now()}`;
}

export function createInitialTourSnapshot(): TourMachineSnapshot {
  return {
    state: 'idle',
    sessionId: null,
    playbackId: null,
    stepIndex: 0,
    totalSteps: 0,
    autoAdvance: true,
    errorMessage: null,
    errorCode: null,
    pausedFromState: null,
  };
}

export function isTourActiveState(state: TourState): boolean {
  return (
    state !== 'idle' &&
    state !== 'completedTour' &&
    state !== 'cancelled'
  );
}

export function isMatchingPlayback(
  snapshot: TourMachineSnapshot,
  sessionId: string,
  playbackId: string
): boolean {
  return (
    snapshot.sessionId !== null &&
    snapshot.playbackId !== null &&
    snapshot.sessionId === sessionId &&
    snapshot.playbackId === playbackId
  );
}

export function tourReducer(
  prev: TourMachineSnapshot,
  event: TourEvent
): TourMachineSnapshot {
  switch (event.type) {
    case 'START': {
      if (event.totalSteps <= 0) {
        return createInitialTourSnapshot();
      }
      const startIndex = Math.max(0, Math.min(event.totalSteps - 1, event.startIndex ?? 0));
      return {
        state: 'preparing',
        sessionId: createTourSessionId(),
        playbackId: createTourPlaybackId(),
        stepIndex: startIndex,
        totalSteps: event.totalSteps,
        autoAdvance: event.autoAdvance,
        errorMessage: null,
        errorCode: null,
        pausedFromState: null,
      };
    }

    case 'CAMERA_READY': {
      if (!isMatchingPlayback(prev, event.sessionId, event.playbackId)) return prev;
      if (prev.state !== 'preparing' && prev.state !== 'focusing') return prev;
      return {
        ...prev,
        state: 'loadingNarration',
      };
    }

    case 'NARRATION_READY': {
      if (!isMatchingPlayback(prev, event.sessionId, event.playbackId)) return prev;
      if (prev.state !== 'loadingNarration' && prev.state !== 'preparing' && prev.state !== 'focusing') {
        return prev;
      }
      return {
        ...prev,
        state: 'narrating',
        errorMessage: null,
        errorCode: null,
      };
    }

    case 'NARRATION_COMPLETED': {
      if (!isMatchingPlayback(prev, event.sessionId, event.playbackId)) return prev;
      if (prev.state !== 'narrating') return prev;
      if (!prev.autoAdvance) {
        return {
          ...prev,
          state: 'completedStep',
        };
      }
      if (prev.stepIndex >= prev.totalSteps - 1) {
        return {
          ...prev,
          state: 'completedTour',
        };
      }
      return {
        ...prev,
        state: 'transitioning',
      };
    }

    case 'TRANSITION_NEXT': {
      if (!isMatchingPlayback(prev, event.sessionId, event.playbackId)) return prev;
      if (prev.state !== 'transitioning') return prev;
      const nextIdx = prev.stepIndex + 1;
      if (nextIdx >= prev.totalSteps) {
        return {
          ...prev,
          state: 'completedTour',
        };
      }
      return {
        ...prev,
        state: 'preparing',
        playbackId: createTourPlaybackId(),
        stepIndex: nextIdx,
        errorMessage: null,
        errorCode: null,
      };
    }

    case 'PAUSE': {
      if (!isTourActiveState(prev.state) || prev.state === 'paused') return prev;
      return {
        ...prev,
        pausedFromState: prev.state,
        state: 'paused',
      };
    }

    case 'RESUME': {
      if (prev.state !== 'paused' && prev.state !== 'error') return prev;
      const targetState =
        prev.pausedFromState === 'narrating' || prev.pausedFromState === 'loadingNarration'
          ? prev.pausedFromState
          : 'preparing';
      return {
        ...prev,
        state: targetState,
        pausedFromState: null,
        errorMessage: null,
        errorCode: null,
      };
    }

    case 'NEXT': {
      if (prev.totalSteps <= 0 || !prev.sessionId) return prev;
      const nextIdx = (prev.stepIndex + 1) % prev.totalSteps;
      return {
        ...prev,
        state: 'preparing',
        playbackId: createTourPlaybackId(),
        stepIndex: nextIdx,
        errorMessage: null,
        errorCode: null,
        pausedFromState: null,
      };
    }

    case 'PREV': {
      if (prev.totalSteps <= 0 || !prev.sessionId) return prev;
      const prevIdx = (prev.stepIndex - 1 + prev.totalSteps) % prev.totalSteps;
      return {
        ...prev,
        state: 'preparing',
        playbackId: createTourPlaybackId(),
        stepIndex: prevIdx,
        errorMessage: null,
        errorCode: null,
        pausedFromState: null,
      };
    }

    case 'REPLAY': {
      if (prev.totalSteps <= 0 || !prev.sessionId) return prev;
      return {
        ...prev,
        state: 'preparing',
        playbackId: createTourPlaybackId(),
        errorMessage: null,
        errorCode: null,
        pausedFromState: null,
      };
    }

    case 'LANGUAGE_CHANGE': {
      if (!isTourActiveState(prev.state)) return prev;
      // Pause tour on language switch, preserve organ & stepIndex, invalidate old playbackId
      return {
        ...prev,
        state: 'paused',
        playbackId: createTourPlaybackId(),
        pausedFromState: 'preparing',
        errorMessage: null,
        errorCode: null,
      };
    }

    case 'ERROR': {
      if (!isMatchingPlayback(prev, event.sessionId, event.playbackId)) return prev;
      if (!isTourActiveState(prev.state)) return prev;
      return {
        ...prev,
        state: 'error',
        errorMessage: event.message,
        errorCode: event.code || 'NARRATION_ERROR',
        pausedFromState: 'preparing',
      };
    }

    case 'STOP':
    case 'CANCEL':
    case 'REPORT_CHANGE': {
      return {
        ...createInitialTourSnapshot(),
        state: event.type === 'CANCEL' ? 'cancelled' : 'idle',
      };
    }

    default:
      return prev;
  }
}
