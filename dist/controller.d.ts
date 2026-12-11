import { type MoreflowAnalyticsTrackFn, type VideoTelemetryController } from './telemetry';
import { canPlayNativeHls, loadHlsConstructor } from './hls-engine';
import type { MoreflowVideoCallbacks, PublicVideoManifest, VideoQualityLevel } from './types';
export { canPlayNativeHls, loadHlsConstructor };
/** Set when playback failed and could not be recovered automatically; cleared by `retry()`. */
export type MoreflowVideoPlaybackError = 'playback_failed';
export type MoreflowVideoControllerState = {
    attached: boolean;
    playing: boolean;
    muted: boolean;
    volume: number;
    currentTime: number;
    duration: number;
    /** End (seconds) of the buffered range containing the playhead, or the furthest buffered end. */
    bufferedEnd: number;
    playbackRate: number;
    qualityLevels: VideoQualityLevel[];
    currentQualityLevel: number;
    activeCaptionLanguage: string | null;
    heroMutedPreview: boolean;
    buffering: boolean;
    fullscreen: boolean;
    error: MoreflowVideoPlaybackError | null;
};
export type MoreflowVideoControllerOptions = {
    manifest: PublicVideoManifest;
    heroUnmuteMode?: boolean | undefined;
    mutedAutoplay?: boolean | undefined;
    initialTimeSeconds?: number | undefined;
    maxSeekSeconds?: number | null | undefined;
    seekClampEnabled?: boolean | undefined;
    getMaxSeekSeconds?: (() => number | null | undefined) | undefined;
    track?: MoreflowAnalyticsTrackFn | undefined;
    beaconUrl?: string | undefined;
    callbacks?: MoreflowVideoCallbacks | undefined;
    onStateChange?: ((state: MoreflowVideoControllerState) => void) | undefined;
};
export type MoreflowVideoController = {
    readonly telemetry: VideoTelemetryController;
    getState: () => MoreflowVideoControllerState;
    preloadHls: () => Promise<void>;
    attach: (video: HTMLVideoElement) => Promise<void>;
    play: () => Promise<void>;
    pause: () => void;
    togglePlay: () => Promise<void>;
    seek: (seconds: number) => void;
    setMaxSeekSeconds: (seconds: number | null) => void;
    setSeekClampEnabled: (enabled: boolean) => void;
    setVolume: (volume: number) => void;
    setMuted: (muted: boolean) => void;
    toggleMute: () => void;
    setPlaybackRate: (rate: number) => void;
    setQualityLevel: (levelIndex: number) => void;
    setCaptionLanguage: (language: string | null) => void;
    restartUnmuted: () => Promise<void>;
    togglePip: () => Promise<void>;
    toggleFullscreen: (container?: HTMLElement | null) => Promise<void>;
    /** Tears down the current engine and reloads the source from the last known position. */
    retry: () => Promise<void>;
    destroy: () => void;
};
/** The caption shown automatically during a muted preview: the manifest's default track, else the first one. */
export declare function pickDefaultCaption(manifest: PublicVideoManifest): PublicVideoManifest['captions'][number] | null;
/** End of the buffered range containing the playhead; falls back to the furthest buffered end. */
export declare function readBufferedEnd(video: Pick<HTMLVideoElement, 'buffered' | 'currentTime'>): number;
export declare function createMoreflowVideoController(options: MoreflowVideoControllerOptions): MoreflowVideoController;
