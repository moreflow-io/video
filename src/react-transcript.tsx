import { useState } from 'react';
import { formatTimeLabel } from './format-time';
import { MOREFLOW_VIDEO_LABELS, type MoreflowVideoLabels } from './i18n';
import type { VideoTranscriptDocument } from './types';

export type MoreflowVideoTranscriptProps = {
  transcript: VideoTranscriptDocument;
  currentTime: number;
  onSeekToSegment: (startSeconds: number) => void;
  labels?: Pick<MoreflowVideoLabels, 'transcript' | 'showTranscript' | 'hideTranscript'> | undefined;
};

export function MoreflowVideoTranscript(props: MoreflowVideoTranscriptProps) {
  const [expanded, setExpanded] = useState(true);
  const labels = props.labels ?? MOREFLOW_VIDEO_LABELS.en;

  return (
    <section
      aria-label={labels.transcript}
      data-mf-video-transcript="true"
      style={{
        marginTop: '12px',
        border: '1px solid rgba(113, 113, 122, 0.28)',
        borderRadius: 'var(--mf-video-radius, 8px)',
        padding: '10px 12px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <strong style={{ fontSize: '14px' }}>{labels.transcript}</strong>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            fontSize: '12px',
            textDecoration: 'underline',
          }}
        >
          {expanded ? labels.hideTranscript : labels.showTranscript}
        </button>
      </div>
      {expanded && (
        <div
          style={{
            marginTop: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            maxHeight: '240px',
            overflowY: 'auto',
          }}
        >
          {props.transcript.segments.map((segment, index) => {
            const active = props.currentTime >= segment.start && props.currentTime < segment.end;
            return (
              <button
                key={`${segment.start}-${index}`}
                type="button"
                onClick={() => props.onSeekToSegment(segment.start)}
                style={{
                  display: 'flex',
                  gap: '10px',
                  alignItems: 'baseline',
                  textAlign: 'left',
                  padding: '6px 8px',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  background: active ? 'rgba(37, 99, 235, 0.12)' : 'transparent',
                  color: 'inherit',
                  fontSize: '13px',
                }}
              >
                <span style={{ fontVariantNumeric: 'tabular-nums', opacity: 0.7, flexShrink: 0 }}>
                  {formatTimeLabel(segment.start)}
                </span>
                <span>{segment.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
