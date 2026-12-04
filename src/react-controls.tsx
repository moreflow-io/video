import type { KeyboardEvent, MouseEvent } from 'react';
import { useState } from 'react';
import { findStoryboardCueAtTime } from './storyboard';
import { buildStoryboardVttCueStyle } from './storyboard-style';
import type {
  HostedVideoChapter,
  PublicVideoManifestCaption,
  ResolvedVideoPlayerConfig,
  StoryboardCue,
  VideoQualityLevel
} from './types';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export function formatTimeLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export type MoreflowVideoControlsProps = {
  config: ResolvedVideoPlayerConfig;
  playing: boolean;
  muted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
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
};

export function MoreflowVideoControls(props: MoreflowVideoControlsProps) {
  const { config, duration, currentTime } = props;
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState<number>(0);
  const [chaptersOpen, setChaptersOpen] = useState(false);

  const safeDuration = duration > 0 ? duration : 0;
  const effectiveMaxSeek =
    props.seekClampEnabled &&
    props.maxSeekSeconds !== null &&
    props.maxSeekSeconds !== undefined &&
    Number.isFinite(props.maxSeekSeconds) &&
    props.maxSeekSeconds >= 0
      ? safeDuration > 0
        ? Math.min(safeDuration, props.maxSeekSeconds)
        : props.maxSeekSeconds
      : null;
  const maxSeekPercent =
    effectiveMaxSeek !== null && safeDuration > 0
      ? Math.min(100, Math.max(0, (effectiveMaxSeek / safeDuration) * 100))
      : 100;
  const rawProgressPercent = safeDuration > 0 ? Math.min(100, Math.max(0, (currentTime / safeDuration) * 100)) : 0;
  const progressPercent = effectiveMaxSeek !== null ? Math.min(maxSeekPercent, rawProgressPercent) : rawProgressPercent;
  const hoverCue = hoverTime !== null ? findStoryboardCueAtTime(props.storyboardCues, hoverTime) : null;

  const clampTarget = (target: number): number => {
    const bounded = Math.max(0, safeDuration > 0 ? Math.min(safeDuration, target) : target);
    return effectiveMaxSeek !== null ? Math.min(bounded, effectiveMaxSeek) : bounded;
  };

  const handleSliderMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const target = clampTarget(ratio * safeDuration);
    setHoverPercent((target / safeDuration) * 100);
    setHoverTime(target);
  };

  const handleSliderClick = (event: MouseEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    props.onSeek(clampTarget(ratio * safeDuration));
  };

  const handleSliderKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      props.onSeek(clampTarget(currentTime + 5));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      props.onSeek(clampTarget(currentTime - 5));
    } else if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      props.onSeek(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      props.onSeek(clampTarget(safeDuration));
    }
  };

  return (
    <div
      data-mf-video-controls="true"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        padding: '24px 12px 10px',
        background: 'linear-gradient(transparent, rgba(0, 0, 0, 0.82))',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        zIndex: 3
      }}
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(currentTime)}
        aria-valuetext={`${formatTimeLabel(currentTime)} of ${formatTimeLabel(safeDuration)}`}
        onMouseMove={handleSliderMouseMove}
        onMouseLeave={() => setHoverTime(null)}
        onClick={handleSliderClick}
        onKeyDown={handleSliderKeyDown}
        style={{
          position: 'relative',
          height: '14px',
          display: 'flex',
          alignItems: 'center',
          cursor: 'pointer'
        }}
      >
        {hoverTime !== null && (
          <div
            data-mf-storyboard-tooltip="true"
            style={{
              position: 'absolute',
              bottom: '20px',
              left: `${hoverPercent}%`,
              transform: 'translateX(-50%)',
              background: '#09090b',
              borderRadius: '4px',
              padding: '3px',
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '2px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.45)'
            }}
          >
            {hoverCue && <div style={buildStoryboardVttCueStyle(hoverCue)} />}
            <span style={{ fontSize: '11px', lineHeight: 1.2 }}>{formatTimeLabel(hoverTime)}</span>
          </div>
        )}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '4px',
            borderRadius: '9999px',
            background: 'rgba(255, 255, 255, 0.3)'
          }}
        >
          <div
            style={{
              width: `${progressPercent}%`,
              height: '100%',
              borderRadius: '9999px',
              background: `var(--mf-video-accent, ${config.accentColor})`
            }}
          />
          {config.showChapters &&
            safeDuration > 0 &&
            props.chapters.map((chapter) => {
              const markerLeft = Math.min(100, Math.max(0, (chapter.startSeconds / safeDuration) * 100));
              return (
                <span
                  key={`${chapter.startSeconds}-${chapter.title}`}
                  title={chapter.title}
                  data-mf-chapter-marker="true"
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    left: `${markerLeft}%`,
                    width: '3px',
                    height: '8px',
                    borderRadius: '1px',
                    background: '#ffffff',
                    transform: 'translateX(-50%)'
                  }}
                />
              );
            })}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {config.controlToggles.play && (
            <button
              type="button"
              onClick={props.onTogglePlay}
              aria-label={props.playing ? 'Pause' : 'Play'}
              style={controlButtonStyle}
            >
              {props.playing ? 'Pause' : 'Play'}
            </button>
          )}
          {config.controlToggles.volume && (
            <>
              <button
                type="button"
                onClick={props.onToggleMute}
                aria-label={props.muted ? 'Unmute' : 'Mute'}
                style={controlButtonStyle}
              >
                {props.muted || props.volume === 0 ? 'Unmute' : 'Mute'}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={props.muted ? 0 : props.volume}
                aria-label="Volume"
                onChange={(e) => props.onVolumeChange(Number(e.target.value))}
                style={{ width: '56px', accentColor: `var(--mf-video-accent, ${config.accentColor})` }}
              />
            </>
          )}
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatTimeLabel(currentTime)} / {formatTimeLabel(safeDuration)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative' }}>
          {config.controlToggles.chapters && config.showChapters && props.chapters.length > 0 && (
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setChaptersOpen((prev) => !prev)}
                aria-label="Chapters"
                aria-expanded={chaptersOpen}
                style={controlButtonStyle}
              >
                Chapters
              </button>
              {chaptersOpen && (
                <div
                  role="menu"
                  data-mf-chapters-menu="true"
                  style={{
                    position: 'absolute',
                    bottom: '28px',
                    right: 0,
                    minWidth: '180px',
                    background: '#18181b',
                    border: '1px solid rgba(255,255,255,0.16)',
                    borderRadius: '6px',
                    padding: '4px',
                    zIndex: 10
                  }}
                >
                  {props.chapters.map((chapter) => (
                    <button
                      key={`${chapter.startSeconds}-${chapter.title}`}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        props.onSeek(chapter.startSeconds);
                        setChaptersOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '6px 8px',
                        background: 'transparent',
                        color: '#ffffff',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: '12px'
                      }}
                    >
                      <span>{chapter.title}</span>
                      <span style={{ opacity: 0.7 }}>{formatTimeLabel(chapter.startSeconds)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {config.controlToggles.captions && props.captions.length > 0 && (
            <select
              aria-label="Captions"
              value={props.activeCaptionLanguage ?? ''}
              onChange={(e) => props.onCaptionChange(e.target.value || null)}
              style={controlSelectStyle}
            >
              <option value="">CC Off</option>
              {props.captions.map((caption) => (
                <option key={caption.language} value={caption.language}>
                  {caption.label}
                </option>
              ))}
            </select>
          )}

          {config.controlToggles.speed && (
            <select
              aria-label="Playback speed"
              value={String(props.playbackRate)}
              onChange={(e) => props.onPlaybackRateChange(Number(e.target.value))}
              style={controlSelectStyle}
            >
              {SPEED_OPTIONS.map((rate) => (
                <option key={rate} value={String(rate)}>
                  {rate}x
                </option>
              ))}
            </select>
          )}

          {config.controlToggles.quality && props.qualityLevels.length > 0 && (
            <select
              aria-label="Video quality"
              value={String(props.currentQualityLevel)}
              onChange={(e) => props.onQualityChange(Number(e.target.value))}
              style={controlSelectStyle}
            >
              <option value="-1">Auto</option>
              {props.qualityLevels.map((lvl) => (
                <option key={lvl.index} value={String(lvl.index)}>
                  {lvl.label}
                </option>
              ))}
            </select>
          )}

          {config.controlToggles.pip && (
            <button type="button" onClick={props.onTogglePip} aria-label="Picture in Picture" style={controlButtonStyle}>
              PiP
            </button>
          )}

          {config.controlToggles.fullscreen && (
            <button type="button" onClick={props.onToggleFullscreen} aria-label="Fullscreen" style={controlButtonStyle}>
              Fullscreen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const controlButtonStyle = {
  background: 'rgba(255, 255, 255, 0.14)',
  color: '#ffffff',
  border: 'none',
  borderRadius: '4px',
  padding: '4px 8px',
  cursor: 'pointer',
  fontSize: '12px'
} as const;

const controlSelectStyle = {
  background: 'rgba(24, 24, 27, 0.9)',
  color: '#ffffff',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  borderRadius: '4px',
  padding: '3px 6px',
  fontSize: '12px'
} as const;
