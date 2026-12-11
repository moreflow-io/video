import { describe, expect, it, vi } from 'vitest';
import {
  attachHlsRecovery,
  type HlsConstructorLike,
  type HlsInstanceLike,
  isAppleSafari,
  MAX_MEDIA_RECOVERIES,
  MAX_NETWORK_RECOVERIES,
  selectHlsEngine
} from './hls-engine';

const UA = {
  iosSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  samsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36',
  desktopChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
};

const nativeVideo = { canPlayType: () => 'maybe' } as Pick<HTMLVideoElement, 'canPlayType'>;
const noNativeVideo = { canPlayType: () => '' } as Pick<HTMLVideoElement, 'canPlayType'>;
const supported = { isSupported: () => true };
const unsupported = { isSupported: () => false };

describe('HLS engine selection', () => {
  it('detects Apple Safari but not Chromium-based or Samsung browsers', () => {
    expect(isAppleSafari({ userAgent: UA.iosSafari })).toBe(true);
    expect(isAppleSafari({ userAgent: UA.macSafari })).toBe(true);
    expect(isAppleSafari({ userAgent: UA.macSafari, maxTouchPoints: 5 })).toBe(true);
    expect(isAppleSafari({ userAgent: UA.androidChrome })).toBe(false);
    expect(isAppleSafari({ userAgent: UA.samsung })).toBe(false);
    expect(isAppleSafari({ userAgent: UA.desktopChrome })).toBe(false);
  });

  it('prefers hls.js on Samsung Internet / Android Chrome even when native HLS is reported', () => {
    expect(selectHlsEngine(nativeVideo, supported, { userAgent: UA.samsung })).toBe('hls.js');
    expect(selectHlsEngine(nativeVideo, supported, { userAgent: UA.androidChrome })).toBe('hls.js');
    expect(selectHlsEngine(noNativeVideo, supported, { userAgent: UA.desktopChrome })).toBe('hls.js');
  });

  it('keeps native HLS on iOS Safari and falls back to native without MSE', () => {
    expect(selectHlsEngine(nativeVideo, supported, { userAgent: UA.iosSafari })).toBe('native');
    expect(selectHlsEngine(nativeVideo, unsupported, { userAgent: UA.androidChrome })).toBe('native');
    expect(selectHlsEngine(nativeVideo, null, { userAgent: UA.androidChrome })).toBe('native');
  });
});

function fakeHls() {
  const listeners = new Map<string, (...args: unknown[]) => void>();
  const hls = {
    currentLevel: -1,
    loadSource: vi.fn(),
    attachMedia: vi.fn(),
    startLoad: vi.fn(),
    recoverMediaError: vi.fn(),
    destroy: vi.fn(),
    on: (event: string, listener: (...args: unknown[]) => void) => listeners.set(event, listener)
  } satisfies HlsInstanceLike;
  const emit = (event: string, data: unknown) => listeners.get(event)?.(event, data);
  return { hls, emit };
}

const Ctor = {
  isSupported: () => true,
  Events: { MANIFEST_PARSED: 'mp', LEVEL_SWITCHED: 'ls', ERROR: 'err', FRAG_LOADED: 'fl' },
  ErrorTypes: { NETWORK_ERROR: 'networkError', MEDIA_ERROR: 'mediaError' }
} as unknown as HlsConstructorLike;

describe('hls.js fatal error recovery', () => {
  it('retries network errors with startLoad up to the limit, then gives up once', () => {
    const { hls, emit } = fakeHls();
    const onUnrecoverable = vi.fn();
    attachHlsRecovery(hls, Ctor, onUnrecoverable);
    emit('err', { fatal: false, type: 'networkError' });
    expect(hls.startLoad).not.toHaveBeenCalled();
    for (let i = 0; i < MAX_NETWORK_RECOVERIES; i += 1) emit('err', { fatal: true, type: 'networkError' });
    expect(hls.startLoad).toHaveBeenCalledTimes(MAX_NETWORK_RECOVERIES);
    expect(onUnrecoverable).not.toHaveBeenCalled();
    emit('err', { fatal: true, type: 'networkError' });
    emit('err', { fatal: true, type: 'networkError' });
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
  });

  it('resets the network budget after a fragment loads', () => {
    const { hls, emit } = fakeHls();
    const onUnrecoverable = vi.fn();
    attachHlsRecovery(hls, Ctor, onUnrecoverable);
    for (let i = 0; i < MAX_NETWORK_RECOVERIES; i += 1) emit('err', { fatal: true, type: 'networkError' });
    emit('fl', {});
    emit('err', { fatal: true, type: 'networkError' });
    expect(onUnrecoverable).not.toHaveBeenCalled();
  });

  it('recovers media errors with recoverMediaError up to the limit', () => {
    const { hls, emit } = fakeHls();
    const onUnrecoverable = vi.fn();
    attachHlsRecovery(hls, Ctor, onUnrecoverable);
    for (let i = 0; i < MAX_MEDIA_RECOVERIES; i += 1) emit('err', { fatal: true, type: 'mediaError' });
    expect(hls.recoverMediaError).toHaveBeenCalledTimes(MAX_MEDIA_RECOVERIES);
    emit('err', { fatal: true, type: 'mediaError' });
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
  });

  it('gives up immediately on other fatal error types', () => {
    const { hls, emit } = fakeHls();
    const onUnrecoverable = vi.fn();
    attachHlsRecovery(hls, Ctor, onUnrecoverable);
    emit('err', { fatal: true, type: 'muxError' });
    expect(onUnrecoverable).toHaveBeenCalledTimes(1);
  });
});
