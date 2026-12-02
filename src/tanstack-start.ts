import { buildVideoObjectJsonLd, formatIso8601Duration } from './json-ld';
import { loadVideoManifest, loadVideoTranscript } from './manifest';
import type {
  FetchLike,
  MoreflowPreloadLink,
  PublicVideoManifest,
  VideoObjectJsonLd,
  VideoTranscriptDocument
} from './types';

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

export async function loadMoreflowVideo(options: LoadMoreflowVideoOptions): Promise<LoadedMoreflowVideo> {
  const manifest = await loadVideoManifest({
    videoId: options.videoId,
    mediaBaseUrl: options.mediaBaseUrl,
    fetch: options.fetch
  });

  let transcript: VideoTranscriptDocument | null = null;
  const shouldLoadTranscript = options.includeTranscript ?? true;
  if (shouldLoadTranscript && manifest.transcriptUrl) {
    try {
      transcript = await loadVideoTranscript(manifest.transcriptUrl, options.fetch);
    } catch {
      transcript = null;
    }
  }

  const preloadLinks: MoreflowPreloadLink[] = [
    {
      rel: 'preload',
      as: 'image',
      href: manifest.posterUrl,
      type: 'image/webp'
    }
  ];

  const jsonLd = buildVideoObjectJsonLd(manifest, {
    transcript,
    description: options.description,
    embedUrl: options.embedUrl
  });

  return {
    manifest,
    transcript,
    preloadLinks,
    jsonLd
  };
}

export { buildVideoObjectJsonLd, formatIso8601Duration };
export type {
  MoreflowPreloadLink,
  PublicVideoManifest,
  VideoObjectJsonLd,
  VideoTranscriptDocument
};
