import { type MoreflowAnalyticsTrackFn, type VideoTelemetryController } from './telemetry';
import type { MoreflowVideoCallbacks, PublicVideoManifest, VideoQualityLevel } from './types';
type HlsLevelLike = {
    height?: number;
    width?: number;
    bitrate?: number;
};
type HlsInstanceLike = {
    levels?: HlsLevelLike[];
    currentLevel: number;
    loadSource: (url: string) => void;
    attachMedia: (media: HTMLVideoElement) => void;
    on: (event: string, listener: (...args: unknown[]) => void) => void;
    destroy: () => void;
};
type HlsConstructorLike = {
    new (config?: Record<string, unknown>): HlsInstanceLike;
    isSupported: () => boolean;
    Events: {
        MANIFEST_PARSED: string;
        LEVEL_SWITCHED: string;
        ERROR: string;
    };
};
export declare function loadHlsConstructor(): Promise<HlsConstructorLike | null>;
export declare function canPlayNativeHls(video?: Pick<HTMLVideoElement, 'canPlayType'> | null): boolean;
export type MoreflowVideoControllerState = {
    attached: boolean;
    playing: boolean;
    muted: boolean;
    volume: number;
    currentTime: number;
    duration: number;
    playbackRate: number;
    qualityLevels: VideoQualityLevel[];
    currentQualityLevel: number;
    activeCaptionLanguage: string | null;
    heroMutedPreview: boolean;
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
    destroy: () => void;
};
export declare function createMoreflowVideoController(options: MoreflowVideoControllerOptions): MoreflowVideoController;
export {};
