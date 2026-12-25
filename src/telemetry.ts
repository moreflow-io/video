import type {
  VideoCtaClickEvent,
  VideoEngagementEvent,
  VideoImpressionEvent,
  VideoMilestone,
  VideoMilestoneEvent,
  VideoPlayEvent,
  VideoTelemetryEvent,
} from './types';

export type MoreflowAnalyticsTrackFn = (name: string, properties?: Record<string, string | number | boolean>) => void;

/** The `window.moreflowAnalytics` global from `@moreflow/analytics` (`/_mf/a.js`): either the loaded tracker or the pre-load stub with its `q` command queue. */
type MoreflowAnalyticsGlobal = {
  track?: MoreflowAnalyticsTrackFn | undefined;
  q?: unknown[][] | undefined;
};

type MoreflowWindowGlobal = Window & {
  moreflowAnalytics?: MoreflowAnalyticsGlobal | undefined;
};

/** Sends an event to `window.moreflowAnalytics`, queueing it on `q` until the tracker loads. Returns whether it was accepted. */
function sendToMoreflowAnalytics(event: VideoTelemetryEvent): boolean {
  if (typeof window === 'undefined') return false;
  const tracker = (window as MoreflowWindowGlobal).moreflowAnalytics;
  if (!tracker) return false;
  if (typeof tracker.track === 'function') {
    // A host page's tracker must never break playback; a throwing tracker counts as not accepted.
    try {
      tracker.track.call(tracker, event.name, event.properties);
      return true;
    } catch {
      return false;
    }
  }
  if (Array.isArray(tracker.q)) {
    tracker.q.push(['track', event.name, event.properties]);
    return true;
  }
  return false;
}

export type VideoTelemetryOptions = {
  videoId: string;
  track?: MoreflowAnalyticsTrackFn | undefined;
  onEvent?: ((event: VideoTelemetryEvent) => void) | undefined;
  onMilestone?: ((milestone: VideoMilestone) => void) | undefined;
  beaconUrl?: string | undefined;
  flushIntervalMs?: number | undefined;
  attachLifecycleListeners?: boolean | undefined;
  now?: (() => number) | undefined;
  createViewId?: (() => string) | undefined;
};

export type VideoTelemetryController = {
  readonly viewId: string;
  recordImpression: (inViewport: boolean) => void;
  recordPlay: (mutedAutoplay: boolean) => void;
  recordProgress: (currentTime: number, duration: number, isPlaying?: boolean) => void;
  recordPause: (currentTime: number, duration: number) => void;
  recordSeek: (fromTime: number, toTime: number, duration: number) => void;
  recordEnded: (duration: number) => void;
  recordCtaClick: (ctaId: string) => void;
  flushEngagement: () => void;
  resetView: () => void;
  destroy: () => void;
};

const MILESTONES: readonly VideoMilestone[] = [25, 50, 75, 100];
const DEFAULT_FLUSH_INTERVAL_MS = 15_000;
const BUCKET_COUNT = 20;

function defaultCreateViewId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `mfv_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
}

export function bitmapToBucketsString(bitmap: number): string {
  const indices: number[] = [];
  for (let i = 0; i < BUCKET_COUNT; i += 1) {
    if ((bitmap & (1 << i)) !== 0) {
      indices.push(i);
    }
  }
  return indices.join(',');
}

export function percentToBucketIndex(percent: number): number {
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  if (percent >= 100) return BUCKET_COUNT - 1;
  return Math.min(BUCKET_COUNT - 1, Math.max(0, Math.floor(percent / 5)));
}

export function createVideoTelemetryController(options: VideoTelemetryOptions): VideoTelemetryController {
  const now = options.now ?? (() => Date.now());
  const createViewId = options.createViewId ?? defaultCreateViewId;
  const flushIntervalMs = options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS;

  let viewId = createViewId();
  let impressionEmbedSent = false;
  let impressionViewportSent = false;
  let playSent = false;
  let emittedMilestones = new Set<VideoMilestone>();
  let bucketBitmap = 0;
  let dirtyBuckets = false;
  let maxPercent = 0;
  let lastDurationSeconds = 0;
  let watchSecondsDelta = 0;
  let lastTickAtMs: number | null = null;
  let lastFlushAtMs: number | null = null;
  let destroyed = false;

  const emit = (event: VideoTelemetryEvent): void => {
    if (destroyed) return;
    options.onEvent?.(event);

    if (typeof options.track === 'function') {
      options.track(event.name, event.properties);
      return;
    }
    if (sendToMoreflowAnalytics(event)) return;

    if (options.beaconUrl && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const payload = new Blob([JSON.stringify(event)], { type: 'application/json' });
        navigator.sendBeacon(options.beaconUrl, payload);
      } catch {
        // Ignore beacon failures in restricted environments.
      }
    }
  };

  const recordImpression = (inViewport: boolean): void => {
    const wasEmbedAlreadySent = impressionEmbedSent;
    if (inViewport) {
      if (impressionViewportSent) return;
      impressionViewportSent = true;
      impressionEmbedSent = true;
    } else {
      if (impressionEmbedSent) return;
      impressionEmbedSent = true;
    }
    const event: VideoImpressionEvent = {
      name: 'video_impression',
      properties: {
        video_id: options.videoId,
        embed_loaded: !wasEmbedAlreadySent,
        in_viewport: inViewport,
      },
    };
    emit(event);
  };

  const recordPlay = (mutedAutoplay: boolean): void => {
    lastTickAtMs = now();
    if (lastFlushAtMs === null) {
      lastFlushAtMs = lastTickAtMs;
    }
    if (playSent) return;
    playSent = true;
    const event: VideoPlayEvent = {
      name: 'video_play',
      properties: {
        video_id: options.videoId,
        view_id: viewId,
        muted_autoplay: mutedAutoplay,
      },
    };
    emit(event);
  };

  const checkMilestones = (percent: number): void => {
    for (const milestone of MILESTONES) {
      if (percent >= milestone && !emittedMilestones.has(milestone)) {
        emittedMilestones.add(milestone);
        const event: VideoMilestoneEvent = {
          name: 'video_milestone',
          properties: {
            video_id: options.videoId,
            view_id: viewId,
            milestone,
          },
        };
        emit(event);
        options.onMilestone?.(milestone);
      }
    }
  };

  const flushEngagement = (): void => {
    const roundedDelta = Math.round(watchSecondsDelta * 100) / 100;
    if (roundedDelta <= 0 && !dirtyBuckets) {
      lastFlushAtMs = now();
      return;
    }
    const event: VideoEngagementEvent = {
      name: 'video_engagement',
      properties: {
        video_id: options.videoId,
        view_id: viewId,
        watch_seconds_delta: roundedDelta,
        duration_seconds: Math.round(lastDurationSeconds * 100) / 100,
        max_percent: Math.round(maxPercent * 10) / 10,
        buckets: bitmapToBucketsString(bucketBitmap),
      },
    };
    watchSecondsDelta = 0;
    dirtyBuckets = false;
    lastFlushAtMs = now();
    emit(event);
  };

  const accumulateWatchTime = (isPlaying: boolean): void => {
    const currentMs = now();
    if (isPlaying && lastTickAtMs !== null) {
      const deltaSeconds = Math.max(0, (currentMs - lastTickAtMs) / 1000);
      // Cap single-tick delta to guard against backgrounded-tab timer jumps.
      watchSecondsDelta += Math.min(deltaSeconds, 5);
    }
    lastTickAtMs = isPlaying ? currentMs : null;
  };

  const recordProgress = (currentTime: number, duration: number, isPlaying = true): void => {
    accumulateWatchTime(isPlaying);
    if (Number.isFinite(duration) && duration > 0) {
      lastDurationSeconds = duration;
      const clampedTime = Math.max(0, Math.min(duration, currentTime));
      const percent = Math.min(100, Math.max(0, (clampedTime / duration) * 100));
      if (percent > maxPercent) {
        maxPercent = percent;
      }
      const bucketIndex = percentToBucketIndex(percent);
      const mask = 1 << bucketIndex;
      if ((bucketBitmap & mask) === 0) {
        bucketBitmap |= mask;
        dirtyBuckets = true;
      }
      checkMilestones(percent);
    }

    const currentMs = now();
    if (lastFlushAtMs !== null && currentMs - lastFlushAtMs >= flushIntervalMs) {
      flushEngagement();
    }
  };

  const recordPause = (currentTime: number, duration: number): void => {
    recordProgress(currentTime, duration, false);
    flushEngagement();
  };

  const recordSeek = (fromTime: number, toTime: number, duration: number): void => {
    if (Number.isFinite(duration) && duration > 0) {
      lastDurationSeconds = duration;
      const fromPercent = Math.min(100, Math.max(0, (fromTime / duration) * 100));
      if (fromPercent > maxPercent) maxPercent = fromPercent;
    }
    lastTickAtMs = null;
    flushEngagement();
    if (Number.isFinite(duration) && duration > 0) {
      const toPercent = Math.min(100, Math.max(0, (toTime / duration) * 100));
      if (toPercent > maxPercent) maxPercent = toPercent;
    }
  };

  const recordEnded = (duration: number): void => {
    recordProgress(duration, duration, false);
    checkMilestones(100);
    flushEngagement();
  };

  const recordCtaClick = (ctaId: string): void => {
    const event: VideoCtaClickEvent = {
      name: 'video_cta_click',
      properties: {
        video_id: options.videoId,
        view_id: viewId,
        cta_id: ctaId,
      },
    };
    emit(event);
  };

  const resetView = (): void => {
    flushEngagement();
    viewId = createViewId();
    playSent = false;
    emittedMilestones = new Set<VideoMilestone>();
    bucketBitmap = 0;
    dirtyBuckets = false;
    maxPercent = 0;
    watchSecondsDelta = 0;
    lastTickAtMs = null;
    lastFlushAtMs = null;
  };

  const handlePageHide = (): void => {
    flushEngagement();
  };

  const handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      flushEngagement();
    }
  };

  const attachLifecycle = options.attachLifecycleListeners ?? true;
  if (attachLifecycle && typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide);
  }
  if (attachLifecycle && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  const destroy = (): void => {
    if (destroyed) return;
    flushEngagement();
    destroyed = true;
    if (attachLifecycle && typeof window !== 'undefined') {
      window.removeEventListener('pagehide', handlePageHide);
    }
    if (attachLifecycle && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };

  return {
    get viewId() {
      return viewId;
    },
    recordImpression,
    recordPlay,
    recordProgress,
    recordPause,
    recordSeek,
    recordEnded,
    recordCtaClick,
    flushEngagement,
    resetView,
    destroy,
  };
}
