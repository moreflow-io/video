import { type CSSProperties, type ReactNode } from 'react';
import { type MoreflowVideoLabels, type MoreflowVideoLocale } from './i18n';
import type { MoreflowAnalyticsTrackFn } from './telemetry';
import type { FetchLike, HostedVideoPlayerConfig, MoreflowVideoCallbacks, MoreflowVideoPosterFetchPriority, PublicVideoManifest, VideoObjectJsonLd, VideoTranscriptDocument } from './types';
export { type UseMoreflowVideoOptions, type UseMoreflowVideoResult, useMoreflowVideo } from './use-moreflow-video';
export type MoreflowVideoCtaSlotContext = {
    ctaId: string;
    recordCtaClick: (ctaId?: string) => void;
};
export type MoreflowVideoProps = MoreflowVideoCallbacks & {
    videoId?: string | undefined;
    manifest?: PublicVideoManifest | null | undefined;
    hlsUrl?: string | undefined;
    signedHlsUrl?: string | undefined;
    posterUrl?: string | undefined;
    title?: string | undefined;
    durationSeconds?: number | null | undefined;
    mediaBaseUrl?: string | undefined;
    aspectRatio?: string | undefined;
    playerConfig?: HostedVideoPlayerConfig | null | undefined;
    transcript?: VideoTranscriptDocument | null | undefined;
    showTranscript?: boolean | undefined;
    initialTimeSeconds?: number | undefined;
    maxSeekSeconds?: number | null | undefined;
    seekClampEnabled?: boolean | undefined;
    /** Resume where the viewer left off (localStorage); default `true`, `false` in hero unmute mode. */
    rememberPosition?: boolean | undefined;
    jsonLd?: boolean | VideoObjectJsonLd | undefined;
    renderCta?: ((context: MoreflowVideoCtaSlotContext) => ReactNode) | undefined;
    track?: MoreflowAnalyticsTrackFn | undefined;
    beaconUrl?: string | undefined;
    fetch?: FetchLike | undefined;
    /** Language of the player chrome (default `'en'`). */
    locale?: MoreflowVideoLocale | undefined;
    /** Overrides individual control strings and aria-labels. */
    labels?: Partial<MoreflowVideoLabels> | undefined;
    /** Fetch priority for the poster `<img>` (defaults to `'high'` when `posterMode` is `'hero'`). */
    posterFetchPriority?: MoreflowVideoPosterFetchPriority | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};
export declare function MoreflowVideo(props: MoreflowVideoProps): import("react").JSX.Element;
