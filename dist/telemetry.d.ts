import type { VideoMilestone, VideoTelemetryEvent } from './types';
export type MoreflowAnalyticsTrackFn = (name: string, properties?: Record<string, string | number | boolean>) => void;
export type VideoTelemetryOptions = {
    videoId: string;
    track?: MoreflowAnalyticsTrackFn | undefined;
    onEvent?: ((event: VideoTelemetryEvent) => void) | undefined;
    onMilestone?: ((milestone: VideoMilestone) => void) | undefined;
    beaconUrl?: string | undefined;
    flushIntervalMs?: number | undefined;
    attachLifecycleListeners?: boolean | undefined;
    now?: (() => number) | undefined;
    createViewId?: (() => string) | undefined;
};
export type VideoTelemetryController = {
    readonly viewId: string;
    recordImpression: (inViewport: boolean) => void;
    recordPlay: (mutedAutoplay: boolean) => void;
    recordProgress: (currentTime: number, duration: number, isPlaying?: boolean) => void;
    recordPause: (currentTime: number, duration: number) => void;
    recordSeek: (fromTime: number, toTime: number, duration: number) => void;
    recordEnded: (duration: number) => void;
    recordCtaClick: (ctaId: string) => void;
    flushEngagement: () => void;
    resetView: () => void;
    destroy: () => void;
};
export declare function bitmapToBucketsString(bitmap: number): string;
export declare function percentToBucketIndex(percent: number): number;
export declare function createVideoTelemetryController(options: VideoTelemetryOptions): VideoTelemetryController;
