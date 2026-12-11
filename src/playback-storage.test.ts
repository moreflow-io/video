// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPlaybackPosition,
  createPlaybackPositionWriter,
  readPlaybackPosition,
  writePlaybackPosition
} from './playback-storage';

describe('playback position storage', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('round-trips a position and ignores tiny or invalid values', () => {
    writePlaybackPosition('vid', 42.7, 100);
    expect(readPlaybackPosition('vid')).toBe(42);
    writePlaybackPosition('other', 1, 100);
    expect(readPlaybackPosition('other')).toBeNull();
    window.localStorage.setItem('moreflow-video:position:bad', 'NaN');
    expect(readPlaybackPosition('bad')).toBeNull();
  });

  it('clears the position once 95% has been watched', () => {
    writePlaybackPosition('vid', 50, 100);
    writePlaybackPosition('vid', 95, 100);
    expect(readPlaybackPosition('vid')).toBeNull();
  });

  it('is a graceful no-op when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('SecurityError');
    });
    expect(() => writePlaybackPosition('vid', 40, 100)).not.toThrow();
    expect(readPlaybackPosition('vid')).toBeNull();
    expect(() => clearPlaybackPosition('vid')).not.toThrow();
  });

  it('throttles writes during playback but flushes immediately', () => {
    let now = 0;
    const writer = createPlaybackPositionWriter('vid', () => now);
    writer.update(10, 100);
    expect(readPlaybackPosition('vid')).toBe(10);
    now = 1000;
    writer.update(20, 100);
    expect(readPlaybackPosition('vid')).toBe(10);
    writer.flush(21, 100);
    expect(readPlaybackPosition('vid')).toBe(21);
    now = 1500;
    writer.update(96, 100);
    expect(readPlaybackPosition('vid')).toBeNull();
  });
});
