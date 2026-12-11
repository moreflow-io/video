import type { MoreflowVideoLabels } from './i18n';
import type { PublicVideoManifest, ResolvedVideoPlayerConfig } from './types';
export type WebPlayerOptions = {
    manifest: PublicVideoManifest;
    config: ResolvedVideoPlayerConfig;
    labels: MoreflowVideoLabels;
    /** Root element that receives keyboard shortcuts and goes fullscreen. */
    root: HTMLElement;
    figure: HTMLElement;
    /** Muted autoplay with the hero "click for sound" prompt (only when started without a user gesture). */
    heroUnmute: boolean;
    /** Started without a user gesture (autoplay); muted per config so browsers allow it. */
    autoStarted: boolean;
    rememberPosition: boolean;
    positionKey: string;
};
export type WebPlayerSession = {
    start: () => Promise<void>;
    setLabels: (labels: MoreflowVideoLabels) => void;
    destroy: () => void;
};
export declare function createWebPlayerSession(options: WebPlayerOptions): WebPlayerSession;
