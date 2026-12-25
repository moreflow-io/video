import type { KeyboardEvent } from 'react';
import { useRef, useState } from 'react';
import type { MoreflowVideoLabels } from './i18n';
import { formatTimeLabel } from './format-time';
import { clampTooltipLeft, percentOf } from './scrubber-geometry';
import { findStoryboardCueAtTime } from './storyboard';
import { buildStoryboardVttCueStyle } from './storyboard-style';
import type { HostedVideoChapter, StoryboardCue } from './types';
import { usePointerScrub } from './use-pointer-scrub';

/** Width of the time-only tooltip when no storyboard thumbnail is available. */
const TEXT_TOOLTIP_WIDTH = 52;
const TOOLTIP_PADDING = 3;

export type MoreflowVideoScrubberProps = {
  accentColor: string;
  labels: MoreflowVideoLabels;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  chapters: readonly HostedVideoChapter[];
  showChapters: boolean;
  storyboardCues: readonly StoryboardCue[];
  maxSeekSeconds?: number | null | undefined;
  seekClampEnabled?: boolean | undefined;
  onSeek: (seconds: number) => void;
};

export { clampTooltipLeft };

export function MoreflowVideoScrubber(props: MoreflowVideoScrubberProps) {
  const { duration, currentTime, labels } = props;
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const safeDuration = duration > 0 ? duration : 0;
  const maxSeek = props.maxSeekSeconds;
  const effectiveMaxSeek =
    props.seekClampEnabled && maxSeek !== null && maxSeek !== undefined && Number.isFinite(maxSeek) && maxSeek >= 0
      ? safeDuration > 0
        ? Math.min(safeDuration, maxSeek)
        : maxSeek
      : null;
  const rawProgress = percentOf(currentTime, safeDuration);
  const progressPercent =
    effectiveMaxSeek !== null ? Math.min(percentOf(effectiveMaxSeek, safeDuration), rawProgress) : rawProgress;
  const bufferedPercent = Math.max(progressPercent, percentOf(props.bufferedEnd, safeDuration));
  const hoverCue = hoverTime !== null ? findStoryboardCueAtTime(props.storyboardCues, hoverTime) : null;
  const accent = `var(--mf-video-accent, ${props.accentColor})`;
  const active = hoverTime !== null || focused;

  const clampTarget = (target: number): number => {
    const bounded = Math.max(0, safeDuration > 0 ? Math.min(safeDuration, target) : target);
    return effectiveMaxSeek !== null ? Math.min(bounded, effectiveMaxSeek) : bounded;
  };

  const scrub = usePointerScrub({
    resolveTarget: (ratio) => (safeDuration > 0 ? clampTarget(ratio * safeDuration) : null),
    onSeek: props.onSeek,
    onHover: (target) => {
      if (target === null || safeDuration <= 0) {
        setHoverTime(null);
        return;
      }
      setTrackWidth(trackRef.current?.getBoundingClientRect().width ?? 0);
      setHoverTime(target);
    },
  });

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    const targets: Record<string, number> = {
      ArrowRight: currentTime + 5,
      ArrowLeft: currentTime - 5,
      Home: 0,
      End: safeDuration,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    props.onSeek(clampTarget(target));
  };

  const tooltipWidth = hoverCue ? hoverCue.w + TOOLTIP_PADDING * 2 : TEXT_TOOLTIP_WIDTH;
  const hoverPercent = hoverTime !== null ? percentOf(hoverTime, safeDuration) : 0;
  const tooltipLeft =
    trackWidth > 0
      ? `${clampTooltipLeft((hoverPercent / 100) * trackWidth, tooltipWidth, trackWidth)}px`
      : `${hoverPercent}%`;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={labels.seek}
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(currentTime)}
      aria-valuetext={`${formatTimeLabel(currentTime)} ${labels.timeOf} ${formatTimeLabel(safeDuration)}`}
      data-mf-video-scrubber="true"
      {...scrub}
      onKeyDown={handleKeyDown}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        position: 'relative',
        height: '44px',
        margin: '-16px 0 -12px',
        display: 'flex',
        alignItems: 'center',
        cursor: 'pointer',
        touchAction: 'none',
        outline: 'none',
      }}
    >
      {hoverTime !== null && (
        <div
          data-mf-storyboard-tooltip="true"
          style={{
            position: 'absolute',
            bottom: '38px',
            left: tooltipLeft,
            transform: 'translateX(-50%)',
            minWidth: hoverCue ? undefined : `${TEXT_TOOLTIP_WIDTH}px`,
            background: 'rgba(9, 9, 11, 0.92)',
            borderRadius: '6px',
            padding: `${TOOLTIP_PADDING}px`,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '2px',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
            boxSizing: 'border-box',
          }}
        >
          {hoverCue && <div style={{ ...buildStoryboardVttCueStyle(hoverCue), borderRadius: '4px' }} />}
          <span style={{ fontSize: '12px', lineHeight: 1.3, fontVariantNumeric: 'tabular-nums' }}>
            {formatTimeLabel(hoverTime)}
          </span>
        </div>
      )}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: active ? '6px' : '4px',
          borderRadius: '9999px',
          background: 'rgba(255, 255, 255, 0.24)',
          transition: 'height 0.15s ease',
        }}
      >
        <div
          data-mf-video-buffered="true"
          style={{
            position: 'absolute',
            inset: '0 auto 0 0',
            width: `${bufferedPercent}%`,
            borderRadius: '9999px',
            background: 'rgba(255, 255, 255, 0.4)',
          }}
        />
        {hoverTime !== null && (
          <div
            style={{
              position: 'absolute',
              inset: '0 auto 0 0',
              width: `${hoverPercent}%`,
              borderRadius: '9999px',
              background: 'rgba(255, 255, 255, 0.18)',
            }}
          />
        )}
        <div
          data-mf-video-progress="true"
          style={{
            position: 'absolute',
            inset: '0 auto 0 0',
            width: `${progressPercent}%`,
            borderRadius: '9999px',
            background: accent,
          }}
        />
        {props.showChapters &&
          safeDuration > 0 &&
          props.chapters
            .filter((chapter) => chapter.startSeconds > 0)
            .map((chapter) => (
              <span
                key={`${chapter.startSeconds}-${chapter.title}`}
                title={chapter.title}
                data-mf-chapter-marker="true"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${percentOf(chapter.startSeconds, safeDuration)}%`,
                  width: '3px',
                  background: 'rgba(9, 9, 11, 0.85)',
                  transform: 'translateX(-50%)',
                }}
              />
            ))}
        <span
          data-mf-video-thumb="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: `${progressPercent}%`,
            width: '14px',
            height: '14px',
            borderRadius: '9999px',
            background: accent,
            boxShadow: '0 0 0 3px rgba(255, 255, 255, 0.9)',
            transform: `translate(-50%, -50%) scale(${active ? 1 : 0})`,
            transition: 'transform 0.15s ease',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
}
