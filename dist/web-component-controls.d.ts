import type { MoreflowVideoControllerState } from './controller';
import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoChapter, PublicVideoManifestCaption, ResolvedVideoPlayerConfig, StoryboardCue } from './types';
import { type SettingsActions } from './web-component-menus';
import type { WebControlsPinReason } from './web-component-visibility';
export type WebControlActions = SettingsActions & {
    togglePlay: () => void;
    seek: (seconds: number) => void;
    toggleMute: () => void;
    setVolume: (volume: number) => void;
    togglePip: () => void;
    toggleFullscreen: () => void;
};
export type WebControlsView = {
    state: MoreflowVideoControllerState;
    labels: MoreflowVideoLabels;
    ended: boolean;
    visible: boolean;
    captions: readonly PublicVideoManifestCaption[];
    chapters: readonly HostedVideoChapter[];
};
export type WebControls = {
    element: HTMLDivElement;
    update: (view: WebControlsView) => void;
    setStoryboardCues: (cues: readonly StoryboardCue[]) => void;
};
export declare function createWebControls(config: ResolvedVideoPlayerConfig, actions: WebControlActions, onPinChange: (reason: WebControlsPinReason, pinned: boolean) => void, onInteract: () => void): WebControls;
