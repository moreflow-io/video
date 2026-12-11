import { formatTimeLabel } from './format-time';
import { type MoreflowVideoLabels } from './i18n';
import type { HostedVideoChapter, PublicVideoManifestCaption, ResolvedVideoPlayerConfig, StoryboardCue, VideoQualityLevel } from './types';
import type { ControlsPinReason } from './use-controls-visibility';
export { formatTimeLabel };
export type MoreflowVideoControlsProps = {
    config: ResolvedVideoPlayerConfig;
    labels?: MoreflowVideoLabels | undefined;
    playing: boolean;
    ended?: boolean | undefined;
    muted: boolean;
    volume: number;
    currentTime: number;
    duration: number;
    /** End (seconds) of the buffered range around the playhead. */
    bufferedEnd?: number | undefined;
    fullscreen?: boolean | undefined;
    playbackRate: number;
    qualityLevels: readonly VideoQualityLevel[];
    currentQualityLevel: number;
    captions: readonly PublicVideoManifestCaption[];
    activeCaptionLanguage: string | null;
    chapters: readonly HostedVideoChapter[];
    storyboardCues: readonly StoryboardCue[];
    maxSeekSeconds?: number | null | undefined;
    seekClampEnabled?: boolean | undefined;
    onTogglePlay: () => void;
    onSeek: (seconds: number) => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onPlaybackRateChange: (rate: number) => void;
    onQualityChange: (levelIndex: number) => void;
    onCaptionChange: (language: string | null) => void;
    onTogglePip: () => void;
    onToggleFullscreen: () => void;
    /** False hides the controls (auto-hide); they stay mounted for a smooth fade. */
    visible?: boolean | undefined;
    /** Called on any pointer interaction so auto-hide restarts its timer. */
    onInteract?: (() => void) | undefined;
    /** Keeps the controls visible while hovered, focused, or while a menu is open. */
    onPinChange?: ((reason: ControlsPinReason, pinned: boolean) => void) | undefined;
};
export declare function MoreflowVideoControls(props: MoreflowVideoControlsProps): import("react").JSX.Element;
