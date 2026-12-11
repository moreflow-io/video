type NetworkInformationLike = {
  saveData?: boolean | undefined;
  effectiveType?: string | undefined;
};

const SLOW_EFFECTIVE_TYPES = new Set(['slow-2g', '2g', '3g']);

/** Safety cap after `window.load` so a stalled poster never blocks the preview indefinitely. */
const POSTER_SETTLE_TIMEOUT_MS = 4_000;

/**
 * Skips the decorative animated preview clip when the viewer prefers reduced motion,
 * has Save-Data enabled, or is on a slow cellular link (`slow-2g`, `2g`, `3g`).
 */
export function shouldSkipAnimatedPreview(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  const conn = (navigator as { connection?: NetworkInformationLike }).connection;
  if (conn?.saveData) return true;
  if (typeof conn?.effectiveType === 'string' && SLOW_EFFECTIVE_TYPES.has(conn.effectiveType)) {
    return true;
  }
  return false;
}

/**
 * Defers mounting the decorative `preview.mp4` until after `window.load`, the poster `<img>`
 * (if present) has settled, and an idle slice passes, so it never competes with the poster or LCP.
 */
export function scheduleAnimatedPreviewMount(
  getPosterImage: () => HTMLImageElement | null,
  onReady: () => void
): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  let cancelled = false;
  let cancelCurrent: (() => void) | null = null;

  const scheduleIdle = () => {
    if (cancelled) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(
        () => {
          if (!cancelled) onReady();
        },
        { timeout: 1_500 }
      );
      cancelCurrent = () => win.cancelIdleCallback?.(id);
    } else {
      const id = window.setTimeout(() => {
        if (!cancelled) onReady();
      }, 0);
      cancelCurrent = () => window.clearTimeout(id);
    }
  };

  const waitForPoster = () => {
    if (cancelled) return;
    const poster = getPosterImage();
    if (!poster || poster.complete) {
      scheduleIdle();
      return;
    }
    let settled = false;
    let fallbackTimer: number | null = null;
    const finish = () => {
      if (settled || cancelled) return;
      settled = true;
      poster.removeEventListener('load', finish);
      poster.removeEventListener('error', finish);
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      scheduleIdle();
    };
    poster.addEventListener('load', finish, { once: true });
    poster.addEventListener('error', finish, { once: true });
    fallbackTimer = window.setTimeout(finish, POSTER_SETTLE_TIMEOUT_MS);
    cancelCurrent = () => {
      settled = true;
      poster.removeEventListener('load', finish);
      poster.removeEventListener('error', finish);
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };
  };

  if (document.readyState === 'complete') {
    waitForPoster();
  } else {
    const onLoad = () => {
      cancelCurrent = null;
      waitForPoster();
    };
    window.addEventListener('load', onLoad, { once: true });
    cancelCurrent = () => window.removeEventListener('load', onLoad);
  }

  return () => {
    cancelled = true;
    cancelCurrent?.();
    cancelCurrent = null;
  };
}
