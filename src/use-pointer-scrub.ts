import type { PointerEvent as ReactPointerEvent } from 'react';
import { useRef } from 'react';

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

function ratioFromEvent(event: ReactPointerEvent<HTMLElement>): number | null {
  const rect = event.currentTarget.getBoundingClientRect();
  if (rect.width <= 0) return null;
  return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
}

function safeCapture(el: HTMLElement, pointerId: number): void {
  try {
    if (typeof el.setPointerCapture === 'function') el.setPointerCapture(pointerId);
  } catch {
    // Capture can throw for synthetic or already-released pointers; dragging still works without it.
  }
}

function safeRelease(el: HTMLElement, pointerId: number): void {
  try {
    if (typeof el.hasPointerCapture === 'function' && !el.hasPointerCapture(pointerId)) return;
    if (typeof el.releasePointerCapture === 'function') el.releasePointerCapture(pointerId);
  } catch {
    // Already released.
  }
}

/** Drag-to-scrub over a horizontal track using Pointer Events, for mouse, pen, and touch alike. */
export function usePointerScrub(options: PointerScrubOptions): PointerScrubHandlers {
  const draggingPointerRef = useRef<number | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const seekFromEvent = (event: ReactPointerEvent<HTMLElement>, commit: boolean): void => {
    const ratio = ratioFromEvent(event);
    if (ratio === null) return;
    const target = optionsRef.current.resolveTarget(ratio);
    if (target === null) return;
    optionsRef.current.onHover(target);
    if (commit) optionsRef.current.onSeek(target);
  };

  const endDrag = (event: ReactPointerEvent<HTMLElement>): void => {
    if (draggingPointerRef.current !== event.pointerId) return;
    draggingPointerRef.current = null;
    safeRelease(event.currentTarget, event.pointerId);
    if (event.pointerType !== 'mouse') optionsRef.current.onHover(null);
  };

  return {
    onPointerDown: (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.stopPropagation();
      draggingPointerRef.current = event.pointerId;
      safeCapture(event.currentTarget, event.pointerId);
      seekFromEvent(event, true);
    },
    onPointerMove: (event) => {
      const dragging = draggingPointerRef.current === event.pointerId;
      if (!dragging && event.pointerType !== 'mouse') return;
      seekFromEvent(event, dragging);
    },
    onPointerUp: (event) => {
      if (draggingPointerRef.current === event.pointerId) seekFromEvent(event, true);
      endDrag(event);
    },
    onPointerCancel: endDrag,
    onPointerLeave: () => {
      if (draggingPointerRef.current === null) optionsRef.current.onHover(null);
    },
  };
}
