// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_ACCENT_COLOR, defineMoreflowVideoElement, type PublicVideoManifest } from './index';

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_wc_1',
  revision: 1,
  title: 'WC Video',
  durationSeconds: 30,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_wc_1/1/master.m3u8',
  posterUrl: 'https://media.moreflow.io/v/pub_wc_1/1/poster.webp',
  previewUrl: 'https://media.moreflow.io/v/pub_wc_1/1/preview.mp4',
  storyboardUrl: 'https://media.moreflow.io/v/pub_wc_1/1/storyboard.webp',
  storyboardVttUrl: 'https://media.moreflow.io/v/pub_wc_1/1/storyboard.vtt',
  playerConfig: null,
  chapters: [],
  captions: [],
  transcriptUrl: null,
  updatedAt: '2026-12-01T10:00:00.000Z'
};

describe('<moreflow-video> web component', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('registers custom element and renders locked-aspect-ratio poster shell before play', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(manifest), { status: 200 }))
    );

    defineMoreflowVideoElement();
    expect(customElements.get('moreflow-video')).toBeDefined();

    const el = document.createElement('moreflow-video');
    el.setAttribute('video-id', 'pub_wc_1');
    document.body.appendChild(el);

    await vi.waitFor(() => {
      const img = el.shadowRoot?.querySelector('img');
      expect(img?.getAttribute('src')).toBe(manifest.posterUrl);
    });

    const figure = el.shadowRoot?.querySelector('figure');
    expect(figure?.style.aspectRatio).toBe('16 / 9');
    expect(el.shadowRoot?.querySelector('button')?.getAttribute('aria-label')).toContain('Play WC Video');

    el.remove();
  });

  it('escapes/isolates untrusted title, posterUrl, and accentColor without HTML injection', async () => {
    const xssManifest: PublicVideoManifest = {
      ...manifest,
      title: '"><img src=x onerror="window.__mfXss=1">',
      posterUrl: 'https://media.moreflow.io/p.webp" onerror="window.__mfXss=1',
      playerConfig: {
        accentColor: 'red; background-image: url(javascript:alert(1))'
      }
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(xssManifest), { status: 200 }))
    );

    defineMoreflowVideoElement();
    const el = document.createElement('moreflow-video');
    el.setAttribute('video-id', 'pub_wc_xss');
    el.setAttribute('accent-color', 'blue;position:fixed');
    document.body.appendChild(el);

    await vi.waitFor(() => {
      expect(el.shadowRoot?.querySelector('img')?.getAttribute('alt')).toBe(xssManifest.title);
    });

    expect(el.shadowRoot?.querySelectorAll('img')).toHaveLength(1);
    const img = el.shadowRoot?.querySelector('img');
    expect(img?.getAttribute('onerror')).toBeNull();
    expect(img?.getAttribute('src')).toBe(xssManifest.posterUrl);

    const btn = el.shadowRoot?.querySelector('button');
    expect(btn?.style.backgroundColor).toBe('rgb(37, 99, 235)');
    expect(DEFAULT_ACCENT_COLOR).toBe('#2563eb');
    expect((window as { __mfXss?: number }).__mfXss).toBeUndefined();
  });

  it('does not leak global window/document listeners on pointerenter preload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(manifest), { status: 200 }))
    );
    const winAddSpy = vi.spyOn(window, 'addEventListener');
    const docAddSpy = vi.spyOn(document, 'addEventListener');

    defineMoreflowVideoElement();
    const el = document.createElement('moreflow-video');
    el.setAttribute('video-id', 'pub_wc_1');
    document.body.appendChild(el);

    await vi.waitFor(() => {
      expect(el.shadowRoot?.querySelector('img')).not.toBeNull();
    });

    winAddSpy.mockClear();
    docAddSpy.mockClear();

    const btn = el.shadowRoot?.querySelector('button');
    btn?.dispatchEvent(new Event('pointerenter'));

    expect(winAddSpy).not.toHaveBeenCalled();
    expect(docAddSpy).not.toHaveBeenCalled();
  });

  it('resets activated state and destroys controller on disconnect and reconnect, and ignores stale fetches', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');

    let resolveFirst!: (value: Response) => void;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockImplementation(async () => new Response(JSON.stringify(manifest), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    defineMoreflowVideoElement();
    const el = document.createElement('moreflow-video');
    el.setAttribute('video-id', 'pub_wc_old');
    document.body.appendChild(el);

    // Change video-id before first fetch resolves; stale response must be ignored.
    el.setAttribute('video-id', 'pub_wc_1');
    await vi.waitFor(() => {
      expect(el.shadowRoot?.querySelector('img')?.getAttribute('src')).toBe(manifest.posterUrl);
    });

    resolveFirst(
      new Response(JSON.stringify({ ...manifest, title: 'Stale Video', posterUrl: 'https://media.moreflow.io/stale.webp' }), {
        status: 200
      })
    );
    await Promise.resolve();
    expect(el.shadowRoot?.querySelector('img')?.getAttribute('src')).toBe(manifest.posterUrl);

    // Activate player
    el.shadowRoot?.querySelector('button')?.click();
    await vi.waitFor(() => {
      expect(el.shadowRoot?.querySelector('video')).not.toBeNull();
    });

    // Disconnect and reconnect -> poster shell returns and play button works again
    el.remove();
    document.body.appendChild(el);
    await vi.waitFor(() => {
      expect(el.shadowRoot?.querySelector('button')).not.toBeNull();
    });
    el.shadowRoot?.querySelector('button')?.click();
    await vi.waitFor(() => {
      expect(el.shadowRoot?.querySelector('video')).not.toBeNull();
    });
  });
});
