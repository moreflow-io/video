// Call-to-action surfaces: a dismissible corner card for timed mid-video CTAs (playback continues
// underneath) and the full end-of-video overlay with a Replay button.
import type { ReactNode } from 'react';
import type { MoreflowVideoLabels } from './i18n';
import { ReplayIcon } from './icons';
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

const BUTTON_BASE = {
  minHeight: '44px',
  padding: '10px 18px',
  borderRadius: 'var(--mf-video-radius, 8px)',
  fontWeight: 600,
  fontSize: '14px',
  cursor: 'pointer',
} as const;

function CtaContent({ props }: { props: MoreflowVideoCtaOverlayProps }) {
  if (props.customContent !== undefined && props.customContent !== null) return <>{props.customContent}</>;
  const cta = props.cta;
  if (!cta) return null;
  return (
    <a
      href={cta.url.trim()}
      target={cta.openInNewTab ? '_blank' : undefined}
      rel={cta.openInNewTab ? 'noopener noreferrer' : undefined}
      onClick={props.onCtaClick}
      data-mf-video-cta-link="true"
      style={{
        ...BUTTON_BASE,
        display: 'inline-flex',
        alignItems: 'center',
        background: `var(--mf-video-accent, ${props.accentColor})`,
        color: '#ffffff',
        textDecoration: 'none',
      }}
    >
      {cta.label}
    </a>
  );
}

export function MoreflowVideoCtaOverlay(props: MoreflowVideoCtaOverlayProps) {
  if (props.mode === 'timed') {
    return (
      <aside
        data-mf-video-cta-card="true"
        style={{
          position: 'absolute',
          right: '12px',
          bottom: '72px',
          maxWidth: 'min(320px, calc(100% - 24px))',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px',
          padding: '12px',
          borderRadius: 'var(--mf-video-radius, 8px)',
          background: 'rgba(9, 9, 11, 0.88)',
          color: '#ffffff',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          zIndex: 5,
        }}
      >
        <CtaContent props={props} />
        <button
          type="button"
          data-mf-video-cta-dismiss="true"
          onClick={props.onDismiss}
          style={{
            ...BUTTON_BASE,
            border: '1px solid rgba(255, 255, 255, 0.4)',
            background: 'transparent',
            color: '#ffffff',
          }}
        >
          {props.labels.continueWatching}
        </button>
      </aside>
    );
  }

  return (
    <div
      data-mf-video-cta-overlay="true"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(9, 9, 11, 0.72)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        padding: '20px',
        zIndex: 5,
      }}
    >
      <CtaContent props={props} />
      <button
        type="button"
        data-mf-video-replay="true"
        onClick={props.onReplay}
        style={{
          ...BUTTON_BASE,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          border: 'none',
          background: 'rgba(255, 255, 255, 0.16)',
          color: '#ffffff',
        }}
      >
        <ReplayIcon />
        {props.labels.replay}
      </button>
    </div>
  );
}
