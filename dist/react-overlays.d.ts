import { type MoreflowVideoLabels } from './i18n';
export type PlaybackOverlayLabels = Pick<MoreflowVideoLabels, 'buffering' | 'errorTitle' | 'errorBody' | 'retry'>;
export declare const DEFAULT_PLAYBACK_OVERLAY_LABELS: PlaybackOverlayLabels;
export declare function BufferingIndicator({ label }: {
    label?: string;
}): import("react").JSX.Element;
export declare function PlaybackErrorOverlay({ onRetry, labels, }: {
    onRetry: () => void;
    labels?: PlaybackOverlayLabels;
}): import("react").JSX.Element;
