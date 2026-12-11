import type { FetchLike, HostedVideoPlayerConfig, PublicVideoManifest, ResolvedVideoPlayerConfig, VideoTranscriptDocument } from './types';
export declare const DEFAULT_MEDIA_BASE_URL = "https://media.moreflow.io";
export declare const DEFAULT_ACCENT_COLOR = "#2563eb";
export declare const DEFAULT_ASPECT_RATIO = "16 / 9";
export declare function sanitizeAccentColor(color?: string | null): string;
export declare function isSafeHttpUrl(url?: string | null): url is string;
export declare function normalizeMediaBaseUrl(mediaBaseUrl?: string): string;
export declare function buildVideoManifestUrl(videoId: string, mediaBaseUrl?: string): string;
export type LoadVideoManifestOptions = {
    videoId: string;
    mediaBaseUrl?: string | undefined;
    fetch?: FetchLike | undefined;
    signal?: AbortSignal | undefined;
};
export declare function loadVideoManifest(options: LoadVideoManifestOptions): Promise<PublicVideoManifest>;
export type LoadVideoTranscriptOptions = {
    fetch?: FetchLike | undefined;
    signal?: AbortSignal | undefined;
};
export declare function loadVideoTranscript(transcriptUrl: string, options?: LoadVideoTranscriptOptions): Promise<VideoTranscriptDocument>;
export declare function resolvePlayerConfig(manifestConfig?: HostedVideoPlayerConfig | null, overrideConfig?: HostedVideoPlayerConfig | null): ResolvedVideoPlayerConfig;
export declare function parseAspectRatioCss(aspectRatio?: string | null): string;
