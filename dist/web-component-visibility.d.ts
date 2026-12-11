/** Pointer inactivity after which the controls fade out during playback. */
export declare const WEB_CONTROLS_HIDE_MS = 2500;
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
export declare function createControlsVisibility(onChange: (visible: boolean) => void): WebControlsVisibility;
