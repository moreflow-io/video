// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoreflowVideo } from './react';
import type { PublicVideoManifest } from './types';

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_react_hard',
  revision: 1,
  title: 'Hardened',
  durationSeconds: 100,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_react_hard/1/master.m3u8',
  posterUrl: '',
  previewUrl: '',
  storyboardUrl: '',
  storyboardVttUrl: '',
  playerConfig: { controls: true },
  chapters: [],
  captions: [],
  transcriptUrl: null,
  updatedAt: ''
};

describe('<MoreflowVideo /> playback hardening', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('sets inline attributes, shows buffering, and offers a working Retry after a fatal error', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const onError = vi.fn();
    const { container } = render(<MoreflowVideo manifest={manifest} onError={onError} />);
    fireEvent.click(screen.getByRole('button', { name: /Play Hardened/i }));
    const video = await waitFor(() => {
      const el = container.querySelector('video[data-mf-video-main="true"]');
      expect(el?.getAttribute('src')).toBe(manifest.hlsUrl);
      return el as HTMLVideoElement;
    });
    expect(video.playsInline).toBe(true);
    expect(video.hasAttribute('webkit-playsinline')).toBe(true);

    act(() => {
      video.dispatchEvent(new Event('waiting'));
    });
    expect(screen.getByRole('status', { name: 'Loading video' })).toBeTruthy();

    act(() => {
      video.dispatchEvent(new Event('error'));
    });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toContain('This video could not be played.');
    expect(screen.queryByRole('status', { name: 'Loading video' })).toBeNull();

    const playsBefore = play.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    await waitFor(() => expect(play.mock.calls.length).toBeGreaterThan(playsBefore));
  });

  it('does not wedge when play() is rejected by autoplay or power-saving policies', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));
    render(<MoreflowVideo manifest={manifest} />);
    fireEvent.click(screen.getByRole('button', { name: /Play Hardened/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reveals hidden controls on the first touch tap instead of pausing', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const { container } = render(<MoreflowVideo manifest={manifest} />);
    fireEvent.click(screen.getByRole('button', { name: /Play Hardened/i }));
    const video = await waitFor(() => container.querySelector('video[data-mf-video-main="true"]') as HTMLVideoElement);
    vi.useFakeTimers();
    try {
      act(() => {
        video.dispatchEvent(new Event('play'));
      });
      fireEvent.pointerDown(video, { pointerType: 'touch' });
      fireEvent.click(video);
      const pause = vi.mocked(HTMLMediaElement.prototype.pause);
      pause.mockClear();
      act(() => {
        vi.advanceTimersByTime(3500);
      });
      const controls = container.querySelector('[data-mf-video-controls="true"]');
      expect(controls?.getAttribute('data-mf-video-controls-visible')).toBe('false');
      fireEvent.pointerDown(video, { pointerType: 'touch' });
      fireEvent.click(video);
      expect(controls?.getAttribute('data-mf-video-controls-visible')).toBe('true');
      expect(pause).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
