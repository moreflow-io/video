import { buildVideoObjectJsonLd, formatIso8601Duration } from './json-ld';
import type { FetchLike, MoreflowPreloadLink, MoreflowVideoPosterFetchPriority, PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument } from './types';
export type LoadMoreflowVideoOptions = {
    videoId: string;
    mediaBaseUrl?: string | undefined;
    includeTranscript?: boolean | undefined;
    description?: string | undefined;
    embedUrl?: string | undefined;
    /** Optional `fetchPriority` hint on the returned poster `<link rel="preload">` (e.g. `'high'` for hero LCP). */
    posterFetchPriority?: MoreflowVideoPosterFetchPriority | undefined;
    fetch?: FetchLike | undefined;
    /** Aborts the manifest and transcript requests, e.g. when a route loader is cancelled. */
    signal?: AbortSignal | undefined;
};
export type LoadedMoreflowVideo = {
    manifest: PublicVideoManifest;
    transcript: VideoTranscriptDocument | null;
    preloadLinks: MoreflowPreloadLink[];
    jsonLd: VideoObjectJsonLd;
};
export declare function loadMoreflowVideo(options: LoadMoreflowVideoOptions): Promise<LoadedMoreflowVideo>;
export type { MoreflowPreloadLink, MoreflowVideoPosterFetchPriority, PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument, };
export { buildVideoObjectJsonLd, formatIso8601Duration };
