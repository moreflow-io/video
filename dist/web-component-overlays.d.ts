import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoEndCta } from './types';
export type WebOverlayActions = {
    retry: () => void;
    restartUnmuted: () => void;
    replay: () => void;
    ctaClick: () => void;
};
export type WebOverlayView = {
    labels: MoreflowVideoLabels;
    buffering: boolean;
    error: boolean;
    heroMutedPreview: boolean;
    playing: boolean;
    controlsVisible: boolean;
    title: string;
    ended: boolean;
    currentTime: number;
};
export type WebOverlays = {
    /** Nodes to append to the player figure, in stacking order. */
    nodes: readonly HTMLElement[];
    update: (view: WebOverlayView) => void;
};
export declare function createWebOverlays(endCta: HostedVideoEndCta | null, actions: WebOverlayActions): WebOverlays;
