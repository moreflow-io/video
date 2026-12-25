import type {
  FetchLike,
  HostedVideoPlayerConfig,
  PublicVideoManifest,
  ResolvedVideoControlToggles,
  ResolvedVideoPlayerConfig,
  VideoTranscriptDocument,
} from './types';

export const DEFAULT_MEDIA_BASE_URL = 'https://media.moreflow.io';
export const DEFAULT_ACCENT_COLOR = '#2563eb';
export const DEFAULT_ASPECT_RATIO = '16 / 9';

const CSS_HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/u;

export function sanitizeAccentColor(color?: string | null): string {
  if (typeof color !== 'string') return DEFAULT_ACCENT_COLOR;
  const trimmed = color.trim();
  return CSS_HEX_COLOR_PATTERN.test(trimmed) ? trimmed : DEFAULT_ACCENT_COLOR;
}

export function isSafeHttpUrl(url?: string | null): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const DEFAULT_CONTROL_TOGGLES: ResolvedVideoControlToggles = {
  play: true,
  volume: true,
  speed: true,
  quality: true,
  captions: true,
  chapters: true,
  // Sales videos keep the chrome focused: PiP is opt-in.
  pip: false,
  fullscreen: true,
};

export function normalizeMediaBaseUrl(mediaBaseUrl?: string): string {
  const trimmed = (mediaBaseUrl ?? DEFAULT_MEDIA_BASE_URL).trim();
  return (trimmed || DEFAULT_MEDIA_BASE_URL).replace(/\/+$/u, '');
}

export function buildVideoManifestUrl(videoId: string, mediaBaseUrl?: string): string {
  const base = normalizeMediaBaseUrl(mediaBaseUrl);
  const url = `${base}/v/${encodeURIComponent(videoId)}/manifest.json`;
  // The base is caller-supplied (embed attribute, prop), so refuse a non-http(s) scheme before any fetch.
  if (!isSafeHttpUrl(url)) {
    throw new Error('A moreflow video mediaBaseUrl must be an absolute http(s) URL.');
  }
  return url;
}

/** Optional asset URLs land in `src`/`href` attributes, so a non-http(s) value is dropped instead of rendered. */
function sanitizeManifestAssetUrls(manifest: PublicVideoManifest): PublicVideoManifest {
  const safe = (url: string) => (isSafeHttpUrl(url) ? url : '');
  return {
    ...manifest,
    posterUrl: safe(manifest.posterUrl),
    previewUrl: safe(manifest.previewUrl),
    storyboardUrl: safe(manifest.storyboardUrl),
    storyboardVttUrl: safe(manifest.storyboardVttUrl),
    transcriptUrl: isSafeHttpUrl(manifest.transcriptUrl) ? manifest.transcriptUrl : null,
  };
}

export type LoadVideoManifestOptions = {
  videoId: string;
  mediaBaseUrl?: string | undefined;
  fetch?: FetchLike | undefined;
  signal?: AbortSignal | undefined;
};

export async function loadVideoManifest(options: LoadVideoManifestOptions): Promise<PublicVideoManifest> {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch is required to load a moreflow video manifest.');
  }
  const url = buildVideoManifestUrl(options.videoId, options.mediaBaseUrl);
  const response = await fetchImpl(url, {
    headers: { accept: 'application/json' },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  if (!response.ok) {
    throw new Error(`Failed to load moreflow video manifest (${response.status}) from ${url}.`);
  }
  const data = (await response.json()) as PublicVideoManifest;
  if (!data || data.version !== 1 || !isSafeHttpUrl(data.hlsUrl)) {
    throw new Error(`Invalid moreflow video manifest returned from ${url}.`);
  }
  return sanitizeManifestAssetUrls(data);
}

export type LoadVideoTranscriptOptions = {
  fetch?: FetchLike | undefined;
  signal?: AbortSignal | undefined;
};

export async function loadVideoTranscript(
  transcriptUrl: string,
  options: LoadVideoTranscriptOptions = {}
): Promise<VideoTranscriptDocument> {
  if (!isSafeHttpUrl(transcriptUrl)) {
    throw new Error('A moreflow video transcript URL must be an absolute http(s) URL.');
  }
  const fetchImpl = options.fetch ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch is required to load a moreflow video transcript.');
  }
  const response = await fetchImpl(transcriptUrl, {
    headers: { accept: 'application/json' },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  if (!response.ok) {
    throw new Error(`Failed to load moreflow video transcript (${response.status}) from ${transcriptUrl}.`);
  }
  const data = (await response.json()) as VideoTranscriptDocument;
  if (!data || data.version !== 1 || !Array.isArray(data.segments)) {
    throw new Error(`Invalid moreflow video transcript returned from ${transcriptUrl}.`);
  }
  return data;
}

export function resolvePlayerConfig(
  manifestConfig?: HostedVideoPlayerConfig | null,
  overrideConfig?: HostedVideoPlayerConfig | null
): ResolvedVideoPlayerConfig {
  const controlToggles: ResolvedVideoControlToggles = {
    play: overrideConfig?.controlToggles?.play ?? manifestConfig?.controlToggles?.play ?? DEFAULT_CONTROL_TOGGLES.play,
    volume:
      overrideConfig?.controlToggles?.volume ??
      manifestConfig?.controlToggles?.volume ??
      DEFAULT_CONTROL_TOGGLES.volume,
    speed:
      overrideConfig?.controlToggles?.speed ?? manifestConfig?.controlToggles?.speed ?? DEFAULT_CONTROL_TOGGLES.speed,
    quality:
      overrideConfig?.controlToggles?.quality ??
      manifestConfig?.controlToggles?.quality ??
      DEFAULT_CONTROL_TOGGLES.quality,
    captions:
      overrideConfig?.controlToggles?.captions ??
      manifestConfig?.controlToggles?.captions ??
      DEFAULT_CONTROL_TOGGLES.captions,
    chapters:
      overrideConfig?.controlToggles?.chapters ??
      manifestConfig?.controlToggles?.chapters ??
      DEFAULT_CONTROL_TOGGLES.chapters,
    pip: overrideConfig?.controlToggles?.pip ?? manifestConfig?.controlToggles?.pip ?? DEFAULT_CONTROL_TOGGLES.pip,
    fullscreen:
      overrideConfig?.controlToggles?.fullscreen ??
      manifestConfig?.controlToggles?.fullscreen ??
      DEFAULT_CONTROL_TOGGLES.fullscreen,
  };

  const posterMode = overrideConfig?.posterMode ?? manifestConfig?.posterMode ?? 'static';
  const heroUnmuteMode = overrideConfig?.heroUnmuteMode ?? manifestConfig?.heroUnmuteMode ?? posterMode === 'hero';
  const autoplay = overrideConfig?.autoplay ?? manifestConfig?.autoplay ?? (posterMode === 'hero' || heroUnmuteMode);
  const muted = overrideConfig?.muted ?? manifestConfig?.muted ?? (autoplay || heroUnmuteMode);
  const loop = overrideConfig?.loop ?? manifestConfig?.loop ?? heroUnmuteMode;

  const endCta = overrideConfig?.endCta !== undefined ? overrideConfig.endCta : (manifestConfig?.endCta ?? null);

  return {
    accentColor: sanitizeAccentColor(overrideConfig?.accentColor ?? manifestConfig?.accentColor),
    playButtonStyle: overrideConfig?.playButtonStyle ?? manifestConfig?.playButtonStyle ?? 'circle',
    posterMode,
    heroUnmuteMode,
    autoplay,
    loop,
    muted,
    controls: overrideConfig?.controls ?? manifestConfig?.controls ?? true,
    controlToggles,
    showTitle: overrideConfig?.showTitle ?? manifestConfig?.showTitle ?? false,
    showChapters: overrideConfig?.showChapters ?? manifestConfig?.showChapters ?? true,
    showTranscript: overrideConfig?.showTranscript ?? manifestConfig?.showTranscript ?? false,
    endCta,
  };
}

export function parseAspectRatioCss(aspectRatio?: string | null): string {
  if (!aspectRatio) return DEFAULT_ASPECT_RATIO;
  const match = /^\s*(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)\s*$/u.exec(aspectRatio);
  if (!match) return DEFAULT_ASPECT_RATIO;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return DEFAULT_ASPECT_RATIO;
  }
  return `${width} / ${height}`;
}
