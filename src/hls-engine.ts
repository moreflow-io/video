// HLS engine selection and bounded hls.js fatal-error recovery.
// hls.js is preferred whenever MSE is available (Android Chrome and Samsung
// Internet misreport or stall on native HLS); Apple Safari (iOS/iPadOS/macOS)
// keeps its native HLS pipeline, which is the most reliable engine there.

export type HlsLevelLike = {
  height?: number;
  width?: number;
  bitrate?: number;
};

export type HlsInstanceLike = {
  levels?: HlsLevelLike[];
  currentLevel: number;
  loadSource: (url: string) => void;
  attachMedia: (media: HTMLVideoElement) => void;
  startLoad: (startPosition?: number) => void;
  recoverMediaError: () => void;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  destroy: () => void;
};

export type HlsConstructorLike = {
  new (config?: Record<string, unknown>): HlsInstanceLike;
  isSupported: () => boolean;
  Events: {
    MANIFEST_PARSED: string;
    LEVEL_SWITCHED: string;
    ERROR: string;
    FRAG_LOADED?: string;
  };
  ErrorTypes?: {
    NETWORK_ERROR: string;
    MEDIA_ERROR: string;
  };
};

let hlsModulePromise: Promise<HlsConstructorLike | null> | null = null;
let importHls: () => Promise<unknown> = () => import('hls.js');

/** Replaces how hls.js is loaded; the script-tag build has no bundler to resolve the package. */
export function setHlsImporter(importer: () => Promise<unknown>): void {
  importHls = importer;
  hlsModulePromise = null;
}

export function loadHlsConstructor(): Promise<HlsConstructorLike | null> {
  if (!hlsModulePromise) {
    hlsModulePromise = importHls()
      .then((mod) => {
        const candidate = (mod && Reflect.get(mod, 'default')) ?? mod;
        return typeof candidate === 'function' && typeof Reflect.get(candidate, 'isSupported') === 'function'
          ? (candidate as HlsConstructorLike)
          : null;
      })
      .catch(() => {
        // The next play tries again: a dropped connection must not disable the player for the whole visit.
        hlsModulePromise = null;
        return null;
      });
  }
  return hlsModulePromise;
}

export function canPlayNativeHls(video?: Pick<HTMLVideoElement, 'canPlayType'> | null): boolean {
  if (!video || typeof video.canPlayType !== 'function') return false;
  return video.canPlayType('application/vnd.apple.mpegurl') !== '' || video.canPlayType('application/x-mpegURL') !== '';
}

type NavigatorLike = { userAgent?: string; maxTouchPoints?: number } | undefined;

/** True for Apple Safari/WebKit (iOS, iPadOS, macOS) — not Chromium, Firefox, Android, or Samsung Internet. */
export function isAppleSafari(nav: NavigatorLike = typeof navigator === 'undefined' ? undefined : navigator): boolean {
  const ua = nav?.userAgent ?? '';
  if (!ua) return false;
  if (/Android|SamsungBrowser/i.test(ua)) return false;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  if (/Macintosh/.test(ua) && (nav?.maxTouchPoints ?? 0) > 1) return true;
  return /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);
}

/** Whether native HLS should win without loading hls.js at all. */
export function prefersNativeHls(video: Pick<HTMLVideoElement, 'canPlayType'> | null, nav?: NavigatorLike): boolean {
  return canPlayNativeHls(video) && isAppleSafari(nav);
}

export type HlsEngine = 'hls.js' | 'native';

export function selectHlsEngine(
  video: Pick<HTMLVideoElement, 'canPlayType'>,
  HlsCtor: Pick<HlsConstructorLike, 'isSupported'> | null,
  nav?: NavigatorLike
): HlsEngine {
  if (prefersNativeHls(video, nav)) return 'native';
  if (HlsCtor?.isSupported()) return 'hls.js';
  return 'native';
}

export const MAX_NETWORK_RECOVERIES = 3;
export const MAX_MEDIA_RECOVERIES = 2;

type HlsErrorData = { fatal?: boolean; type?: string };

/**
 * Attaches a bounded recovery handler to hls.js fatal errors: network errors
 * restart loading, media errors call recoverMediaError, each up to a limit.
 * `onUnrecoverable` fires once when recovery gives up.
 */
export function attachHlsRecovery(
  hls: HlsInstanceLike,
  HlsCtor: HlsConstructorLike,
  onUnrecoverable: () => void
): void {
  let networkAttempts = 0;
  let mediaAttempts = 0;
  let gaveUp = false;
  const networkType = HlsCtor.ErrorTypes?.NETWORK_ERROR ?? 'networkError';
  const mediaType = HlsCtor.ErrorTypes?.MEDIA_ERROR ?? 'mediaError';

  if (HlsCtor.Events.FRAG_LOADED) {
    hls.on(HlsCtor.Events.FRAG_LOADED, () => {
      networkAttempts = 0;
    });
  }

  hls.on(HlsCtor.Events.ERROR, (_event: unknown, raw: unknown) => {
    if (gaveUp || !raw || typeof raw !== 'object') return;
    const data = raw as HlsErrorData;
    if (!data.fatal) return;
    if (data.type === networkType && networkAttempts < MAX_NETWORK_RECOVERIES) {
      networkAttempts += 1;
      hls.startLoad();
      return;
    }
    if (data.type === mediaType && mediaAttempts < MAX_MEDIA_RECOVERIES) {
      mediaAttempts += 1;
      hls.recoverMediaError();
      return;
    }
    gaveUp = true;
    onUnrecoverable();
  });
}
