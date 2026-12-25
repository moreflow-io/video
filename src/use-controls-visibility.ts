import type { PointerEvent as ReactPointerEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Pointer inactivity after which the controls fade out during playback. */
export const CONTROLS_HIDE_MS = 2500;

/** Why the controls must stay visible regardless of inactivity. */
export type ControlsPinReason = 'hover' | 'focus' | 'menu';

export type ControlsVisibility = {
  controlsVisible: boolean;
  /** Records the pointer type of the gesture that will produce the next click. */
  onSurfacePointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Mouse movement over the player reveals the controls and restarts the inactivity timer. */
  onSurfacePointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Click on the video surface: a touch tap on hidden controls only reveals them instead of pausing. */
  onSurfaceClick: (togglePlay: () => void) => void;
  /** Any interaction with the controls keeps them visible and restarts the timer. */
  revealControls: () => void;
  /** Pins the controls visible while hovered, keyboard-focused, or while a menu is open. */
  setPinned: (reason: ControlsPinReason, pinned: boolean) => void;
};

/**
 * Auto-hides the controls after {@link CONTROLS_HIDE_MS} of pointer inactivity while playing,
 * for mouse and touch alike. Paused playback, hover, focus within, and open menus keep them visible.
 */
export function useControlsVisibility(playing: boolean): ControlsVisibility {
  const [hidden, setHidden] = useState(false);
  const lastPointerTypeRef = useRef<string>('mouse');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinsRef = useRef<Set<ControlsPinReason>>(new Set());
  const playingRef = useRef(playing);
  playingRef.current = playing;

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const scheduleHide = useCallback(() => {
    clearTimer();
    if (!playingRef.current || pinsRef.current.size > 0) return;
    timerRef.current = setTimeout(() => setHidden(true), CONTROLS_HIDE_MS);
  }, [clearTimer]);

  useEffect(() => {
    if (!playing) setHidden(false);
    scheduleHide();
    return clearTimer;
  }, [playing, scheduleHide, clearTimer]);

  const revealControls = useCallback(() => {
    setHidden(false);
    scheduleHide();
  }, [scheduleHide]);

  const setPinned = useCallback(
    (reason: ControlsPinReason, pinned: boolean) => {
      const pins = pinsRef.current;
      if (pins.has(reason) === pinned) return;
      if (pinned) pins.add(reason);
      else pins.delete(reason);
      revealControls();
    },
    [revealControls]
  );

  const onSurfacePointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    lastPointerTypeRef.current = event.pointerType || 'mouse';
  }, []);

  const onSurfacePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse') revealControls();
    },
    [revealControls]
  );

  const onSurfaceClick = useCallback(
    (togglePlay: () => void) => {
      if (lastPointerTypeRef.current === 'touch' && hidden) {
        revealControls();
        return;
      }
      togglePlay();
      revealControls();
    },
    [hidden, revealControls]
  );

  return {
    controlsVisible: !hidden,
    onSurfacePointerDown,
    onSurfacePointerMove,
    onSurfaceClick,
    revealControls,
    setPinned,
  };
}
