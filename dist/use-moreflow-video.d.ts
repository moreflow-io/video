import { type RefObject } from 'react';
import { type MoreflowVideoControllerState } from './controller';
import type { MoreflowAnalyticsTrackFn } from './telemetry';
import type { FetchLike, HostedVideoPlayerConfig, MoreflowVideoCallbacks, PublicVideoManifest, ResolvedVideoPlayerConfig, StoryboardCue, VideoTranscriptDocument } from './types';
export type UseMoreflowVideoOptions = {
    videoId?: string | undefined;
    manifest?: PublicVideoManifest | null | undefined;
    hlsUrl?: string | undefined;
    signedHlsUrl?: string | undefined;
    posterUrl?: string | undefined;
    title?: string | undefined;
    durationSeconds?: number | null | undefined;
    mediaBaseUrl?: string | undefined;
    playerConfig?: HostedVideoPlayerConfig | null | undefined;
    transcript?: VideoTranscriptDocument | null | undefined;
    showTranscript?: boolean | undefined;
    initialTimeSeconds?: number | undefined;
    maxSeekSeconds?: number | null | undefined;
    seekClampEnabled?: boolean | undefined;
    /**
     * Resume from the last position saved in localStorage (default `true`, `false` in hero unmute mode).
     * Never restores when `initialTimeSeconds` is given or seek clamping is active.
     */
    rememberPosition?: boolean | undefined;
    track?: MoreflowAnalyticsTrackFn | undefined;
    beaconUrl?: string | undefined;
    fetch?: FetchLike | undefined;
    callbacks?: MoreflowVideoCallbacks | undefined;
};
export type UseMoreflowVideoResult = {
    manifest: PublicVideoManifest | null;
    transcript: VideoTranscriptDocument | null;
    config: ResolvedVideoPlayerConfig;
    storyboardCues: StoryboardCue[];
    state: MoreflowVideoControllerState;
    activated: boolean;
    ended: boolean;
    inViewport: boolean;
    showAnimatedPreview: boolean;
    containerRef: RefObject<HTMLDivElement | null>;
    videoRef: RefObject<HTMLVideoElement | null>;
    activate: () => Promise<void>;
    preloadHls: () => Promise<void>;
    togglePlay: () => Promise<void>;
    seek: (seconds: number) => void;
    seekAndPlay: (seconds: number) => Promise<void>;
    setVolume: (volume: number) => void;
    toggleMute: () => void;
    setPlaybackRate: (rate: number) => void;
    setQualityLevel: (levelIndex: number) => void;
    setCaptionLanguage: (language: string | null) => void;
    restartUnmuted: () => Promise<void>;
    /** Restarts from 0:00 after the video ended (or any time). */
    replay: () => Promise<void>;
    togglePip: () => Promise<void>;
    toggleFullscreen: () => Promise<void>;
    retry: () => Promise<void>;
    recordCtaClick: (ctaId: string) => void;
};
export declare function useMoreflowVideo(options: UseMoreflowVideoOptions): UseMoreflowVideoResult;
