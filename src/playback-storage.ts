// Resume position per video in localStorage. Every access is guarded: Safari private mode, blocked
// site data, or a full quota (Samsung Internet) make storage throw, and the player then simply starts at 0:00.

const KEY_PREFIX = 'moreflow-video:position:';
/** Positions at or past this fraction of the duration count as "watched" and are cleared. */
export const RESUME_CLEAR_FRACTION = 0.95;
/** Minimum interval between writes during playback. */
export const RESUME_WRITE_INTERVAL_MS = 5000;
/** Positions under this are not worth resuming. */
const MIN_RESUME_SECONDS = 3;

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function keyFor(videoId: string): string {
  return `${KEY_PREFIX}${videoId}`;
}

export function readPlaybackPosition(videoId: string): number | null {
  try {
    const raw = storage()?.getItem(keyFor(videoId));
    if (raw == null) return null;
    const seconds = Number(raw);
    return Number.isFinite(seconds) && seconds >= MIN_RESUME_SECONDS ? seconds : null;
  } catch {
    return null;
  }
}

export function clearPlaybackPosition(videoId: string): void {
  try {
    storage()?.removeItem(keyFor(videoId));
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

/** Saves the position, or clears it once the viewer has watched at least 95%. */
export function writePlaybackPosition(videoId: string, seconds: number, durationSeconds: number): void {
  if (!Number.isFinite(seconds) || seconds < 0) return;
  if (durationSeconds > 0 && seconds >= durationSeconds * RESUME_CLEAR_FRACTION) {
    clearPlaybackPosition(videoId);
    return;
  }
  if (seconds < MIN_RESUME_SECONDS) return;
  try {
    storage()?.setItem(keyFor(videoId), String(Math.floor(seconds)));
  } catch {
    // Quota exceeded or storage blocked: resume is best-effort.
  }
}

/** Throttled writer for timeupdate events; `flush` writes immediately (pause, page hide). */
export function createPlaybackPositionWriter(
  videoId: string,
  now: () => number = () => Date.now()
): {
  update: (seconds: number, durationSeconds: number) => void;
  flush: (seconds: number, durationSeconds: number) => void;
} {
  let lastWriteAt = Number.NEGATIVE_INFINITY;
  return {
    update(seconds, durationSeconds) {
      const watched = durationSeconds > 0 && seconds >= durationSeconds * RESUME_CLEAR_FRACTION;
      if (!watched && now() - lastWriteAt < RESUME_WRITE_INTERVAL_MS) return;
      lastWriteAt = now();
      writePlaybackPosition(videoId, seconds, durationSeconds);
    },
    flush(seconds, durationSeconds) {
      lastWriteAt = now();
      writePlaybackPosition(videoId, seconds, durationSeconds);
    },
  };
}
