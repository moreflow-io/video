import type { PointerEvent as ReactPointerEvent } from 'react';
export type PointerScrubOptions = {
    /** Converts a 0..1 ratio along the track into a clamped seek target, or null when seeking is unavailable. */
    resolveTarget: (ratio: number) => number | null;
    onSeek: (seconds: number) => void;
    onHover: (seconds: number | null) => void;
};
export type PointerScrubHandlers = {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerLeave: (event: ReactPointerEvent<HTMLElement>) => void;
};
/** Drag-to-scrub over a horizontal track using Pointer Events, for mouse, pen, and touch alike. */
export declare function usePointerScrub(options: PointerScrubOptions): PointerScrubHandlers;
