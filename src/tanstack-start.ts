import { buildVideoObjectJsonLd, formatIso8601Duration } from './json-ld';
import { loadVideoManifest, loadVideoTranscript } from './manifest';
import type {
  FetchLike,
  MoreflowPreloadLink,
  MoreflowVideoPosterFetchPriority,
  PublicVideoManifest,
  VideoObjectJsonLd,
  VideoTranscriptDocument,
} from './types';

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

export async function loadMoreflowVideo(options: LoadMoreflowVideoOptions): Promise<LoadedMoreflowVideo> {
  const manifest = await loadVideoManifest({
    videoId: options.videoId,
    mediaBaseUrl: options.mediaBaseUrl,
    fetch: options.fetch,
    signal: options.signal,
  });

  let transcript: VideoTranscriptDocument | null = null;
  const shouldLoadTranscript = options.includeTranscript ?? true;
  if (shouldLoadTranscript && manifest.transcriptUrl) {
    try {
      transcript = await loadVideoTranscript(manifest.transcriptUrl, { fetch: options.fetch, signal: options.signal });
    } catch (error) {
      // A missing transcript is optional, but a cancelled load must not resolve as if it succeeded.
      if (options.signal?.aborted) throw error;
      transcript = null;
    }
  }

  const preloadLinks: MoreflowPreloadLink[] = manifest.posterUrl
    ? [
        {
          rel: 'preload',
          as: 'image',
          href: manifest.posterUrl,
          type: 'image/webp',
          ...(options.posterFetchPriority ? { fetchPriority: options.posterFetchPriority } : {}),
        },
      ]
    : [];

  const jsonLd = buildVideoObjectJsonLd(manifest, {
    transcript,
    description: options.description,
    embedUrl: options.embedUrl,
  });

  return {
    manifest,
    transcript,
    preloadLinks,
    jsonLd,
  };
}

export type {
  MoreflowPreloadLink,
  MoreflowVideoPosterFetchPriority,
  PublicVideoManifest,
  VideoObjectJsonLd,
  VideoTranscriptDocument,
};
export { buildVideoObjectJsonLd, formatIso8601Duration };
