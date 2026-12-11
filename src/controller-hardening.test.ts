// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMoreflowVideoController } from './controller';
import type { PublicVideoManifest } from './types';

const hlsMock = vi.hoisted(() => {
  type Listener = (...args: unknown[]) => void;
  const instances: Array<{
    listeners: Map<string, Listener[]>;
    loadSource: ReturnType<typeof vi.fn>;
    attachMedia: ReturnType<typeof vi.fn>;
    startLoad: ReturnType<typeof vi.fn>;
    recoverMediaError: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
    emit: (event: string, data: unknown) => void;
  }> = [];
  let supported = true;
  class FakeHls {
    static isSupported = () => supported;
    static Events = { MANIFEST_PARSED: 'mp', LEVEL_SWITCHED: 'ls', ERROR: 'err', FRAG_LOADED: 'fl' };
    static ErrorTypes = { NETWORK_ERROR: 'networkError', MEDIA_ERROR: 'mediaError' };
    listeners = new Map<string, Listener[]>();
    levels = [];
    currentLevel = -1;
    loadSource = vi.fn();
    attachMedia = vi.fn();
    startLoad = vi.fn();
    recoverMediaError = vi.fn();
    destroy = vi.fn();
    constructor() {
      instances.push(this);
    }
    on(event: string, listener: Listener) {
      this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    }
    emit(event: string, data: unknown) {
      for (const l of this.listeners.get(event) ?? []) l(event, data);
    }
  }
  return { FakeHls, instances, setSupported: (v: boolean) => (supported = v) };
});

vi.mock('hls.js', () => ({ default: hlsMock.FakeHls }));

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_hard_1',
  revision: 1,
  title: 'Hardening',
  durationSeconds: 60,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_hard_1/1/master.m3u8',
  posterUrl: '',
  previewUrl: '',
  storyboardUrl: '',
  storyboardVttUrl: '',
  playerConfig: null,
  chapters: [],
  captions: [],
  transcriptUrl: null,
  updatedAt: ''
};

describe('controller playback hardening', () => {
  beforeEach(() => {
    hlsMock.instances.length = 0;
    hlsMock.setSupported(true);
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses hls.js when MSE is supported and surfaces an error after bounded recovery, then retries cleanly', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const onError = vi.fn();
    const controller = createMoreflowVideoController({ manifest, callbacks: { onError } });
    const video = document.createElement('video');
    await controller.attach(video);
    expect(hlsMock.instances).toHaveLength(1);
    const first = hlsMock.instances[0];
    if (!first) throw new Error('expected hls instance');
    expect(first.loadSource).toHaveBeenCalledWith(manifest.hlsUrl);

    first.emit('err', { fatal: true, type: 'mediaError' });
    first.emit('err', { fatal: true, type: 'mediaError' });
    expect(first.recoverMediaError).toHaveBeenCalledTimes(2);
    expect(controller.getState().error).toBeNull();

    first.emit('err', { fatal: true, type: 'mediaError' });
    expect(controller.getState().error).toBe('playback_failed');
    expect(controller.getState().playing).toBe(false);
    expect(first.destroy).toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);

    // play() is a no-op while in the error state.
    await controller.play();
    expect(play).not.toHaveBeenCalled();

    await controller.retry();
    expect(hlsMock.instances).toHaveLength(2);
    expect(controller.getState().error).toBeNull();
    expect(controller.getState().attached).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    controller.destroy();
  });

  it('falls back to native HLS when hls.js is unsupported and treats media errors as fatal', async () => {
    hlsMock.setSupported(false);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const controller = createMoreflowVideoController({ manifest });
    const video = document.createElement('video');
    await controller.attach(video);
    expect(hlsMock.instances).toHaveLength(0);
    expect(video.getAttribute('src')).toBe(manifest.hlsUrl);
    video.dispatchEvent(new Event('error'));
    expect(controller.getState().error).toBe('playback_failed');
    await controller.retry();
    expect(controller.getState().error).toBeNull();
    expect(video.getAttribute('src')).toBe(manifest.hlsUrl);
    controller.destroy();
  });

  it('never wedges state when play() is rejected (autoplay policy, Low Power Mode)', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));
    const controller = createMoreflowVideoController({ manifest });
    const video = document.createElement('video');
    await controller.attach(video);
    video.dispatchEvent(new Event('waiting'));
    expect(controller.getState().buffering).toBe(true);
    await expect(controller.play()).resolves.toBeUndefined();
    await expect(controller.togglePlay()).resolves.toBeUndefined();
    await expect(controller.restartUnmuted()).resolves.toBeUndefined();
    expect(controller.getState().playing).toBe(false);
    expect(controller.getState().buffering).toBe(false);
    controller.destroy();
  });

  it('tracks buffering from waiting/stalled and clears it on playing/canplay', async () => {
    const controller = createMoreflowVideoController({ manifest });
    const video = document.createElement('video');
    await controller.attach(video);
    video.dispatchEvent(new Event('stalled'));
    expect(controller.getState().buffering).toBe(true);
    video.dispatchEvent(new Event('playing'));
    expect(controller.getState().buffering).toBe(false);
    video.dispatchEvent(new Event('waiting'));
    video.dispatchEvent(new Event('canplay'));
    expect(controller.getState().buffering).toBe(false);
    video.dispatchEvent(new Event('webkitbeginfullscreen'));
    expect(controller.getState().fullscreen).toBe(true);
    controller.destroy();
  });
});
