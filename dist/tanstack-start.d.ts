import { buildVideoObjectJsonLd, formatIso8601Duration } from './json-ld';
import type { FetchLike, MoreflowPreloadLink, PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument } from './types';
export type LoadMoreflowVideoOptions = {
    videoId: string;
    mediaBaseUrl?: string | undefined;
    includeTranscript?: boolean | undefined;
    description?: string | undefined;
    embedUrl?: string | undefined;
    fetch?: FetchLike | undefined;
};
export type LoadedMoreflowVideo = {
    manifest: PublicVideoManifest;
    transcript: VideoTranscriptDocument | null;
    preloadLinks: MoreflowPreloadLink[];
    jsonLd: VideoObjectJsonLd;
};
export declare function loadMoreflowVideo(options: LoadMoreflowVideoOptions): Promise<LoadedMoreflowVideo>;
export { buildVideoObjectJsonLd, formatIso8601Duration };
export type { MoreflowPreloadLink, PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument };
