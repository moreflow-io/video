// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoreflowVideo } from './react';
import type { FetchLike, PublicVideoManifest, VideoTelemetryEvent, VideoTranscriptDocument } from './types';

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
  });

  it('mounts animated preview on viewport entry unless reduced-motion or saveData is set', async () => {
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

    // 1) Normal environment -> mounts preview.mp4
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    const { container, unmount } = render(<MoreflowVideo manifest={animatedManifest} />);
    triggerIntersect([{ isIntersecting: true }]);
    await waitFor(() => {
      expect(container.querySelector('video[data-mf-animated-preview="true"]')).not.toBeNull();
    });
    unmount();

    // 2) prefers-reduced-motion: reduce -> skips preview.mp4
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    const reduced = render(<MoreflowVideo manifest={animatedManifest} />);
    triggerIntersect([{ isIntersecting: true }]);
    expect(reduced.container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();
    reduced.unmount();

    // 3) navigator.connection.saveData: true -> skips preview.mp4
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } });
    const saveDataRender = render(<MoreflowVideo manifest={animatedManifest} />);
    triggerIntersect([{ isIntersecting: true }]);
    expect(saveDataRender.container.querySelector('video[data-mf-animated-preview="true"]')).toBeNull();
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
    const captionsSelect = screen.getByLabelText('Captions') as HTMLSelectElement;
    fireEvent.change(captionsSelect, { target: { value: 'en' } });
    expect(captionsSelect.value).toBe('en');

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
});
