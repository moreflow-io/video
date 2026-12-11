import type { ReactNode } from 'react';
import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoEndCta } from './types';
export type CtaOverlayMode = 'timed' | 'ended';
export type MoreflowVideoCtaOverlayProps = {
    mode: CtaOverlayMode;
    labels: Pick<MoreflowVideoLabels, 'replay' | 'continueWatching'>;
    accentColor: string;
    /** Built-in CTA link; null when the URL is unsafe or no CTA is configured. */
    cta: HostedVideoEndCta | null;
    /** Custom CTA content from `renderCta`; takes precedence over `cta`. */
    customContent?: ReactNode;
    onCtaClick: () => void;
    onDismiss: () => void;
    onReplay: () => void;
};
export declare function MoreflowVideoCtaOverlay(props: MoreflowVideoCtaOverlayProps): import("react").JSX.Element;
