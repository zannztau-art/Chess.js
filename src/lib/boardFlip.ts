export const FLIP_OUT_MS = 350;
export const FLIP_IN_MS = 400;
export const FLIP_TOTAL_MS = FLIP_OUT_MS + FLIP_IN_MS;

export type FlipPhase = 'idle' | 'out' | 'in';

export interface FlipTransitionState {
  displayFlipped: boolean;
  phase: FlipPhase;
  pendingTarget: boolean | null;
}

export function createInitialFlipState(initialFlipped: boolean): FlipTransitionState {
  return {
    displayFlipped: initialFlipped,
    phase: 'idle',
    pendingTarget: null,
  };
}

export function requestFlipTransition(
  state: FlipTransitionState,
  targetFlipped: boolean,
  reducedMotion: boolean
): { next: FlipTransitionState; action: 'none' | 'instant' | 'start-out' } {
  if (reducedMotion) {
    if (state.displayFlipped === targetFlipped && state.phase === 'idle' && state.pendingTarget === null) {
      return { next: state, action: 'none' };
    }
    return {
      next: {
        displayFlipped: targetFlipped,
        phase: 'idle',
        pendingTarget: null,
      },
      action: 'instant',
    };
  }

  if (state.phase === 'idle') {
    if (state.displayFlipped === targetFlipped) {
      return { next: state, action: 'none' };
    }
    return {
      next: {
        displayFlipped: state.displayFlipped,
        phase: 'out',
        pendingTarget: targetFlipped,
      },
      action: 'start-out',
    };
  }

  // Already animating: remember the newest target so the board always ends synced
  return {
    next: {
      ...state,
      pendingTarget: targetFlipped,
    },
    action: 'none',
  };
}

export function completeFlipOut(
  state: FlipTransitionState,
  latestTarget: boolean
): FlipTransitionState {
  return {
    displayFlipped: latestTarget,
    phase: 'in',
    pendingTarget: null,
  };
}

export function completeFlipIn(
  state: FlipTransitionState,
  latestTarget: boolean
): { next: FlipTransitionState; restartOut: boolean } {
  if (latestTarget !== state.displayFlipped) {
    return {
      next: {
        displayFlipped: state.displayFlipped,
        phase: 'out',
        pendingTarget: latestTarget,
      },
      restartOut: true,
    };
  }
  return {
    next: {
      displayFlipped: state.displayFlipped,
      phase: 'idle',
      pendingTarget: null,
    },
    restartOut: false,
  };
}
