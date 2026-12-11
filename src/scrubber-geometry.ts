// Framework-free scrubber geometry shared by the React scrubber and the <moreflow-video> Web Component.

export function percentOf(seconds: number, duration: number): number {
  return duration > 0 ? Math.min(100, Math.max(0, (seconds / duration) * 100)) : 0;
}

/** Keeps a tooltip of `width` px centered on `x` but fully inside a track of `trackWidth` px. */
export function clampTooltipLeft(x: number, width: number, trackWidth: number): number {
  if (trackWidth <= width) return trackWidth / 2;
  return Math.min(trackWidth - width / 2, Math.max(width / 2, x));
}
