// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readBufferedEnd } from './controller';
import { MOREFLOW_VIDEO_LABELS, resolveVideoLabels } from './i18n';
import { resolvePlayerConfig } from './manifest';
import { MoreflowVideo } from './react';
import { MoreflowVideoControls, type MoreflowVideoControlsProps } from './react-controls';
import { clampTooltipLeft } from './react-scrubber';
import type { PublicVideoManifest } from './types';
import { CONTROLS_HIDE_MS } from './use-controls-visibility';

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_chrome',
  revision: 1,
  title: 'Chrome',
  durationSeconds: 100,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_chrome/1/master.m3u8',
  posterUrl: '',
  previewUrl: '',
  storyboardUrl: '',
  storyboardVttUrl: '',
  playerConfig: { controls: true, heroUnmuteMode: true },
  chapters: [{ startSeconds: 30, title: 'Intro' }],
  captions: [{ language: 'de', label: 'Deutsch', vttUrl: 'https://media.moreflow.io/v/pub_chrome/1/de.vtt' }],
  transcriptUrl: null,
  updatedAt: ''
};

function controlsProps(overrides: Partial<MoreflowVideoControlsProps> = {}): MoreflowVideoControlsProps {
  return {
    config: resolvePlayerConfig(null, null),
    playing: false,
    muted: false,
    volume: 1,
    currentTime: 10,
    duration: 100,
    playbackRate: 1,
    qualityLevels: [{ index: 0, label: '720p', height: 720, width: 1280, bitrate: 1 }],
    currentQualityLevel: -1,
    captions: [],
    activeCaptionLanguage: null,
    chapters: [],
    storyboardCues: [],
    onTogglePlay: vi.fn(),
    onSeek: vi.fn(),
    onToggleMute: vi.fn(),
    onVolumeChange: vi.fn(),
    onPlaybackRateChange: vi.fn(),
    onQualityChange: vi.fn(),
    onCaptionChange: vi.fn(),
    onTogglePip: vi.fn(),
    onToggleFullscreen: vi.fn(),
    ...overrides
  };
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('player chrome', () => {
  it('uses icon buttons and one Settings popover without native selects or a default PiP button', () => {
    const onPlaybackRateChange = vi.fn();
    const onQualityChange = vi.fn();
    const { container } = render(
      <MoreflowVideoControls {...controlsProps({ onPlaybackRateChange, onQualityChange })} />
    );
    expect(container.querySelector('select')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Picture in Picture' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Play' }).querySelector('svg')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Speed/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: '1.5×' }));
    expect(onPlaybackRateChange).toHaveBeenCalledWith(1.5);
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Quality/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: '720p' }));
    expect(onQualityChange).toHaveBeenCalledWith(0);
  });

  it('renders the buffered range behind the progress bar', () => {
    const { container } = render(<MoreflowVideoControls {...controlsProps({ bufferedEnd: 40 })} />);
    expect((container.querySelector('[data-mf-video-buffered="true"]') as HTMLElement).style.width).toBe('40%');
    expect((container.querySelector('[data-mf-video-progress="true"]') as HTMLElement).style.width).toBe('10%');
  });

  it('clamps the storyboard tooltip inside the track', () => {
    expect(clampTooltipLeft(0, 52, 400)).toBe(26);
    expect(clampTooltipLeft(400, 52, 400)).toBe(374);
    expect(clampTooltipLeft(200, 52, 400)).toBe(200);
    render(<MoreflowVideoControls {...controlsProps()} />);
    const slider = screen.getByRole('slider', { name: 'Seek' });
    vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 200, bottom: 44, width: 200, height: 44, x: 0, y: 0, toJSON: () => ({})
    });
    fireEvent.pointerMove(slider, { pointerId: 1, pointerType: 'mouse', clientX: 199 });
    const tooltip = document.querySelector('[data-mf-storyboard-tooltip="true"]') as HTMLElement;
    expect(tooltip.style.left).toBe('174px');
  });

  it('reads the buffered range containing the playhead', () => {
    const buffered: TimeRanges = { length: 2, start: (i: number) => [0, 50][i] ?? 0, end: (i: number) => [20, 80][i] ?? 0 };
    expect(readBufferedEnd({ buffered: buffered, currentTime: 60 })).toBe(80);
    expect(readBufferedEnd({ buffered: buffered, currentTime: 30 })).toBe(80);
    expect(readBufferedEnd({ buffered: buffered, currentTime: 5 })).toBe(20);
  });

  it('defaults controlToggles.pip to false but still allows opting in', () => {
    expect(resolvePlayerConfig(null, null).controlToggles.pip).toBe(false);
    expect(resolvePlayerConfig(null, { controlToggles: { pip: true } }).controlToggles.pip).toBe(true);
  });
});

describe('controls auto-hide', () => {
  it('hides after inactivity while playing and stays visible while a menu is open', async () => {
    const { container } = render(<MoreflowVideo manifest={{ ...manifest, playerConfig: { controls: true } }} />);
    fireEvent.click(screen.getByRole('button', { name: /Play Chrome/ }));
    const video = await waitFor(() => container.querySelector('video[data-mf-video-main="true"]') as HTMLVideoElement);
    const controls = () => container.querySelector('[data-mf-video-controls="true"]');
    vi.useFakeTimers();
    try {
      act(() => {
        video.dispatchEvent(new Event('play'));
      });
      act(() => {
        vi.advanceTimersByTime(CONTROLS_HIDE_MS + 100);
      });
      expect(controls()?.getAttribute('data-mf-video-controls-visible')).toBe('false');

      fireEvent.pointerMove(video, { pointerType: 'mouse' });
      expect(controls()?.getAttribute('data-mf-video-controls-visible')).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
      act(() => {
        vi.advanceTimersByTime(CONTROLS_HIDE_MS * 3);
      });
      expect(controls()?.getAttribute('data-mf-video-controls-visible')).toBe('true');

      act(() => {
        video.dispatchEvent(new Event('pause'));
      });
      expect(controls()?.getAttribute('data-mf-video-controls-visible')).toBe('true');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('localization', () => {
  it('translates the chrome to German and accepts label overrides', async () => {
    render(<MoreflowVideo manifest={manifest} locale="de" labels={{ settings: 'Optionen' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abspielen Chrome' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Für Ton klicken' })).toBeTruthy());
    expect(screen.getByRole('slider', { name: 'Zeitleiste' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kapitel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Vollbild' })).toBeTruthy();
    expect(screen.getByLabelText('Lautstärke')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Optionen' }));
    expect(screen.getByRole('menuitem', { name: /Geschwindigkeit/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Untertitel/ }));
    expect(screen.getByRole('menuitemradio', { name: 'Aus' })).toBeTruthy();
  });

  it('keeps both locales complete', () => {
    expect(Object.keys(MOREFLOW_VIDEO_LABELS.de).sort()).toEqual(Object.keys(MOREFLOW_VIDEO_LABELS.en).sort());
    expect(resolveVideoLabels(undefined).play).toBe('Play');
    expect(resolveVideoLabels('de', { retry: 'Nochmal' }).retry).toBe('Nochmal');
  });
});
