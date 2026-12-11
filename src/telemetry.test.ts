// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createVideoTelemetryController } from './telemetry';

type AnalyticsStub = { track?: (name: string, properties?: Record<string, string | number | boolean>) => void; q?: unknown[][] };
const analyticsWindow = window as Window & { moreflowAnalytics?: AnalyticsStub };

function createController() {
  return createVideoTelemetryController({ videoId: 'pub_1', attachLifecycleListeners: false, createViewId: () => 'view_1' });
}

describe('telemetry window.moreflowAnalytics wiring', () => {
  afterEach(() => {
    delete analyticsWindow.moreflowAnalytics;
  });

  it('calls window.moreflowAnalytics.track when the tracker is loaded', () => {
    const track = vi.fn();
    analyticsWindow.moreflowAnalytics = { track };
    createController().recordPlay(false);
    expect(track).toHaveBeenCalledWith('video_play', { video_id: 'pub_1', view_id: 'view_1', muted_autoplay: false });
  });

  it('queues track commands on window.moreflowAnalytics.q before the tracker loads', () => {
    const stub: AnalyticsStub = { q: [] };
    analyticsWindow.moreflowAnalytics = stub;
    createController().recordImpression(true);
    expect(stub.q).toEqual([['track', 'video_impression', { video_id: 'pub_1', embed_loaded: true, in_viewport: true }]]);
  });

  it('prefers an explicit track option over the global', () => {
    const globalTrack = vi.fn();
    analyticsWindow.moreflowAnalytics = { track: globalTrack };
    const track = vi.fn();
    createVideoTelemetryController({ videoId: 'pub_1', track, attachLifecycleListeners: false }).recordCtaClick('cta');
    expect(track).toHaveBeenCalledTimes(1);
    expect(globalTrack).not.toHaveBeenCalled();
  });

  it('keeps recording when the host tracker throws', () => {
    analyticsWindow.moreflowAnalytics = {
      track: () => {
        throw new Error('tracker broke');
      }
    };
    const controller = createController();
    expect(() => controller.recordPlay(false)).not.toThrow();
  });
});
