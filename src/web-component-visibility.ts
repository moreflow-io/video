// Controls auto-hide for <moreflow-video>, mirroring the React player's useControlsVisibility.

/** Pointer inactivity after which the controls fade out during playback. */
export const WEB_CONTROLS_HIDE_MS = 2500;

export type WebControlsPinReason = 'hover' | 'focus' | 'menu';

export type WebControlsVisibility = {
  isVisible: () => boolean;
  setPlaying: (playing: boolean) => void;
  reveal: () => void;
  setPinned: (reason: WebControlsPinReason, pinned: boolean) => void;
  onSurfacePointerDown: (event: PointerEvent) => void;
  onSurfacePointerMove: (event: PointerEvent) => void;
  /** A touch tap while the controls are hidden only reveals them instead of toggling playback. */
  onSurfaceClick: (togglePlay: () => void) => void;
  destroy: () => void;
};

/**
 * Hides the controls after {@link WEB_CONTROLS_HIDE_MS} of inactivity while playing; paused playback,
 * hover, keyboard focus within, and open menus keep them visible.
 */
export function createControlsVisibility(onChange: (visible: boolean) => void): WebControlsVisibility {
  let hidden = false;
  let playing = false;
  let lastPointerType = 'mouse';
  let timer: ReturnType<typeof setTimeout> | null = null;
  const pins = new Set<WebControlsPinReason>();

  const setHidden = (next: boolean): void => {
    if (hidden === next) return;
    hidden = next;
    onChange(!hidden);
  };
  const clearTimer = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const scheduleHide = (): void => {
    clearTimer();
    if (!playing || pins.size > 0) return;
    timer = setTimeout(() => setHidden(true), WEB_CONTROLS_HIDE_MS);
  };
  const reveal = (): void => {
    setHidden(false);
    scheduleHide();
  };

  return {
    isVisible: () => !hidden,
    setPlaying: (next) => {
      if (playing === next) return;
      playing = next;
      if (!playing) setHidden(false);
      scheduleHide();
    },
    reveal,
    setPinned: (reason, pinned) => {
      if (pins.has(reason) === pinned) return;
      if (pinned) pins.add(reason);
      else pins.delete(reason);
      reveal();
    },
    onSurfacePointerDown: (event) => {
      lastPointerType = event.pointerType || 'mouse';
    },
    onSurfacePointerMove: (event) => {
      if (event.pointerType === 'mouse') reveal();
    },
    onSurfaceClick: (togglePlay) => {
      if (lastPointerType === 'touch' && hidden) {
        reveal();
        return;
      }
      togglePlay();
      reveal();
    },
    destroy: clearTimer,
  };
}
