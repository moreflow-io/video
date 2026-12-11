// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isFullscreenActive, subscribeFullscreenChange, toggleFullscreenWithFallback } from './fullscreen';

afterEach(() => {
  vi.restoreAllMocks();
});

function setFsElement(name: 'fullscreenElement' | 'webkitFullscreenElement', value: Element | null) {
  Object.defineProperty(document, name, { configurable: true, value });
}

describe('cross-browser fullscreen', () => {
  afterEach(() => {
    setFsElement('fullscreenElement', null);
    setFsElement('webkitFullscreenElement', null);
  });

  it('uses the standard API on the container when available', async () => {
    const container = document.createElement('div');
    const video = document.createElement('video');
    const request = vi.fn().mockResolvedValue(undefined);
    Object.assign(container, { requestFullscreen: request });
    await toggleFullscreenWithFallback(container, video);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('falls back to webkitRequestFullscreen when the standard API is missing or rejects', async () => {
    const container = document.createElement('div');
    const video = document.createElement('video');
    const webkitRequest = vi.fn();
    Object.assign(container, {
      requestFullscreen: vi.fn().mockRejectedValue(new Error('denied')),
      webkitRequestFullscreen: webkitRequest
    });
    await toggleFullscreenWithFallback(container, video);
    expect(webkitRequest).toHaveBeenCalledTimes(1);
  });

  it('falls back to iOS video.webkitEnterFullscreen when container fullscreen is unavailable', async () => {
    const container = document.createElement('div');
    Object.assign(container, { requestFullscreen: undefined });
    const video = document.createElement('video');
    const enter = vi.fn();
    Object.assign(video, { requestFullscreen: undefined, webkitEnterFullscreen: enter });
    await toggleFullscreenWithFallback(container, video);
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it('exits via the matching API (standard, webkit document, iOS video)', async () => {
    const video = document.createElement('video');
    const exit = vi.fn().mockResolvedValue(undefined);
    Object.assign(document, { exitFullscreen: exit });
    setFsElement('fullscreenElement', video);
    await toggleFullscreenWithFallback(null, video);
    expect(exit).toHaveBeenCalledTimes(1);

    setFsElement('fullscreenElement', null);
    setFsElement('webkitFullscreenElement', video);
    const webkitExit = vi.fn();
    Object.assign(document, { webkitExitFullscreen: webkitExit });
    await toggleFullscreenWithFallback(null, video);
    expect(webkitExit).toHaveBeenCalledTimes(1);

    setFsElement('webkitFullscreenElement', null);
    const videoExit = vi.fn();
    Object.assign(video, { webkitDisplayingFullscreen: true, webkitExitFullscreen: videoExit });
    expect(isFullscreenActive(video)).toBe(true);
    await toggleFullscreenWithFallback(null, video);
    expect(videoExit).toHaveBeenCalledTimes(1);
  });

  it('reports fullscreen changes from document and iOS video events', () => {
    const video = document.createElement('video');
    const onChange = vi.fn();
    const unsubscribe = subscribeFullscreenChange(video, onChange);
    video.dispatchEvent(new Event('webkitbeginfullscreen'));
    video.dispatchEvent(new Event('webkitendfullscreen'));
    setFsElement('webkitFullscreenElement', video);
    document.dispatchEvent(new Event('webkitfullscreenchange'));
    setFsElement('webkitFullscreenElement', null);
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(onChange.mock.calls.map((c) => c[0])).toEqual([true, false, true, false]);
    unsubscribe();
    video.dispatchEvent(new Event('webkitbeginfullscreen'));
    expect(onChange).toHaveBeenCalledTimes(4);
  });
});
