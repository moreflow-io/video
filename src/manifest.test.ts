import { describe, expect, it, vi } from 'vitest';
import { loadVideoManifest, loadVideoTranscript } from './manifest';
import type { FetchLike } from './types';

describe('video loaders', () => {
  it('rejects non-http(s) transcript URLs without fetching', async () => {
    const fetchMock = vi.fn<FetchLike>();
    for (const url of ['javascript:alert(1)', 'data:application/json,{}', '/relative.json', '']) {
      await expect(loadVideoTranscript(url, { fetch: fetchMock })).rejects.toThrow(/absolute http\(s\) URL/u);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes the abort signal to fetch and rejects once aborted', async () => {
    const fetchMock = vi.fn<FetchLike>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        })
    );
    const manifestAbort = new AbortController();
    const manifestPromise = loadVideoManifest({ videoId: 'pub_1', fetch: fetchMock, signal: manifestAbort.signal });
    const transcriptAbort = new AbortController();
    const transcriptPromise = loadVideoTranscript('https://media.moreflow.io/t.json', {
      fetch: fetchMock,
      signal: transcriptAbort.signal
    });
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(manifestAbort.signal);
    expect(fetchMock.mock.calls[1]?.[1]?.signal).toBe(transcriptAbort.signal);
    manifestAbort.abort();
    transcriptAbort.abort();
    await expect(manifestPromise).rejects.toThrow('Aborted');
    await expect(transcriptPromise).rejects.toThrow('Aborted');
  });

  it('refuses a non-http(s) mediaBaseUrl without fetching', async () => {
    const fetchMock = vi.fn<FetchLike>();
    for (const mediaBaseUrl of ['javascript:alert(1)', 'data:text/html,x', 'ftp://media.example.com']) {
      await expect(loadVideoManifest({ videoId: 'pub_1', mediaBaseUrl, fetch: fetchMock })).rejects.toThrow(/mediaBaseUrl/u);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('drops unsafe asset URLs from the manifest and refuses an unsafe hlsUrl', async () => {
    const base = {
      version: 1,
      hlsUrl: 'https://media.moreflow.io/v/pub_1/1/master.m3u8',
      posterUrl: 'javascript:alert(1)',
      previewUrl: 'data:video/mp4,x',
      storyboardUrl: 'https://media.moreflow.io/v/pub_1/1/storyboard.webp',
      storyboardVttUrl: 'javascript:alert(2)',
      transcriptUrl: 'javascript:alert(3)'
    };
    const loaded = await loadVideoManifest({
      videoId: 'pub_1',
      fetch: vi.fn<FetchLike>(async () => Response.json(base))
    });
    expect(loaded).toMatchObject({
      posterUrl: '',
      previewUrl: '',
      storyboardVttUrl: '',
      transcriptUrl: null,
      storyboardUrl: base.storyboardUrl
    });
    await expect(
      loadVideoManifest({ videoId: 'pub_1', fetch: vi.fn<FetchLike>(async () => Response.json({ ...base, hlsUrl: 'javascript:x' })) })
    ).rejects.toThrow(/Invalid moreflow video manifest/u);
  });
});
