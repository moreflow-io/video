import { describe, expect, it, vi } from 'vitest';
import { loadMoreflowVideo } from './tanstack-start';
import type { PublicVideoManifest, VideoTranscriptDocument } from './types';

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_ssr_1',
  revision: 1,
  title: 'SSR Demo Video',
  durationSeconds: 90,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/master.m3u8',
  posterUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/poster.webp',
  previewUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/preview.mp4',
  storyboardUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/storyboard.webp',
  storyboardVttUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/storyboard.vtt',
  playerConfig: null,
  chapters: [],
  captions: [],
  transcriptUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/transcript.json',
  updatedAt: '2026-12-01T12:00:00.000Z'
};

const transcriptDoc: VideoTranscriptDocument = {
  version: 1,
  language: 'en',
  fullText: 'Welcome to moreflow.',
  segments: [{ start: 0, end: 3, text: 'Welcome to moreflow.' }]
};

describe('tanstack-start loadMoreflowVideo', () => {
  it('loads manifest, transcript, preloadLinks, and VideoObject JSON-LD', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/manifest.json')) {
        return new Response(JSON.stringify(manifest), { status: 200 });
      }
      if (url.endsWith('/transcript.json')) {
        return new Response(JSON.stringify(transcriptDoc), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    });

    const result = await loadMoreflowVideo({
      videoId: 'pub_ssr_1',
      description: 'Overview video',
      embedUrl: 'https://example.com/watch',
      fetch: fetchMock
    });

    expect(result.manifest.publicKey).toBe('pub_ssr_1');
    expect(result.transcript?.fullText).toBe('Welcome to moreflow.');
    expect(result.preloadLinks).toEqual([
      {
        rel: 'preload',
        as: 'image',
        href: 'https://media.moreflow.io/v/pub_ssr_1/1/poster.webp',
        type: 'image/webp'
      }
    ]);
    expect(result.jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: 'SSR Demo Video',
      thumbnailUrl: ['https://media.moreflow.io/v/pub_ssr_1/1/poster.webp'],
      contentUrl: 'https://media.moreflow.io/v/pub_ssr_1/1/master.m3u8',
      uploadDate: '2026-12-01T12:00:00.000Z',
      duration: 'PT1M30S',
      description: 'Overview video',
      embedUrl: 'https://example.com/watch',
      transcript: 'Welcome to moreflow.'
    });
  });

  it('skips transcript when includeTranscript is false', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(manifest), { status: 200 }));
    const result = await loadMoreflowVideo({
      videoId: 'pub_ssr_1',
      includeTranscript: false,
      fetch: fetchMock
    });
    expect(result.transcript).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('threads the abort signal to the manifest and transcript requests', async () => {
    const abort = new AbortController();
    const signals: (AbortSignal | null | undefined)[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      signals.push(init?.signal);
      if (url.endsWith('/manifest.json')) return new Response(JSON.stringify(manifest), { status: 200 });
      abort.abort();
      throw new DOMException('Aborted', 'AbortError');
    });

    await expect(loadMoreflowVideo({ videoId: 'pub_ssr_1', fetch: fetchMock, signal: abort.signal })).rejects.toThrow('Aborted');
    expect(signals).toEqual([abort.signal, abort.signal]);
  });

  it('omits the poster preload link when the manifest poster URL is unsafe', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/manifest.json')
        ? new Response(JSON.stringify({ ...manifest, posterUrl: 'javascript:alert(1)', transcriptUrl: null }), { status: 200 })
        : new Response('Not found', { status: 404 })
    );

    const result = await loadMoreflowVideo({ videoId: 'pub_ssr_1', fetch: fetchMock });
    expect(result.preloadLinks).toEqual([]);
  });

  it('forwards posterFetchPriority onto the poster preload link when requested', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(manifest), { status: 200 }));
    const result = await loadMoreflowVideo({
      videoId: 'pub_ssr_1',
      includeTranscript: false,
      posterFetchPriority: 'high',
      fetch: fetchMock
    });
    expect(result.preloadLinks).toEqual([
      {
        rel: 'preload',
        as: 'image',
        href: 'https://media.moreflow.io/v/pub_ssr_1/1/poster.webp',
        type: 'image/webp',
        fetchPriority: 'high'
      }
    ]);
  });
});
