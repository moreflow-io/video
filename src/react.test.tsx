// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoreflowVideo } from './react';
import type { FetchLike, PublicVideoManifest, VideoTelemetryEvent, VideoTranscriptDocument } from './types';

function must<T>(value: T | null | undefined, label = 'element'): T {
  if (value == null) throw new Error(`Expected ${label}`);
  return value;
}

const baseManifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_react_1',
  revision: 1,
  title: 'Customer Story',
  durationSeconds: 100,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_react_1/1/master.m3u8',
  posterUrl: 'https://media.moreflow.io/v/pub_react_1/1/poster.webp',
  previewUrl: 'https://media.moreflow.io/v/pub_react_1/1/preview.mp4',
  storyboardUrl: 'https://media.moreflow.io/v/pub_react_1/1/storyboard.webp',
  storyboardVttUrl: 'https://media.moreflow.io/v/pub_react_1/1/storyboard.vtt',
  playerConfig: {
    accentColor: '#2563eb',
    playButtonStyle: 'circle',
    posterMode: 'static',
    controls: true,
    endCta: {
      label: 'Book a demo',
      url: 'https://moreflow.io/demo',
      ctaId: 'demo_cta',
      atSeconds: 40
    }
  },
  chapters: [
    { title: 'Intro', startSeconds: 0 },
    { title: 'Results', startSeconds: 45 }
  ],
  captions: [{ language: 'en', label: 'English', vttUrl: 'https://media.moreflow.io/v/pub_react_1/1/en.vtt' }],
  transcriptUrl: 'https://media.moreflow.io/v/pub_react_1/1/transcript.json',
  updatedAt: '2026-12-01T10:00:00.000Z'
};

const sampleTranscript: VideoTranscriptDocument = {
  version: 1,
  language: 'en',
  fullText: 'Intro line. Results line.',
  segments: [
    { start: 0, end: 10, text: 'Intro line.' },
    { start: 45, end: 60, text: 'Results line.' }
  ]
};

describe('<MoreflowVideo /> SSR and interactive player', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders SSR figure with locked aspect-ratio, eager poster, SVG play button, and VideoObject JSON-LD', () => {
    const html = renderToString(<MoreflowVideo manifest={baseManifest} transcript={sampleTranscript} />);
    expect(html).toContain('<figure');
    expect(html).toContain('aspect-ratio:16 / 9');
    expect(html).toContain(baseManifest.posterUrl);
    expect(html).toContain('loading="eager"');
    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"VideoObject"');
    expect(html).not.toContain('<video');
    expect(html).not.toMatch(/fetchpriority=/i);

    const heroHtml = renderToString(
      <MoreflowVideo manifest={{ ...baseManifest, playerConfig: { ...baseManifest.playerConfig, posterMode: 'hero' } }} />
    );
    expect(heroHtml).toMatch(/fetchpriority="high"/i);

    const explicitPriorityHtml = renderToString(<MoreflowVideo manifest={baseManifest} posterFetchPriority="high" />);
    expect(explicitPriorityHtml).toMatch(/fetchpriority="high"/i);
  });

  it('defers animated preview until after page + poster load, pauses off-screen, and skips on reduced-motion/saveData/slow links', async () => {
    let triggerIntersect: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
          triggerIntersect = cb;
        }
        observe() {}
        disconnect() {}
      }
    );

    const animatedManifest: PublicVideoManifest = {
      ...baseManifest,
      playerConfig: { ...baseManifest.playerConfig, posterMode: 'animated' }
    };

    // 1) Normal environment while document is still loading -> waits for window.load + poster load, fades in on loadeddata, pauses off-screen
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    const readyStateSpy = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    const { container, unmount } = render(<MoreflowVideo manifest={animatedManifest} />);
    const posterImg = must(container.querySelector('img'), 'poster img');
    act(() => {
      triggerIntersect([{ isIntersecting: true }]);
    });
    // Still interactive: preview must not mount yet and compete with poster
    expect(container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();

    readyStateSpy.mockReturnValue('complete');
    act(() => {
      window.dispatchEvent(new Event('load'));
    });
    // Poster img in jsdom has complete=false until load fires
    expect(container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();

    fireEvent.load(posterImg);
    const previewEl = await waitFor(() =>
      must(container.querySelector<HTMLVideoElement>('video[data-mf-animated-preview="true"]'), 'animated preview video')
    );
    expect(previewEl.style.opacity).toBe('0');
    fireEvent.loadedData(previewEl);
    expect(previewEl.style.opacity).toBe('1');

    // Leaving viewport pauses the animated preview; re-entering resumes it
    const pauseSpy = vi.mocked(HTMLMediaElement.prototype.pause);
    const playSpy = vi.mocked(HTMLMediaElement.prototype.play);
    pauseSpy.mockClear();
    playSpy.mockClear();
    act(() => {
      triggerIntersect([{ isIntersecting: false }]);
    });
    await waitFor(() => expect(pauseSpy).toHaveBeenCalled());
    act(() => {
      triggerIntersect([{ isIntersecting: true }]);
    });
    await waitFor(() => expect(playSpy).toHaveBeenCalled());
    unmount();

    // 2) Leaving viewport before window.load cancels the pending preview mount
    readyStateSpy.mockReturnValue('interactive');
    const cancelRender = render(<MoreflowVideo manifest={animatedManifest} />);
    act(() => {
      triggerIntersect([{ isIntersecting: true }]);
    });
    act(() => {
      triggerIntersect([{ isIntersecting: false }]);
    });
    readyStateSpy.mockReturnValue('complete');
    act(() => {
      window.dispatchEvent(new Event('load'));
    });
    fireEvent.load(must(cancelRender.container.querySelector('img'), 'cancel poster img'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(cancelRender.container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();
    cancelRender.unmount();

    // 3) prefers-reduced-motion: reduce -> skips preview.mp4
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    const reduced = render(<MoreflowVideo manifest={animatedManifest} />);
    act(() => {
      triggerIntersect([{ isIntersecting: true }]);
    });
    fireEvent.load(must(reduced.container.querySelector('img'), 'reduced poster img'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(reduced.container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();
    reduced.unmount();

    // 4) navigator.connection.saveData: true -> skips preview.mp4
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } });
    const saveDataRender = render(<MoreflowVideo manifest={animatedManifest} />);
    act(() => {
      triggerIntersect([{ isIntersecting: true }]);
    });
    fireEvent.load(must(saveDataRender.container.querySelector('img'), 'saveData poster img'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(saveDataRender.container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();
    saveDataRender.unmount();

    // 5) navigator.connection.effectiveType: '3g' -> skips preview.mp4
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: false, effectiveType: '3g' } });
    const slowNetRender = render(<MoreflowVideo manifest={animatedManifest} />);
    act(() => {
      triggerIntersect([{ isIntersecting: true }]);
    });
    fireEvent.load(must(slowNetRender.container.querySelector('img'), 'slowNet poster img'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(slowNetRender.container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();
    slowNetRender.unmount();
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
  });

  it('activates controls, keyboard shortcuts, chapters, captions, transcript seek, CTA click, and hero unmute', async () => {
    const events: VideoTelemetryEvent[] = [];
    const onCtaClick = vi.fn();

    const { container } = render(
      <MoreflowVideo
        manifest={baseManifest}
        transcript={sampleTranscript}
        showTranscript
        playerConfig={{ heroUnmuteMode: true, accentColor: '#10b981' }}
        onEvent={(ev) => events.push(ev)}
        onCtaClick={onCtaClick}
      />
    );

    const playBtn = screen.getByRole('button', { name: /Play Customer Story/i });
    fireEvent.click(playBtn);

    const video = await waitFor(() => {
      const el = container.querySelector('video');
      expect(el).not.toBeNull();
      return el!;
    });

    // Hero unmute button restarts from 0:00 unmuted
    const heroUnmuteBtn = screen.getByRole('button', { name: /Click for sound/i });
    video.currentTime = 12;
    fireEvent.click(heroUnmuteBtn);
    await waitFor(() => {
      expect(video.currentTime).toBe(0);
      expect(video.muted).toBe(false);
    });

    // Accessible seek slider & chapters menu
    const slider = screen.getByRole('slider', { name: 'Seek' });
    expect(slider.getAttribute('aria-valuemin')).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: 'Chapters' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Results/i }));
    expect(video.currentTime).toBe(45);

    // Captions selector
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Captions/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'English' }));
    expect(container.querySelector('select')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Captions/ }));
    expect(screen.getByRole('menuitemradio', { name: 'English' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

    // Keyboard shortcut 'm' toggles mute
    fireEvent.keyDown(container.firstElementChild!, { key: 'm' });
    expect(video.muted).toBe(true);

    // Clickable transcript segment seeks to 45s
    fireEvent.click(screen.getByRole('button', { name: /Results line/i }));
    expect(video.currentTime).toBe(45);

    // Timed CTA overlay appears at >= 40s and emits video_cta_click
    Object.defineProperty(video, 'duration', { configurable: true, value: 100 });
    fireEvent.timeUpdate(video);
    const ctaLink = await waitFor(() => screen.getByRole('link', { name: 'Book a demo' }));
    fireEvent.click(ctaLink);
    expect(onCtaClick).toHaveBeenCalledWith('demo_cta');
    expect(events.some((e) => e.name === 'video_cta_click' && e.properties.cta_id === 'demo_cta')).toBe(true);
  });

  it('plays a direct signedHlsUrl without fetching manifest.json and enforces premiere seek-clamp', async () => {
    const fetchMock = vi.fn<FetchLike>();
    const { container } = render(
      <MoreflowVideo
        signedHlsUrl="https://media-signed.moreflow.io/s/pk_1/1/master.m3u8?token=tok"
        posterUrl="https://media-signed.moreflow.io/s/pk_1/poster.webp?token=thumb"
        title="Signed Premiere"
        durationSeconds={600}
        initialTimeSeconds={30}
        maxSeekSeconds={45}
        seekClampEnabled={true}
        fetch={fetchMock}
        playerConfig={{ autoplay: false, controls: true, posterMode: 'static', playButtonStyle: 'circle' }}
      />
    );

    expect(fetchMock).not.toHaveBeenCalled();
    const posterImg = screen.getByAltText('Signed Premiere') as HTMLImageElement;
    expect(posterImg.src).toBe('https://media-signed.moreflow.io/s/pk_1/poster.webp?token=thumb');

    fireEvent.click(screen.getByRole('button', { name: 'Play Signed Premiere' }));
    const video = await waitFor(() => container.querySelector('video')!);
    Object.defineProperty(video, 'duration', { configurable: true, value: 600 });
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(30);

    // Seeking forward past maxSeekSeconds snaps back to 45s.
    video.currentTime = 200;
    fireEvent.seeking(video);
    expect(video.currentTime).toBe(45);

    // Keyboard seek forward is clamped to 45s.
    fireEvent.keyDown(container.firstElementChild!, { key: '9' });
    expect(video.currentTime).toBe(45);

    // Seeking backward stays free.
    fireEvent.keyDown(container.firstElementChild!, { key: 'ArrowLeft' });
    expect(video.currentTime).toBe(40);
  });

  it('filters unsafe endCta URLs and sets crossOrigin="anonymous" on <video>', async () => {
    const xssManifest: PublicVideoManifest = {
      ...baseManifest,
      playerConfig: {
        ...baseManifest.playerConfig,
        endCta: {
          label: 'Click me',
          url: 'javascript:alert(1)',
          atSeconds: 10
        }
      }
    };

    const { container } = render(<MoreflowVideo manifest={xssManifest} />);
    fireEvent.click(screen.getByRole('button', { name: /Play Customer Story/i }));
    const video = await waitFor(() => container.querySelector('video')!);
    expect(video.getAttribute('crossorigin')).toBe('anonymous');

    Object.defineProperty(video, 'duration', { configurable: true, value: 100 });
    video.currentTime = 20;
    fireEvent.timeUpdate(video);

    expect(screen.queryByRole('link', { name: 'Click me' })).toBeNull();
    expect(container.querySelector('[data-mf-video-cta-overlay="true"]')).toBeNull();
  });

  it('keeps active player attached and avoids duplicate impressions on prop updates', async () => {
    const track = vi.fn();
    const { container, rerender } = render(
      <MoreflowVideo
        manifest={baseManifest}
        track={track}
        playerConfig={{ accentColor: '#2563eb' }}
      />
    );

    expect(track).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Play Customer Story/i }));
    const firstVideo = await waitFor(() => container.querySelector('video')!);

    // Re-render with updated appearance, cloned manifest object, and new inline track fn
    rerender(
      <MoreflowVideo
        manifest={{ ...baseManifest, title: 'Updated Title' }}
        track={(name, props) => track(name, props)}
        playerConfig={{ accentColor: '#16a34a', endCta: { label: 'New CTA', url: 'https://moreflow.io/go' } }}
      />
    );

    const sameVideo = container.querySelector('video');
    expect(sameVideo).toBe(firstVideo);
    expect(sameVideo?.getAttribute('src')).toBe(baseManifest.hlsUrl);
    expect(track.mock.calls.filter(([name]) => name === 'video_impression')).toHaveLength(1);

    // Changing actual media identity (hlsUrl) re-attaches the already-activated video element
    const nextHlsUrl = 'https://media.moreflow.io/v/pub_react_1/2/master.m3u8';
    rerender(
      <MoreflowVideo
        manifest={{ ...baseManifest, revision: 2, hlsUrl: nextHlsUrl }}
        track={track}
      />
    );
    await waitFor(() => {
      expect(container.querySelector('video')?.getAttribute('src')).toBe(nextHlsUrl);
    });
  });

  it('records in_viewport impression for above-the-fold client-fetched videoId embeds', async () => {
    let triggerIntersect: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
          triggerIntersect = cb;
        }
        observe() {}
        disconnect() {}
      }
    );

    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn<FetchLike>(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );
    const track = vi.fn();

    render(<MoreflowVideo videoId="pub_async" track={track} fetch={fetchMock} />);

    // Enter viewport BEFORE manifest fetch completes
    triggerIntersect([{ isIntersecting: true }]);
    expect(track).not.toHaveBeenCalled();

    resolveFetch(new Response(JSON.stringify({ ...baseManifest, publicKey: 'pub_async' }), { status: 200 }));
    await waitFor(() => {
      expect(track).toHaveBeenCalledWith('video_impression', {
        video_id: 'pub_async',
        embed_loaded: true,
        in_viewport: true
      });
    });
  });

  it('respects modifier keys, button Space activation, and slider arrow key stopPropagation', async () => {
    const { container } = render(<MoreflowVideo manifest={baseManifest} />);
    fireEvent.click(screen.getByRole('button', { name: /Play Customer Story/i }));
    const video = await waitFor(() => container.querySelector('video')!);
    Object.defineProperty(video, 'duration', { configurable: true, value: 100 });
    fireEvent.loadedMetadata(video);

    // Modifier keys are ignored
    fireEvent.keyDown(container.firstElementChild!, { key: 'm', ctrlKey: true });
    fireEvent.keyDown(container.firstElementChild!, { key: 'm', metaKey: true });
    fireEvent.keyDown(container.firstElementChild!, { key: 'm', altKey: true });
    expect(video.muted).toBe(false);

    // Space on a button does not trigger container togglePlay
    const muteBtn = screen.getByRole('button', { name: 'Mute' });
    const spaceEv = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    muteBtn.dispatchEvent(spaceEv);
    expect(spaceEv.defaultPrevented).toBe(false);

    // ArrowRight on seek slider seeks +5s once (does not double-seek to +10s)
    video.currentTime = 10;
    fireEvent.timeUpdate(video);
    const slider = screen.getByRole('slider', { name: 'Seek' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(video.currentTime).toBe(15);
  });

  it('resets inViewport when scrolled out of view before mediaHlsUrl changes', async () => {
    let triggerIntersect: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
          triggerIntersect = cb;
        }
        observe() {}
        disconnect() {}
      }
    );

    const track = vi.fn();
    const { rerender } = render(<MoreflowVideo manifest={baseManifest} track={track} />);

    triggerIntersect([{ isIntersecting: true }]);
    expect(track).toHaveBeenLastCalledWith('video_impression', {
      video_id: 'pub_react_1',
      embed_loaded: false,
      in_viewport: true
    });

    // Leave viewport, then swap hlsUrl -> new controller must report in_viewport: false
    triggerIntersect([{ isIntersecting: false }]);
    const nextHlsUrl = 'https://media.moreflow.io/v/pub_react_1/2/master.m3u8';
    rerender(<MoreflowVideo manifest={{ ...baseManifest, revision: 2, hlsUrl: nextHlsUrl }} track={track} />);

    await waitFor(() => {
      const impressions = track.mock.calls.filter(([name]) => name === 'video_impression');
      expect(impressions).toHaveLength(3);
      expect(impressions[2]?.[1]).toEqual({
        video_id: 'pub_react_1',
        embed_loaded: true,
        in_viewport: false
      });
    });
  });

  it('resolves relative storyboard VTT image URLs against storyboardVttUrl', async () => {
    const fetchMock = vi.fn<FetchLike>(async (url) => {
      if (String(url) === 'https://cdn.example.com/vtt/storyboard.vtt') {
        return new Response('WEBVTT\n\n00:00:00.000 --> 00:00:10.000\nsprites/sheet.webp#xywh=0,0,160,90\n', {
          status: 200
        });
      }
      return new Response('', { status: 404 });
    });

    const { container } = render(
      <MoreflowVideo
        manifest={{
          ...baseManifest,
          storyboardVttUrl: 'https://cdn.example.com/vtt/storyboard.vtt',
          storyboardUrl: 'https://other.example.com/ignored/storyboard.webp'
        }}
        fetch={fetchMock}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Play Customer Story/i }));
    const video = await waitFor(() => container.querySelector('video')!);
    Object.defineProperty(video, 'duration', { configurable: true, value: 100 });
    fireEvent.loadedMetadata(video);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('https://cdn.example.com/vtt/storyboard.vtt', { signal: expect.any(AbortSignal) });
    });

    const slider = screen.getByRole('slider', { name: 'Seek' });
    vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 14,
      width: 100,
      height: 14,
      x: 0,
      y: 0,
      toJSON: () => ({})
    });
    fireEvent.pointerMove(slider, { pointerId: 1, pointerType: 'mouse', clientX: 5 });

    await waitFor(() => {
      const tooltip = container.querySelector('[data-mf-storyboard-tooltip="true"]');
      const thumb = tooltip?.firstElementChild as HTMLElement | null;
      expect(thumb?.style.backgroundImage).toContain('https://cdn.example.com/vtt/sprites/sheet.webp');
    });
  });
});
