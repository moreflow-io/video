// Top-of-frame chrome: the centered hero "click for sound" prompt and the optional title bar.
import { VolumeIcon } from './icons';

export function HeroUnmutePrompt({ label, onUnmute }: { label: string; onUnmute: () => void }) {
  return (
    <button
      type="button"
      data-mf-hero-unmute="true"
      aria-label={label}
      onClick={onUnmute}
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        minWidth: '44px',
        minHeight: '44px',
        padding: '18px 26px',
        borderRadius: '16px',
        border: '2px solid #ffffff',
        background: `var(--mf-video-accent, rgba(9, 9, 11, 0.9))`,
        color: '#ffffff',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
        cursor: 'pointer',
        fontSize: '16px',
        fontWeight: 700,
        zIndex: 4,
      }}
    >
      <span style={{ display: 'inline-flex', transform: 'scale(1.6)' }}>
        <VolumeIcon level="muted" />
      </span>
      {label}
    </button>
  );
}

export function VideoTitleBar({ title, visible }: { title: string; visible: boolean }) {
  return (
    <div
      data-mf-video-title="true"
      aria-hidden={!visible}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        padding: '12px 16px 28px',
        background: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0))',
        color: '#ffffff',
        fontSize: '15px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        opacity: visible ? 1 : 0,
        transition: 'opacity 200ms ease',
        pointerEvents: 'none',
        zIndex: 3,
      }}
    >
      {title}
    </div>
  );
}
