import type { PointerEvent as ReactPointerEvent } from 'react';
/** Pointer inactivity after which the controls fade out during playback. */
export declare const CONTROLS_HIDE_MS = 2500;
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
export declare function useControlsVisibility(playing: boolean): ControlsVisibility;
