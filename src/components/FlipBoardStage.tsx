import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  completeFlipIn,
  completeFlipOut,
  createInitialFlipState,
  FLIP_IN_MS,
  FLIP_OUT_MS,
  requestFlipTransition,
  type FlipTransitionState,
} from '../lib/boardFlip';

interface FlipBoardStageProps {
  flipped: boolean;
  onFlippingChange?: (isFlipping: boolean) => void;
  children: (displayFlipped: boolean, isFlipping: boolean) => ReactNode;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function FlipBoardStage({
  flipped,
  onFlippingChange,
  children,
}: FlipBoardStageProps) {
  const [flipState, setFlipState] = useState<FlipTransitionState>(() =>
    createInitialFlipState(flipped)
  );
  const stateRef = useRef<FlipTransitionState>(flipState);
  const latestTargetRef = useRef<boolean>(flipped);
  const timerRef = useRef<number | null>(null);
  const onFlippingChangeRef = useRef(onFlippingChange);

  stateRef.current = flipState;
  latestTargetRef.current = flipped;
  onFlippingChangeRef.current = onFlippingChange;

  const isFlipping = flipState.phase !== 'idle';

  useEffect(() => {
    onFlippingChangeRef.current?.(isFlipping);
  }, [isFlipping]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const startCycle = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      timerRef.current = window.setTimeout(() => {
        const afterOut = completeFlipOut(stateRef.current, latestTargetRef.current);
        stateRef.current = afterOut;
        setFlipState(afterOut);

        timerRef.current = window.setTimeout(() => {
          const { next, restartOut } = completeFlipIn(
            stateRef.current,
            latestTargetRef.current
          );
          stateRef.current = next;
          setFlipState(next);
          if (restartOut) {
            startCycle();
          } else {
            timerRef.current = null;
          }
        }, FLIP_IN_MS);
      }, FLIP_OUT_MS);
    };

    const { next, action } = requestFlipTransition(
      stateRef.current,
      flipped,
      prefersReducedMotion()
    );
    if (next !== stateRef.current) {
      stateRef.current = next;
      setFlipState(next);
    }
    if (action === 'instant' && timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (action === 'start-out') {
      startCycle();
    }
  }, [flipped]);

  const cardClass =
    flipState.phase === 'out'
      ? 'board-flip-out'
      : flipState.phase === 'in'
        ? 'board-flip-in'
        : '';

  const shadowClass =
    flipState.phase === 'out'
      ? 'board-flip-shadow-out'
      : flipState.phase === 'in'
        ? 'board-flip-shadow-in'
        : 'opacity-0 scale-95';

  return (
    <div className="board-flip-stage relative">
      {/* Ambient floor shadow layer (GPU compositor-only) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 -bottom-3 h-7 rounded-full blur-xl ${shadowClass}`}
        style={{ background: 'var(--flip-shadow)' }}
      />

      <div
        className={`relative ${cardClass} ${isFlipping ? 'pointer-events-none select-none' : ''}`}
      >
        {children(flipState.displayFlipped, isFlipping)}
      </div>
    </div>
  );
}
