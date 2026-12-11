// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMoreflowVideoController } from './controller';
import { MoreflowVideo } from './react';
import type { PublicVideoManifest } from './types';

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_conv_1',
  revision: 1,
  title: 'Sales Story',
  durationSeconds: 100,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_conv_1/1/master.m3u8',
  posterUrl: '',
  previewUrl: '',
  storyboardUrl: '',
  storyboardVttUrl: '',
  playerConfig: {
    controls: true,
    endCta: { label: 'Book a call', url: 'https://moreflow.io/book', ctaId: 'book', atSeconds: 30 }
  },
  chapters: [],
  captions: [
    { language: 'en', label: 'English', vttUrl: 'https://media.moreflow.io/en.vtt' },
    { language: 'de', label: 'Deutsch', vttUrl: 'https://media.moreflow.io/de.vtt', isDefault: true }
  ],
  transcriptUrl: null,
  updatedAt: '2026-12-01T10:00:00.000Z'
};

async function startPlayer(container: HTMLElement): Promise<HTMLVideoElement> {
  fireEvent.click(screen.getByRole('button', { name: /Play Sales Story/i }));
  const video = await waitFor(() => {
    const el = container.querySelector('video');
    expect(el).not.toBeNull();
    return el as HTMLVideoElement;
  });
  Object.defineProperty(video, 'duration', { configurable: true, value: 100 });
  return video;
}

function timeUpdate(video: HTMLVideoElement, seconds: number): void {
  video.currentTime = seconds;
  fireEvent.timeUpdate(video);
}

describe('sales conversion UX', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows a non-blocking, dismissible card for timed CTAs', async () => {
    const { container } = render(<MoreflowVideo manifest={manifest} rememberPosition={false} />);
    const video = await startPlayer(container);
    timeUpdate(video, 10);
    expect(container.querySelector('[data-mf-video-cta-card="true"]')).toBeNull();

    timeUpdate(video, 31);
    expect(container.querySelector('[data-mf-video-cta-card="true"]')).not.toBeNull();
    expect(container.querySelector('[data-mf-video-cta-overlay="true"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Book a call' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Continue watching' }));
    expect(container.querySelector('[data-mf-video-cta-card="true"]')).toBeNull();
    timeUpdate(video, 40);
    expect(container.querySelector('[data-mf-video-cta-card="true"]')).toBeNull();
  });

  it('renders the end overlay with a Replay button that restarts from 0:00', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const { container } = render(
      <MoreflowVideo manifest={{ ...manifest, playerConfig: { controls: true } }} rememberPosition={false} />
    );
    const video = await startPlayer(container);
    timeUpdate(video, 100);
    fireEvent(video, new Event('ended'));

    await waitFor(() => expect(container.querySelector('[data-mf-video-cta-overlay="true"]')).not.toBeNull());
    const callsBefore = play.mock.calls.length;
    fireEvent.click(container.querySelector('[data-mf-video-replay="true"]') as HTMLElement);
    await waitFor(() => {
      expect(video.currentTime).toBe(0);
      expect(container.querySelector('[data-mf-video-cta-overlay="true"]')).toBeNull();
    });
    expect(play.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  it('renders a centered hero unmute prompt', async () => {
    const { container } = render(
      <MoreflowVideo manifest={{ ...manifest, playerConfig: { heroUnmuteMode: true } }} />
    );
    await startPlayer(container);
    const prompt = container.querySelector('[data-mf-hero-unmute="true"]') as HTMLElement;
    expect(prompt.style.top).toBe('50%');
    expect(prompt.style.transform).toContain('translate(-50%, -50%)');
  });

  it('shows the title bar only when showTitle is enabled', async () => {
    const { container, rerender } = render(<MoreflowVideo manifest={manifest} />);
    expect(container.querySelector('[data-mf-video-title="true"]')).toBeNull();
    rerender(<MoreflowVideo manifest={manifest} playerConfig={{ showTitle: true }} />);
    expect(container.querySelector('[data-mf-video-title="true"]')?.textContent).toBe('Sales Story');
    await startPlayer(container);
    expect(container.querySelector('[data-mf-video-title="true"]')).not.toBeNull();
  });

  it('remembers and restores the playback position per video', async () => {
    window.localStorage.setItem('moreflow-video:position:pub_conv_1', '42');
    const { container } = render(<MoreflowVideo manifest={manifest} />);
    const video = await startPlayer(container);
    fireEvent(video, new Event('loadedmetadata'));
    expect(video.currentTime).toBe(42);

    timeUpdate(video, 60);
    fireEvent.pause(video);
    expect(window.localStorage.getItem('moreflow-video:position:pub_conv_1')).toBe('60');
    timeUpdate(video, 96);
    expect(window.localStorage.getItem('moreflow-video:position:pub_conv_1')).toBeNull();
  });

  it('does not restore when initialTimeSeconds or hero mode is set', async () => {
    window.localStorage.setItem('moreflow-video:position:pub_conv_1', '42');
    const { container } = render(<MoreflowVideo manifest={manifest} initialTimeSeconds={5} />);
    const video = await startPlayer(container);
    fireEvent(video, new Event('loadedmetadata'));
    expect(video.currentTime).toBe(5);
    cleanup();

    const hero = render(<MoreflowVideo manifest={{ ...manifest, playerConfig: { heroUnmuteMode: true } }} />);
    const heroVideo = await startPlayer(hero.container);
    fireEvent(heroVideo, new Event('loadedmetadata'));
    expect(heroVideo.currentTime).toBe(0);
  });
});

describe('hero muted captions', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
  });
  afterEach(() => vi.restoreAllMocks());

  it('auto-enables the default caption while muted and restores the preference on unmute', async () => {
    const ctrl = createMoreflowVideoController({ manifest, heroUnmuteMode: true });
    await ctrl.attach(document.createElement('video'));
    expect(ctrl.getState().activeCaptionLanguage).toBe('de');
    await ctrl.restartUnmuted();
    expect(ctrl.getState().activeCaptionLanguage).toBeNull();
    expect(ctrl.getState().muted).toBe(false);
  });

  it('keeps an explicit caption choice made during the muted preview', async () => {
    const ctrl = createMoreflowVideoController({ manifest, heroUnmuteMode: true });
    await ctrl.attach(document.createElement('video'));
    ctrl.setCaptionLanguage('en');
    await ctrl.restartUnmuted();
    expect(ctrl.getState().activeCaptionLanguage).toBe('en');
  });

  it('leaves captions off for regular playback', async () => {
    const ctrl = createMoreflowVideoController({ manifest });
    await ctrl.attach(document.createElement('video'));
    expect(ctrl.getState().activeCaptionLanguage).toBeNull();
  });
});
