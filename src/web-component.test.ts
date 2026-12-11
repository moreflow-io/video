// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_ACCENT_COLOR, defineMoreflowVideoElement, type PublicVideoManifest } from './index';
import { WEB_CONTROLS_HIDE_MS } from './web-component-visibility';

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

  it('aborts the in-flight manifest fetch on disconnect', async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: string, init?: RequestInit) => {
        signal = init?.signal ?? undefined;
        return new Promise<Response>(() => undefined);
      })
    );

    defineMoreflowVideoElement();
    const el = document.createElement('moreflow-video');
    el.setAttribute('video-id', 'pub_wc_abort');
    document.body.appendChild(el);

    await vi.waitFor(() => expect(signal).toBeDefined());
    expect(signal?.aborted).toBe(false);
    el.remove();
    expect(signal?.aborted).toBe(true);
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

const STORYBOARD_VTT = `WEBVTT

00:00:00.000 --> 00:00:15.000
storyboard.webp#xywh=0,0,160,90

00:00:15.000 --> 00:00:30.000
storyboard.webp#xywh=160,0,160,90
`;

function stubFetch(source: PublicVideoManifest): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async (input: string) =>
    String(input).endsWith('.vtt')
      ? new Response(STORYBOARD_VTT, { status: 200 })
      : new Response(JSON.stringify(source), { status: 200 })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function q<T extends Element = HTMLElement>(el: Element, selector: string): T {
  const found = el.shadowRoot?.querySelector<T>(selector);
  if (!found) throw new Error(`missing ${selector}`);
  return found;
}

function pointer(type: string, init: { clientX?: number; pointerType?: string; pointerId?: number } = {}): Event {
  const event = new MouseEvent(type, { bubbles: true, composed: true, clientX: init.clientX ?? 0, button: 0 });
  Object.defineProperty(event, 'pointerType', { value: init.pointerType ?? 'mouse' });
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 });
  return event;
}

async function mountPoster(source: PublicVideoManifest, attrs: Record<string, string> = {}): Promise<HTMLElement> {
  stubFetch(source);
  defineMoreflowVideoElement();
  const el = document.createElement('moreflow-video');
  el.setAttribute('video-id', source.publicKey);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  document.body.appendChild(el);
  await vi.waitFor(() => expect(el.shadowRoot?.querySelector('button')?.getAttribute('aria-label')).toContain(source.title ?? ''));
  return el;
}

async function mountPlayer(source: PublicVideoManifest, attrs: Record<string, string> = {}) {
  const el = await mountPoster(source, attrs);
  q<HTMLButtonElement>(el, '.mf-poster-play').click();
  await vi.waitFor(() => expect(el.shadowRoot?.querySelector('[data-mf-video-controls]')).not.toBeNull());
  const video = q<HTMLVideoElement>(el, 'video[data-mf-video-main]');
  return { el, video };
}

const richManifest: PublicVideoManifest = {
  ...manifest,
  publicKey: 'pub_wc_rich',
  chapters: [
    { title: 'Intro', startSeconds: 0 },
    { title: 'Offer', startSeconds: 12 }
  ],
  captions: [{ language: 'de', label: 'Deutsch', vttUrl: 'https://media.moreflow.io/v/pub_wc_rich/1/de.vtt', isDefault: true }],
  playerConfig: { showTitle: true, endCta: { label: 'Book a call', url: 'https://example.com/book', atSeconds: 5 } }
};

describe('<moreflow-video> parity with the React player', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    try {
      window.localStorage.clear();
    } catch {
      // Storage unavailable in this environment.
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders branded controls in an isolated shadow root without native video controls', async () => {
    const { el, video } = await mountPlayer(richManifest);
    expect(el.shadowRoot?.querySelector('style')?.textContent).toContain('::cue');
    expect(el.shadowRoot?.querySelector('style')?.textContent).toContain('@keyframes mf-video-spin');
    expect(video.hasAttribute('controls')).toBe(false);
    expect(video.playsInline).toBe(true);
    expect(video.hasAttribute('webkit-playsinline')).toBe(true);
    expect(el.shadowRoot?.querySelector('select')).toBeNull();
    expect(video.querySelector('track')?.getAttribute('srclang')).toBe('de');

    const playBtn = q(el, '[data-mf-video-play]');
    expect(playBtn.getAttribute('aria-label')).toBe('Play');
    expect(playBtn.querySelector('svg')).not.toBeNull();
    video.dispatchEvent(new Event('play'));
    expect(playBtn.getAttribute('aria-label')).toBe('Pause');
    expect(q(el, '[data-mf-video-time]').textContent).toContain('0:30');
    expect(q(el, '[data-mf-video-fullscreen]').getAttribute('aria-label')).toBe('Fullscreen');
    expect(q(el, '[data-mf-video-pip]').hidden).toBe(true);
    expect(q(el, '[data-mf-video-title]').textContent).toBe('WC Video');
  });

  it('shows PiP only when the pip control toggle is enabled', async () => {
    const { el } = await mountPlayer({ ...manifest, publicKey: 'pub_wc_pip', playerConfig: { controlToggles: { pip: true } } });
    expect(q(el, '[data-mf-video-pip]').hidden).toBe(false);
    expect(q(el, '[data-mf-video-pip]').getAttribute('aria-label')).toBe('Picture in Picture');
  });

  it('changes speed and captions through one settings popover', async () => {
    const { el, video } = await mountPlayer(richManifest);
    const settingsButton = q(el, '[data-mf-settings-menu]').previousElementSibling as HTMLButtonElement;
    expect(settingsButton.getAttribute('aria-label')).toBe('Settings');
    settingsButton.click();
    expect(settingsButton.getAttribute('aria-expanded')).toBe('true');
    expect(el.shadowRoot?.querySelector('[data-mf-settings-section="quality"]')).toBeNull();

    q<HTMLButtonElement>(el, '[data-mf-settings-section="speed"]').click();
    q<HTMLButtonElement>(el, '[data-mf-option="1.5"]').click();
    expect(video.playbackRate).toBe(1.5);
    expect(q(el, '[data-mf-settings-menu]').hidden).toBe(true);

    settingsButton.click();
    q<HTMLButtonElement>(el, '[data-mf-settings-section="captions"]').click();
    q<HTMLButtonElement>(el, '[data-mf-option="de"]').click();
    settingsButton.click();
    expect(q(el, '[data-mf-settings-section="captions"]').textContent).toContain('Deutsch');

    settingsButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q(el, '[data-mf-settings-menu]').hidden).toBe(true);
  });

  it('lists chapters, renders markers, and seeks from the chapters popover', async () => {
    const { el, video } = await mountPlayer(richManifest);
    expect(el.shadowRoot?.querySelectorAll('[data-mf-chapter-marker]')).toHaveLength(1);
    const chaptersButton = q(el, '[data-mf-chapters-menu]').previousElementSibling as HTMLButtonElement;
    chaptersButton.click();
    const items = q(el, '[data-mf-chapters-menu]').querySelectorAll('button');
    expect(items).toHaveLength(2);
    (items[1] as HTMLButtonElement).click();
    expect(video.currentTime).toBe(12);
  });

  it('drag-scrubs with pointer events and shows a clamped storyboard tooltip', async () => {
    const { el, video } = await mountPlayer(richManifest);
    const scrubber = q(el, '[data-mf-video-scrubber]');
    vi.spyOn(scrubber, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 400, top: 0, right: 400, bottom: 44, height: 44, x: 0, y: 0, toJSON: () => ({}) });
    await vi.waitFor(() => {
      scrubber.dispatchEvent(pointer('pointermove', { clientX: 400 }));
      expect(q(el, '.mf-tooltip-frame').hidden).toBe(false);
    });
    const tooltip = q(el, '[data-mf-storyboard-tooltip]');
    expect(tooltip.style.left).toBe('317px');
    expect(q(el, '.mf-tooltip-frame').style.backgroundPosition).toBe('-160px 0px');

    scrubber.dispatchEvent(pointer('pointerdown', { clientX: 200, pointerType: 'touch' }));
    expect(video.currentTime).toBe(15);
    scrubber.dispatchEvent(pointer('pointermove', { clientX: 100, pointerType: 'touch' }));
    expect(video.currentTime).toBe(7.5);
    scrubber.dispatchEvent(pointer('pointerup', { clientX: 100, pointerType: 'touch' }));
    expect(tooltip.hidden).toBe(true);
  });

  it('shows the buffering spinner and a localized error overlay that retries', async () => {
    const { el, video } = await mountPlayer(manifest, { locale: 'de' });
    video.dispatchEvent(new Event('waiting'));
    expect(q(el, '[data-mf-video-buffering]').hidden).toBe(false);
    expect(q(el, '[data-mf-video-buffering]').getAttribute('aria-label')).toBe('Video wird geladen');

    video.dispatchEvent(new Event('error'));
    expect(q(el, '[data-mf-video-buffering]').hidden).toBe(true);
    expect(q(el, '[data-mf-video-error]').hidden).toBe(false);
    const retry = q<HTMLButtonElement>(el, '[data-mf-video-retry]');
    expect(retry.textContent).toBe('Erneut versuchen');
    retry.click();
    await vi.waitFor(() => expect(q(el, '[data-mf-video-error]').hidden).toBe(true));
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
  });

  it('autoplays muted with a hero unmute prompt that restarts with sound', async () => {
    const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
          observers.push(cb);
        }
        observe() {}
        disconnect() {}
      }
    );
    const heroManifest = { ...richManifest, publicKey: 'pub_wc_hero' };
    const el = await mountPoster(heroManifest, { 'hero-unmute': '', autoplay: '' });
    await vi.waitFor(() => expect(observers.length).toBeGreaterThan(0));
    observers.at(-1)?.([{ isIntersecting: true }]);
    await vi.waitFor(() => expect(el.shadowRoot?.querySelector('[data-mf-hero-unmute]')).not.toBeNull());
    const video = q<HTMLVideoElement>(el, 'video[data-mf-video-main]');
    const hero = q<HTMLButtonElement>(el, '[data-mf-hero-unmute]');
    expect(hero.hidden).toBe(false);
    expect(video.muted).toBe(true);
    expect(hero.textContent).toBe('Click for sound');

    video.currentTime = 4;
    hero.click();
    await vi.waitFor(() => expect(hero.hidden).toBe(true));
    expect(video.muted).toBe(false);
    expect(video.currentTime).toBe(0);
  });

  it('shows a dismissible timed CTA card and the end-of-video CTA with replay', async () => {
    const { el, video } = await mountPlayer(richManifest);
    const card = q(el, '[data-mf-video-cta-card]');
    expect(card.hidden).toBe(true);
    video.currentTime = 6;
    video.dispatchEvent(new Event('timeupdate'));
    expect(card.hidden).toBe(false);
    expect(card.querySelector('a')?.getAttribute('href')).toBe('https://example.com/book');
    const dismiss = q<HTMLButtonElement>(el, '[data-mf-video-cta-dismiss]');
    expect(dismiss.textContent).toBe('Continue watching');
    dismiss.click();
    expect(card.hidden).toBe(true);

    video.dispatchEvent(new Event('ended'));
    const overlay = q(el, '[data-mf-video-cta-overlay]');
    expect(overlay.hidden).toBe(false);
    expect(q(el, '[data-mf-video-replay]').textContent).toBe('Replay');
    expect(q(el, '[data-mf-video-play]').getAttribute('aria-label')).toBe('Replay');
    q<HTMLButtonElement>(el, '[data-mf-video-replay]').click();
    expect(video.currentTime).toBe(0);
    video.dispatchEvent(new Event('play'));
    expect(overlay.hidden).toBe(true);
  });

  it('localizes the poster and player chrome from the locale attribute and updates it live', async () => {
    const el = await mountPoster(manifest, { locale: 'de' });
    expect(q(el, '.mf-poster-play').getAttribute('aria-label')).toBe('Abspielen WC Video');
    q<HTMLButtonElement>(el, '.mf-poster-play').click();
    await vi.waitFor(() => expect(el.shadowRoot?.querySelector('[data-mf-video-play]')).not.toBeNull());
    expect(q(el, '[data-mf-video-play]').getAttribute('aria-label')).toBe('Abspielen');
    expect(q(el, '[data-mf-video-fullscreen]').getAttribute('aria-label')).toBe('Vollbild');
    el.setAttribute('locale', 'en');
    expect(q(el, '[data-mf-video-play]').getAttribute('aria-label')).toBe('Play');
    expect(el.shadowRoot?.querySelector('video[data-mf-video-main]')).not.toBeNull();
  });

  it('auto-hides controls while playing and reveals them on pointer and first touch tap', async () => {
    const { el, video } = await mountPlayer(manifest);
    vi.useFakeTimers();
    const controls = q(el, '[data-mf-video-controls]');
    video.dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(WEB_CONTROLS_HIDE_MS + 10);
    expect(controls.getAttribute('data-mf-video-controls-visible')).toBe('false');
    expect(controls.getAttribute('aria-hidden')).toBe('true');

    video.dispatchEvent(pointer('pointerdown', { pointerType: 'touch' }));
    video.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(controls.getAttribute('data-mf-video-controls-visible')).toBe('true');
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();

    vi.advanceTimersByTime(WEB_CONTROLS_HIDE_MS + 10);
    expect(controls.getAttribute('data-mf-video-controls-visible')).toBe('false');
    q(el, 'figure').dispatchEvent(pointer('pointermove'));
    expect(controls.getAttribute('data-mf-video-controls-visible')).toBe('true');

    video.dispatchEvent(new Event('pause'));
    vi.advanceTimersByTime(WEB_CONTROLS_HIDE_MS * 2);
    expect(controls.getAttribute('data-mf-video-controls-visible')).toBe('true');
  });

  it('resumes from the remembered position unless remember-position="false"', async () => {
    window.localStorage.setItem('moreflow-video:position:pub_wc_resume', '12');
    const resumeManifest = { ...manifest, publicKey: 'pub_wc_resume' };
    const first = await mountPlayer(resumeManifest);
    first.video.dispatchEvent(new Event('loadedmetadata'));
    expect(first.video.currentTime).toBe(12);
    first.el.remove();

    window.localStorage.setItem('moreflow-video:position:pub_wc_resume', '12');
    const second = await mountPlayer(resumeManifest, { 'remember-position': 'false' });
    second.video.dispatchEvent(new Event('loadedmetadata'));
    expect(second.video.currentTime).toBe(0);
  });

  it('defers animated preview until after page + poster load, pauses off-screen, and sets poster fetchpriority', async () => {
    const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
          observers.push(cb);
        }
        observe() {}
        disconnect() {}
      }
    );
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    const readyStateSpy = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');

    const el = await mountPoster(manifest, { 'poster-mode': 'animated', 'poster-fetch-priority': 'high' });
    const img = q<HTMLImageElement>(el, 'figure > img');
    expect(img.getAttribute('fetchpriority')).toBe('high');

    await vi.waitFor(() => expect(observers.length).toBeGreaterThan(0));
    observers.at(-1)?.([{ isIntersecting: true }]);
    expect(el.shadowRoot?.querySelector('video[data-preview]')).toBeNull();

    readyStateSpy.mockReturnValue('complete');
    window.dispatchEvent(new Event('load'));
    expect(el.shadowRoot?.querySelector('video[data-preview]')).toBeNull();

    img.dispatchEvent(new Event('load'));
    await vi.waitFor(() => expect(el.shadowRoot?.querySelector('video[data-preview]')).not.toBeNull());
    const preview = q<HTMLVideoElement>(el, 'video[data-preview]');
    expect(preview.style.opacity).toBe('0');
    preview.dispatchEvent(new Event('loadeddata'));
    expect(preview.style.opacity).toBe('1');

    const pauseSpy = vi.mocked(HTMLMediaElement.prototype.pause);
    pauseSpy.mockClear();
    observers.at(-1)?.([{ isIntersecting: false }]);
    expect(pauseSpy).toHaveBeenCalled();

    // Slow network skips animated preview
    el.remove();
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { effectiveType: '3g' } });
    const slowEl = await mountPoster(manifest, { 'poster-mode': 'animated' });
    observers.at(-1)?.([{ isIntersecting: true }]);
    q<HTMLImageElement>(slowEl, 'figure > img').dispatchEvent(new Event('load'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(slowEl.shadowRoot?.querySelector('video[data-preview]')).toBeNull();
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
  });
});
