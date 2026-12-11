// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolvePlayerConfig } from './manifest';
import { MoreflowVideoControls, type MoreflowVideoControlsProps } from './react-controls';

function renderControls(overrides: Partial<MoreflowVideoControlsProps> = {}) {
  const onSeek = vi.fn();
  const props: MoreflowVideoControlsProps = {
    config: resolvePlayerConfig(null, null),
    playing: true,
    muted: false,
    volume: 1,
    currentTime: 0,
    duration: 100,
    playbackRate: 1,
    qualityLevels: [],
    currentQualityLevel: -1,
    captions: [],
    activeCaptionLanguage: null,
    chapters: [],
    storyboardCues: [],
    onTogglePlay: vi.fn(),
    onSeek,
    onToggleMute: vi.fn(),
    onVolumeChange: vi.fn(),
    onPlaybackRateChange: vi.fn(),
    onQualityChange: vi.fn(),
    onCaptionChange: vi.fn(),
    onTogglePip: vi.fn(),
    onToggleFullscreen: vi.fn(),
    ...overrides
  };
  render(<MoreflowVideoControls {...props} />);
  const slider = screen.getByRole('slider', { name: 'Seek', hidden: true });
  vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, right: 200, bottom: 44, width: 200, height: 44, x: 0, y: 0, toJSON: () => ({})
  });
  return { slider, onSeek };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('<MoreflowVideoControls /> pointer scrubbing', () => {
  it.each(['mouse', 'touch'])('drag-to-scrubs with %s pointers and captures the pointer', (pointerType) => {
    const { slider, onSeek } = renderControls();
    const capture = vi.fn();
    const release = vi.fn();
    Object.assign(slider, { setPointerCapture: capture, releasePointerCapture: release, hasPointerCapture: () => true });

    fireEvent.pointerDown(slider, { pointerId: 7, pointerType, button: 0, clientX: 20 });
    fireEvent.pointerMove(slider, { pointerId: 7, pointerType, clientX: 100 });
    fireEvent.pointerUp(slider, { pointerId: 7, pointerType, clientX: 150 });
    fireEvent.pointerMove(slider, { pointerId: 7, pointerType: 'touch', clientX: 190 });

    expect(onSeek.mock.calls.map((c) => c[0])).toEqual([10, 50, 75]);
    expect(capture).toHaveBeenCalledWith(7);
    expect(release).toHaveBeenCalledWith(7);
  });

  it('respects the seek clamp while dragging and survives a throwing setPointerCapture', () => {
    const { slider, onSeek } = renderControls({ maxSeekSeconds: 30, seekClampEnabled: true });
    Object.assign(slider, {
      setPointerCapture: () => {
        throw new Error('InvalidPointerId');
      }
    });
    fireEvent.pointerDown(slider, { pointerId: 1, pointerType: 'touch', clientX: 180 });
    fireEvent.pointerCancel(slider, { pointerId: 1, pointerType: 'touch' });
    expect(onSeek).toHaveBeenCalledWith(30);
  });

  it('shows the hover preview for mouse without seeking and uses 44px touch targets', () => {
    const { slider, onSeek } = renderControls();
    fireEvent.pointerMove(slider, { pointerId: 2, pointerType: 'mouse', clientX: 100 });
    expect(onSeek).not.toHaveBeenCalled();
    expect(document.querySelector('[data-mf-storyboard-tooltip="true"]')?.textContent).toContain('0:50');
    expect(slider.style.height).toBe('44px');
    expect(screen.getByRole('button', { name: 'Pause' }).style.minHeight).toBe('44px');
  });

  it('hides controls from interaction when not visible', () => {
    renderControls({ visible: false });
    const root = document.querySelector('[data-mf-video-controls="true"]') as HTMLElement;
    expect(root.style.pointerEvents).toBe('none');
    expect(root.getAttribute('aria-hidden')).toBe('true');
  });
});
