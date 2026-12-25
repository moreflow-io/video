import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { CAPTION_STYLE_CSS } from './caption-style';
import { type MoreflowVideoLabels, type MoreflowVideoLocale, resolveVideoLabels } from './i18n';
import { buildVideoObjectJsonLd } from './json-ld';
import { isSafeHttpUrl, parseAspectRatioCss } from './manifest';
import { MoreflowVideoControls } from './react-controls';
import { MoreflowVideoCtaOverlay } from './react-cta-overlay';
import { HeroUnmutePrompt, VideoTitleBar } from './react-hero-chrome';
import { BufferingIndicator, PlaybackErrorOverlay } from './react-overlays';
import { MoreflowVideoTranscript } from './react-transcript';
import type { MoreflowAnalyticsTrackFn } from './telemetry';
import type {
  FetchLike,
  HostedVideoPlayerConfig,
  MoreflowVideoCallbacks,
  MoreflowVideoPosterFetchPriority,
  PublicVideoManifest,
  ResolvedVideoPlayerConfig,
  VideoObjectJsonLd,
  VideoTranscriptDocument,
} from './types';
import { useControlsVisibility } from './use-controls-visibility';
import { useMoreflowVideo } from './use-moreflow-video';

export { type UseMoreflowVideoOptions, type UseMoreflowVideoResult, useMoreflowVideo } from './use-moreflow-video';

function playButtonRadius(style: ResolvedVideoPlayerConfig['playButtonStyle']): string {
  if (style === 'rounded') return '12px';
  if (style === 'minimal') return '4px';
  return '9999px';
}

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

export function MoreflowVideo(props: MoreflowVideoProps) {
  const player = useMoreflowVideo({
    videoId: props.videoId,
    manifest: props.manifest,
    hlsUrl: props.hlsUrl,
    signedHlsUrl: props.signedHlsUrl,
    posterUrl: props.posterUrl,
    title: props.title,
    durationSeconds: props.durationSeconds,
    mediaBaseUrl: props.mediaBaseUrl,
    playerConfig: props.playerConfig,
    transcript: props.transcript,
    showTranscript: props.showTranscript,
    initialTimeSeconds: props.initialTimeSeconds,
    maxSeekSeconds: props.maxSeekSeconds,
    seekClampEnabled: props.seekClampEnabled,
    rememberPosition: props.rememberPosition,
    track: props.track,
    beaconUrl: props.beaconUrl,
    fetch: props.fetch,
    callbacks: {
      onPlay: props.onPlay,
      onPause: props.onPause,
      onTimeUpdate: props.onTimeUpdate,
      onMilestone: props.onMilestone,
      onEnded: props.onEnded,
      onError: props.onError,
      onCtaClick: props.onCtaClick,
      onEvent: props.onEvent,
    },
  });

  const { manifest, config, state, activated, ended } = player;
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewUrl = manifest?.previewUrl ?? '';
  const [readyPreviewUrl, setReadyPreviewUrl] = useState<string | null>(null);
  const previewReady = Boolean(previewUrl) && readyPreviewUrl === previewUrl;
  useEffect(() => {
    const previewEl = previewVideoRef.current;
    if (!previewEl || !player.showAnimatedPreview || activated) return;
    if (player.inViewport) {
      void previewEl.play().catch(() => undefined);
    } else {
      previewEl.pause();
    }
  }, [player.inViewport, player.showAnimatedPreview, activated]);
  const posterFetchPriority = props.posterFetchPriority ?? (config.posterMode === 'hero' ? 'high' : undefined);
  const controlsVisibility = useControlsVisibility(state.playing);
  const labels = useMemo(() => resolveVideoLabels(props.locale, props.labels), [props.locale, props.labels]);
  const controlsShown = config.controls && controlsVisibility.controlsVisible;
  const cssAspectRatio = parseAspectRatioCss(props.aspectRatio ?? manifest?.aspectRatio);
  const showTranscriptPanel = props.showTranscript ?? config.showTranscript;

  const endCta = config.endCta;
  const safeEndCta = endCta && isSafeHttpUrl(endCta.url) ? endCta : null;
  const isTimedCtaVisible = Boolean(
    endCta?.atSeconds !== null && endCta?.atSeconds !== undefined && state.currentTime >= endCta.atSeconds
  );
  const [timedCtaDismissed, setTimedCtaDismissed] = useState(false);
  const hasCta = Boolean(safeEndCta || props.renderCta);
  const ctaMode: 'timed' | 'ended' | null = ended
    ? 'ended'
    : hasCta && isTimedCtaVisible && !timedCtaDismissed
      ? 'timed'
      : null;
  // Rewinding before the CTA time re-arms the timed card.
  const ctaAtSeconds = endCta?.atSeconds;
  useEffect(() => {
    if (typeof ctaAtSeconds === 'number' && state.currentTime < ctaAtSeconds) setTimedCtaDismissed(false);
  }, [ctaAtSeconds, state.currentTime]);
  const replay = () => {
    setTimedCtaDismissed(false);
    void player.replay();
  };
  const ctaId = endCta?.ctaId ?? 'end_cta';
  const titleText = config.showTitle ? (manifest?.title?.trim() ?? '') : '';

  const resolvedJsonLd = useMemo(() => {
    if (props.jsonLd === false) return null;
    if (props.jsonLd && typeof props.jsonLd === 'object') return props.jsonLd;
    if (!manifest) return null;
    return buildVideoObjectJsonLd(manifest, { transcript: player.transcript });
  }, [props.jsonLd, manifest, player.transcript]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    const key = event.key;
    if (
      key === ' ' &&
      target &&
      (target.tagName === 'BUTTON' || target.tagName === 'A' || Boolean(target.closest('button, a')))
    ) {
      return;
    }
    if (key === ' ' || key === 'k') {
      event.preventDefault();
      void player.togglePlay();
    } else if (key === 'ArrowLeft') {
      event.preventDefault();
      player.seek(Math.max(0, state.currentTime - 5));
    } else if (key === 'ArrowRight') {
      event.preventDefault();
      player.seek(state.currentTime + 5);
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      player.setVolume(Math.min(1, state.volume + 0.1));
    } else if (key === 'ArrowDown') {
      event.preventDefault();
      player.setVolume(Math.max(0, state.volume - 0.1));
    } else if (key === 'm') {
      event.preventDefault();
      player.toggleMute();
    } else if (key === 'f') {
      event.preventDefault();
      void player.toggleFullscreen();
    } else if (key === 'c' && manifest?.captions.length) {
      event.preventDefault();
      const firstCaption = manifest.captions[0];
      player.setCaptionLanguage(state.activeCaptionLanguage ? null : (firstCaption?.language ?? null));
    } else if (key >= '0' && key <= '9' && state.duration > 0) {
      event.preventDefault();
      player.seek((Number(key) / 10) * state.duration);
    }
  };

  const accentStyle = {
    '--mf-video-accent': config.accentColor,
    ...props.style,
  } as CSSProperties;

  return (
    <div
      ref={player.containerRef}
      className={props.className}
      style={accentStyle}
      onKeyDown={(event) => {
        controlsVisibility.revealControls();
        handleKeyDown(event);
      }}
      tabIndex={0}
      data-mf-video-root="true"
    >
      <style>{CAPTION_STYLE_CSS}</style>
      {resolvedJsonLd && (
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD script with '<' escaped to \u003c
          dangerouslySetInnerHTML={{ __html: JSON.stringify(resolvedJsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      <figure
        style={{
          position: 'relative',
          margin: 0,
          width: '100%',
          aspectRatio: cssAspectRatio,
          backgroundColor: '#09090b',
          overflow: 'hidden',
          borderRadius: 'var(--mf-video-radius, 8px)',
          cursor: activated && !controlsVisibility.controlsVisible ? 'none' : undefined,
        }}
        data-mf-video-captions-raised={activated && controlsShown ? 'true' : 'false'}
        onPointerMove={controlsVisibility.onSurfacePointerMove}
      >
        {!activated ? (
          <>
            {isSafeHttpUrl(manifest?.posterUrl) && (
              <img
                src={manifest.posterUrl}
                alt={manifest.title ?? labels.videoThumbnail}
                loading="eager"
                decoding="async"
                fetchPriority={posterFetchPriority}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            )}
            {player.showAnimatedPreview && isSafeHttpUrl(manifest?.previewUrl) && (
              <video
                ref={previewVideoRef}
                data-mf-animated-preview="true"
                src={manifest.previewUrl}
                muted
                loop
                playsInline
                webkit-playsinline=""
                autoPlay
                preload="auto"
                onLoadedData={() => setReadyPreviewUrl(previewUrl)}
                onPlaying={() => setReadyPreviewUrl(previewUrl)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: previewReady ? 1 : 0,
                  transition: 'opacity 200ms ease-out',
                  pointerEvents: 'none',
                }}
              />
            )}
            <button
              type="button"
              aria-label={`${labels.play} ${manifest?.title ?? labels.video}`}
              onPointerEnter={() => void player.preloadHls()}
              onFocus={() => void player.preloadHls()}
              onClick={() => void player.activate()}
              style={{
                position: 'absolute',
                inset: 0,
                margin: 'auto',
                width: config.playButtonStyle === 'minimal' ? '56px' : '64px',
                height: config.playButtonStyle === 'minimal' ? '40px' : '64px',
                borderRadius: playButtonRadius(config.playButtonStyle),
                border: 'none',
                background:
                  config.playButtonStyle === 'minimal'
                    ? 'rgba(9, 9, 11, 0.72)'
                    : `var(--mf-video-accent, ${config.accentColor})`,
                color: '#ffffff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>
          </>
        ) : (
          <>
            <video
              ref={player.videoRef}
              crossOrigin="anonymous"
              playsInline
              webkit-playsinline=""
              data-mf-video-main="true"
              muted={state.muted}
              loop={config.loop}
              style={{ width: '100%', height: '100%', display: 'block', background: '#000' }}
              onPointerDown={controlsVisibility.onSurfacePointerDown}
              onClick={() => controlsVisibility.onSurfaceClick(() => void player.togglePlay())}
            >
              {manifest?.captions.map((caption) => (
                <track
                  key={caption.language}
                  kind="subtitles"
                  src={caption.vttUrl}
                  srcLang={caption.language}
                  label={caption.label}
                />
              ))}
            </video>

            {state.buffering && !state.error && <BufferingIndicator label={labels.buffering} />}
            {state.error && <PlaybackErrorOverlay labels={labels} onRetry={() => void player.retry()} />}

            {state.heroMutedPreview && (
              <HeroUnmutePrompt label={labels.clickForSound} onUnmute={() => void player.restartUnmuted()} />
            )}

            {titleText && !state.heroMutedPreview && (
              <VideoTitleBar title={titleText} visible={controlsVisibility.controlsVisible || !state.playing} />
            )}

            {config.controls && (
              <MoreflowVideoControls
                config={config}
                labels={labels}
                playing={state.playing}
                ended={ended}
                bufferedEnd={state.bufferedEnd}
                fullscreen={state.fullscreen}
                muted={state.muted}
                volume={state.volume}
                currentTime={state.currentTime}
                duration={state.duration}
                playbackRate={state.playbackRate}
                qualityLevels={state.qualityLevels}
                currentQualityLevel={state.currentQualityLevel}
                captions={manifest?.captions ?? []}
                activeCaptionLanguage={state.activeCaptionLanguage}
                chapters={manifest?.chapters ?? []}
                storyboardCues={player.storyboardCues}
                maxSeekSeconds={props.maxSeekSeconds}
                seekClampEnabled={
                  props.seekClampEnabled ?? (props.maxSeekSeconds !== undefined && props.maxSeekSeconds !== null)
                }
                onTogglePlay={() => void player.togglePlay()}
                onSeek={player.seek}
                onToggleMute={player.toggleMute}
                onVolumeChange={player.setVolume}
                onPlaybackRateChange={player.setPlaybackRate}
                onQualityChange={player.setQualityLevel}
                onCaptionChange={player.setCaptionLanguage}
                onTogglePip={() => void player.togglePip()}
                onToggleFullscreen={() => void player.toggleFullscreen()}
                visible={controlsVisibility.controlsVisible}
                onInteract={controlsVisibility.revealControls}
                onPinChange={controlsVisibility.setPinned}
              />
            )}
          </>
        )}

        {!activated && titleText && <VideoTitleBar title={titleText} visible />}

        {ctaMode && (
          <MoreflowVideoCtaOverlay
            mode={ctaMode}
            labels={labels}
            accentColor={config.accentColor}
            cta={safeEndCta}
            customContent={
              props.renderCta
                ? props.renderCta({ ctaId, recordCtaClick: (id) => player.recordCtaClick(id ?? ctaId) })
                : undefined
            }
            onCtaClick={() => player.recordCtaClick(ctaId)}
            onDismiss={() => setTimedCtaDismissed(true)}
            onReplay={replay}
          />
        )}
      </figure>

      {showTranscriptPanel && player.transcript && (
        <MoreflowVideoTranscript
          transcript={player.transcript}
          currentTime={state.currentTime}
          labels={labels}
          onSeekToSegment={(start) => void player.seekAndPlay(start)}
        />
      )}
    </div>
  );
}
