// Playback status overlays: a subtle buffering spinner and the fatal-error retry panel.
import { MOREFLOW_VIDEO_LABELS, type MoreflowVideoLabels } from './i18n';

export type PlaybackOverlayLabels = Pick<MoreflowVideoLabels, 'buffering' | 'errorTitle' | 'errorBody' | 'retry'>;

export const DEFAULT_PLAYBACK_OVERLAY_LABELS: PlaybackOverlayLabels = MOREFLOW_VIDEO_LABELS.en;

const SPINNER_KEYFRAMES = '@keyframes mf-video-spin{to{transform:rotate(360deg)}}';

export function BufferingIndicator({ label = DEFAULT_PLAYBACK_OVERLAY_LABELS.buffering }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      data-mf-video-buffering="true"
      style={{
        position: 'absolute',
        inset: 0,
        margin: 'auto',
        width: '40px',
        height: '40px',
        pointerEvents: 'none',
        zIndex: 2,
      }}
    >
      <style>{SPINNER_KEYFRAMES}</style>
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '9999px',
          border: '3px solid rgba(255, 255, 255, 0.25)',
          borderTopColor: '#ffffff',
          animation: 'mf-video-spin 0.9s linear infinite',
        }}
      />
    </div>
  );
}

export function PlaybackErrorOverlay({
  onRetry,
  labels = DEFAULT_PLAYBACK_OVERLAY_LABELS,
}: {
  onRetry: () => void;
  labels?: PlaybackOverlayLabels;
}) {
  return (
    <div
      role="alert"
      data-mf-video-error="true"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding: '20px',
        textAlign: 'center',
        background: 'rgba(9, 9, 11, 0.85)',
        color: '#ffffff',
        zIndex: 6,
      }}
    >
      <strong style={{ fontSize: '15px' }}>{labels.errorTitle}</strong>
      <span style={{ fontSize: '13px', opacity: 0.8 }}>{labels.errorBody}</span>
      <button
        type="button"
        onClick={onRetry}
        style={{
          minWidth: '44px',
          minHeight: '44px',
          padding: '10px 20px',
          borderRadius: '9999px',
          border: 'none',
          background: 'var(--mf-video-accent, #2563eb)',
          color: '#ffffff',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {labels.retry}
      </button>
    </div>
  );
}
