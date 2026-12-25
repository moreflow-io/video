import type { PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument } from './types';

export function formatIso8601Duration(seconds: number): string {
  const totalSeconds = Math.max(0, Math.round(seconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const parts: string[] = ['PT'];
  if (hours > 0) parts.push(`${hours}H`);
  if (minutes > 0) parts.push(`${minutes}M`);
  if (secs > 0 || (hours === 0 && minutes === 0)) parts.push(`${secs}S`);
  return parts.join('');
}

export type BuildVideoObjectJsonLdOptions = {
  transcript?: VideoTranscriptDocument | null | undefined;
  description?: string | undefined;
  embedUrl?: string | undefined;
};

export function buildVideoObjectJsonLd(
  manifest: PublicVideoManifest,
  options: BuildVideoObjectJsonLdOptions = {}
): VideoObjectJsonLd {
  const jsonLd: VideoObjectJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: manifest.title ?? manifest.publicKey,
    thumbnailUrl: [manifest.posterUrl],
    contentUrl: manifest.hlsUrl,
    uploadDate: manifest.updatedAt,
  };

  if (
    typeof manifest.durationSeconds === 'number' &&
    Number.isFinite(manifest.durationSeconds) &&
    manifest.durationSeconds > 0
  ) {
    jsonLd.duration = formatIso8601Duration(manifest.durationSeconds);
  }
  if (options.description) {
    jsonLd.description = options.description;
  }
  if (options.embedUrl) {
    jsonLd.embedUrl = options.embedUrl;
  }
  if (options.transcript?.fullText) {
    jsonLd.transcript = options.transcript.fullText;
  }

  return jsonLd;
}
