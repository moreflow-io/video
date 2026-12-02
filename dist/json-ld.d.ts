import type { PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument } from './types';
export declare function formatIso8601Duration(seconds: number): string;
export type BuildVideoObjectJsonLdOptions = {
    transcript?: VideoTranscriptDocument | null | undefined;
    description?: string | undefined;
    embedUrl?: string | undefined;
};
export declare function buildVideoObjectJsonLd(manifest: PublicVideoManifest, options?: BuildVideoObjectJsonLdOptions): VideoObjectJsonLd;
