import { type CSSProperties, type KeyboardEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createMoreflowVideoController,
  type MoreflowVideoController,
  type MoreflowVideoControllerState
} from './controller';
import { buildVideoObjectJsonLd } from './json-ld';
import { loadVideoManifest, loadVideoTranscript, parseAspectRatioCss, resolvePlayerConfig } from './manifest';
import { MoreflowVideoControls } from './react-controls';
import { MoreflowVideoTranscript } from './react-transcript';
import { parseStoryboardVtt } from './storyboard';
import type { MoreflowAnalyticsTrackFn } from './telemetry';
import type {
  FetchLike,
  HostedVideoPlayerConfig,
  MoreflowVideoCallbacks,
  PublicVideoManifest,
  ResolvedVideoPlayerConfig,
  StoryboardCue,
  VideoObjectJsonLd,
  VideoTranscriptDocument
} from './types';

function shouldSkipAnimatedPreview(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
}

function playButtonRadius(style: ResolvedVideoPlayerConfig['playButtonStyle']): string {
  if (style === 'rounded') return '12px';
  if (style === 'minimal') return '4px';
  return '9999px';
}

export type UseMoreflowVideoOptions = {
  videoId?: string | undefined;
  manifest?: PublicVideoManifest | null | undefined;
  hlsUrl?: string | undefined;
  signedHlsUrl?: string | undefined;
  posterUrl?: string | undefined;
  title?: string | undefined;
  durationSeconds?: number | null | undefined;
  mediaBaseUrl?: string | undefined;
  playerConfig?: HostedVideoPlayerConfig | null | undefined;
  transcript?: VideoTranscriptDocument | null | undefined;
  showTranscript?: boolean | undefined;
  initialTimeSeconds?: number | undefined;
  maxSeekSeconds?: number | null | undefined;
  seekClampEnabled?: boolean | undefined;
  track?: MoreflowAnalyticsTrackFn | undefined;
  beaconUrl?: string | undefined;
  fetch?: FetchLike | undefined;
  callbacks?: MoreflowVideoCallbacks | undefined;
};

export type UseMoreflowVideoResult = {
  manifest: PublicVideoManifest | null;
  transcript: VideoTranscriptDocument | null;
  config: ResolvedVideoPlayerConfig;
  storyboardCues: StoryboardCue[];
  state: MoreflowVideoControllerState;
  activated: boolean;
  ended: boolean;
  inViewport: boolean;
  showAnimatedPreview: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  activate: () => Promise<void>;
  preloadHls: () => Promise<void>;
  togglePlay: () => Promise<void>;
  seek: (seconds: number) => void;
  seekAndPlay: (seconds: number) => Promise<void>;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
  setQualityLevel: (levelIndex: number) => void;
  setCaptionLanguage: (language: string | null) => void;
  restartUnmuted: () => Promise<void>;
  togglePip: () => Promise<void>;
  toggleFullscreen: () => Promise<void>;
  recordCtaClick: (ctaId: string) => void;
};

const INITIAL_STATE: MoreflowVideoControllerState = {
  attached: false,
  playing: false,
  muted: false,
  volume: 1,
  currentTime: 0,
  duration: 0,
  playbackRate: 1,
  qualityLevels: [],
  currentQualityLevel: -1,
  activeCaptionLanguage: null,
  heroMutedPreview: false
};

export function useMoreflowVideo(options: UseMoreflowVideoOptions): UseMoreflowVideoResult {
  const [fetchedManifest, setFetchedManifest] = useState<PublicVideoManifest | null>(null);
  const directHlsUrl = options.signedHlsUrl ?? options.hlsUrl;
  const synthesizedManifest = useMemo<PublicVideoManifest | null>(() => {
    if (options.manifest || !directHlsUrl) return null;
    return {
      version: 1,
      publicKey: options.videoId ?? 'direct',
      revision: 1,
      title: options.title ?? null,
      durationSeconds: options.durationSeconds ?? null,
      aspectRatio: null,
      hlsUrl: directHlsUrl,
      posterUrl: options.posterUrl ?? '',
      previewUrl: '',
      storyboardUrl: '',
      storyboardVttUrl: '',
      playerConfig: options.playerConfig ?? null,
      chapters: [],
      captions: [],
      transcriptUrl: null,
      updatedAt: ''
    };
  }, [
    options.manifest,
    directHlsUrl,
    options.videoId,
    options.title,
    options.durationSeconds,
    options.posterUrl,
    options.playerConfig
  ]);
  const manifest = options.manifest ?? synthesizedManifest ?? fetchedManifest;

  const [fetchedTranscript, setFetchedTranscript] = useState<VideoTranscriptDocument | null>(null);
  const transcript = options.transcript ?? fetchedTranscript;

  const config = useMemo(
    () => resolvePlayerConfig(manifest?.playerConfig, options.playerConfig),
    [manifest?.playerConfig, options.playerConfig]
  );

  const [state, setState] = useState<MoreflowVideoControllerState>(() => ({
    ...INITIAL_STATE,
    duration: manifest?.durationSeconds ?? 0,
    muted: config.muted,
    heroMutedPreview: config.heroUnmuteMode
  }));
  const [activated, setActivated] = useState(false);
  const [ended, setEnded] = useState(false);
  const [inViewport, setInViewport] = useState(false);
  const [showAnimatedPreview, setShowAnimatedPreview] = useState(false);
  const [storyboardCues, setStoryboardCues] = useState<StoryboardCue[]>([]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controllerRef = useRef<MoreflowVideoController | null>(null);
  const pendingSeekSecondsRef = useRef<number | null>(null);
  const pendingRestartUnmutedRef = useRef(false);
  const callbacksRef = useRef(options.callbacks);
  callbacksRef.current = options.callbacks;
  const maxSeekRef = useRef<number | null | undefined>(options.maxSeekSeconds);
  maxSeekRef.current = options.maxSeekSeconds;

  useEffect(() => {
    if (options.manifest || directHlsUrl || !options.videoId) return;
    let cancelled = false;
    void loadVideoManifest({
      videoId: options.videoId,
      mediaBaseUrl: options.mediaBaseUrl,
      fetch: options.fetch
    })
      .then((loaded) => {
        if (!cancelled) setFetchedManifest(loaded);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [options.manifest, options.videoId, options.mediaBaseUrl, options.fetch]);

  useEffect(() => {
    if (options.transcript || !manifest?.transcriptUrl || !(options.showTranscript ?? config.showTranscript)) {
      return;
    }
    let cancelled = false;
    void loadVideoTranscript(manifest.transcriptUrl, options.fetch)
      .then((doc) => {
        if (!cancelled) setFetchedTranscript(doc);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [options.transcript, manifest?.transcriptUrl, options.showTranscript, config.showTranscript, options.fetch]);

  useEffect(() => {
    if (!manifest) return;
    controllerRef.current?.destroy();
    const ctrl = createMoreflowVideoController({
      manifest,
      heroUnmuteMode: config.heroUnmuteMode,
      mutedAutoplay: config.autoplay && config.muted,
      initialTimeSeconds: options.initialTimeSeconds,
      seekClampEnabled: options.seekClampEnabled,
      getMaxSeekSeconds: () => maxSeekRef.current,
      track: options.track,
      beaconUrl: options.beaconUrl,
      callbacks: {
        onPlay: () => {
          setEnded(false);
          callbacksRef.current?.onPlay?.();
        },
        onPause: () => callbacksRef.current?.onPause?.(),
        onTimeUpdate: (t, d) => callbacksRef.current?.onTimeUpdate?.(t, d),
        onMilestone: (m) => callbacksRef.current?.onMilestone?.(m),
        onEnded: () => {
          setEnded(true);
          callbacksRef.current?.onEnded?.();
        },
        onError: () => callbacksRef.current?.onError?.(),
        onCtaClick: (id) => callbacksRef.current?.onCtaClick?.(id),
        onEvent: (ev) => callbacksRef.current?.onEvent?.(ev)
      },
      onStateChange: (next) => setState(next)
    });
    controllerRef.current = ctrl;
    ctrl.telemetry.recordImpression(false);
    setState(ctrl.getState());
    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, [manifest, config.heroUnmuteMode, config.autoplay, config.muted, options.track, options.beaconUrl, options.initialTimeSeconds]);

  useEffect(() => {
    controllerRef.current?.setSeekClampEnabled(
      options.seekClampEnabled ?? (options.maxSeekSeconds !== undefined && options.maxSeekSeconds !== null)
    );
    controllerRef.current?.setMaxSeekSeconds(options.maxSeekSeconds ?? null);
  }, [options.seekClampEnabled, options.maxSeekSeconds]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInViewport(true);
            controllerRef.current?.telemetry.recordImpression(true);
            if ((config.posterMode === 'animated' || config.posterMode === 'hero') && !shouldSkipAnimatedPreview()) {
              setShowAnimatedPreview(true);
            }
          }
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [config.posterMode]);

  useEffect(() => {
    if (!activated || !manifest?.storyboardVttUrl) return;
    let cancelled = false;
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') return;
    void fetchImpl(manifest.storyboardVttUrl)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!cancelled && text) {
          setStoryboardCues(parseStoryboardVtt(text, manifest.storyboardUrl));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activated, manifest?.storyboardVttUrl, manifest?.storyboardUrl, options.fetch]);

  const preloadHls = useCallback(async () => {
    await controllerRef.current?.preloadHls();
  }, []);

  const activate = useCallback(async () => {
    setActivated(true);
    setEnded(false);
    const ctrl = controllerRef.current;
    const video = videoRef.current;
    if (ctrl && video) {
      await ctrl.attach(video);
      await ctrl.play().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (!activated || !videoRef.current || !controllerRef.current) return;
    const ctrl = controllerRef.current;
    if (!ctrl.getState().attached) {
      void ctrl.attach(videoRef.current).then(async () => {
        if (pendingRestartUnmutedRef.current) {
          pendingRestartUnmutedRef.current = false;
          await ctrl.restartUnmuted().catch(() => undefined);
          return;
        }
        if (pendingSeekSecondsRef.current !== null) {
          const targetSeconds = pendingSeekSecondsRef.current;
          pendingSeekSecondsRef.current = null;
          ctrl.seek(targetSeconds);
        }
        await ctrl.play().catch(() => undefined);
      });
    }
  }, [activated]);

  const togglePlay = useCallback(async () => {
    if (!activated) {
      await activate();
      return;
    }
    await controllerRef.current?.togglePlay();
  }, [activated, activate]);

  const seek = useCallback((seconds: number) => {
    controllerRef.current?.seek(seconds);
  }, []);

  const seekAndPlay = useCallback(
    async (seconds: number) => {
      if (!activated) {
        pendingSeekSecondsRef.current = seconds;
        setActivated(true);
        return;
      }
      controllerRef.current?.seek(seconds);
      if (!controllerRef.current?.getState().playing) {
        await controllerRef.current?.play().catch(() => undefined);
      }
    },
    [activated]
  );

  const setVolume = useCallback((volume: number) => controllerRef.current?.setVolume(volume), []);
  const toggleMute = useCallback(() => controllerRef.current?.toggleMute(), []);
  const setPlaybackRate = useCallback((rate: number) => controllerRef.current?.setPlaybackRate(rate), []);
  const setQualityLevel = useCallback((index: number) => controllerRef.current?.setQualityLevel(index), []);
  const setCaptionLanguage = useCallback((lang: string | null) => controllerRef.current?.setCaptionLanguage(lang), []);
  const restartUnmuted = useCallback(async () => {
    if (!activated) {
      pendingRestartUnmutedRef.current = true;
      setActivated(true);
      return;
    }
    await controllerRef.current?.restartUnmuted();
  }, [activated]);
  const togglePip = useCallback(async () => {
    await controllerRef.current?.togglePip();
  }, []);
  const toggleFullscreen = useCallback(async () => {
    await controllerRef.current?.toggleFullscreen(containerRef.current);
  }, []);
  const recordCtaClick = useCallback((ctaId: string) => {
    controllerRef.current?.telemetry.recordCtaClick(ctaId);
    callbacksRef.current?.onCtaClick?.(ctaId);
  }, []);

  return {
    manifest,
    transcript,
    config,
    storyboardCues,
    state,
    activated,
    ended,
    inViewport,
    showAnimatedPreview,
    containerRef,
    videoRef,
    activate,
    preloadHls,
    togglePlay,
    seek,
    seekAndPlay,
    setVolume,
    toggleMute,
    setPlaybackRate,
    setQualityLevel,
    setCaptionLanguage,
    restartUnmuted,
    togglePip,
    toggleFullscreen,
    recordCtaClick
  };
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
  jsonLd?: boolean | VideoObjectJsonLd | undefined;
  renderCta?: ((context: MoreflowVideoCtaSlotContext) => ReactNode) | undefined;
  track?: MoreflowAnalyticsTrackFn | undefined;
  beaconUrl?: string | undefined;
  fetch?: FetchLike | undefined;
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
      onEvent: props.onEvent
    }
  });

  const { manifest, config, state, activated, ended } = player;
  const cssAspectRatio = parseAspectRatioCss(props.aspectRatio ?? manifest?.aspectRatio);
  const showTranscriptPanel = props.showTranscript ?? config.showTranscript;

  const endCta = config.endCta;
  const isTimedCtaVisible = Boolean(
    endCta?.atSeconds !== null && endCta?.atSeconds !== undefined && state.currentTime >= endCta.atSeconds
  );
  const showCtaOverlay = Boolean((endCta || props.renderCta) && (ended || isTimedCtaVisible));

  const resolvedJsonLd = useMemo(() => {
    if (props.jsonLd === false) return null;
    if (props.jsonLd && typeof props.jsonLd === 'object') return props.jsonLd;
    if (!manifest) return null;
    return buildVideoObjectJsonLd(manifest, { transcript: player.transcript });
  }, [props.jsonLd, manifest, player.transcript]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
      return;
    }
    const key = event.key;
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
    ...props.style
  } as CSSProperties;

  return (
    <div ref={player.containerRef} className={props.className} style={accentStyle} onKeyDown={handleKeyDown} tabIndex={0}>
      {resolvedJsonLd && (
        <script
          type="application/ld+json"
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
          borderRadius: 'var(--mf-video-radius, 8px)'
        }}
      >
        {!activated ? (
          <>
            {manifest?.posterUrl && (
              <img
                src={manifest.posterUrl}
                alt={manifest.title ?? 'Video thumbnail'}
                loading="eager"
                decoding="async"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            )}
            {player.showAnimatedPreview && manifest?.previewUrl && (
              <video
                data-mf-animated-preview="true"
                src={manifest.previewUrl}
                muted
                loop
                playsInline
                autoPlay
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}
            <button
              type="button"
              aria-label={`Play ${manifest?.title ?? 'video'}`}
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
                justifyContent: 'center'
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
              playsInline
              muted={state.muted}
              loop={config.loop}
              style={{ width: '100%', height: '100%', display: 'block', background: '#000' }}
              onClick={() => void player.togglePlay()}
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

            {state.heroMutedPreview && (
              <button
                type="button"
                data-mf-hero-unmute="true"
                onClick={() => void player.restartUnmuted()}
                style={{
                  position: 'absolute',
                  top: '16px',
                  left: '16px',
                  padding: '8px 14px',
                  borderRadius: '9999px',
                  border: 'none',
                  background: 'rgba(9, 9, 11, 0.85)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 600,
                  zIndex: 4
                }}
              >
                Click for sound
              </button>
            )}

            {config.controls && (
              <MoreflowVideoControls
                config={config}
                playing={state.playing}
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
                  props.seekClampEnabled ??
                  (props.maxSeekSeconds !== undefined && props.maxSeekSeconds !== null)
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
              />
            )}
          </>
        )}

        {showCtaOverlay && (
          <div
            data-mf-video-cta-overlay="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(9, 9, 11, 0.72)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              zIndex: 5
            }}
          >
            {props.renderCta ? (
              props.renderCta({
                ctaId: endCta?.ctaId ?? 'end_cta',
                recordCtaClick: (id) => player.recordCtaClick(id ?? endCta?.ctaId ?? 'end_cta')
              })
            ) : endCta ? (
              <a
                href={endCta.url}
                target={endCta.openInNewTab ? '_blank' : undefined}
                rel={endCta.openInNewTab ? 'noopener noreferrer' : undefined}
                onClick={() => player.recordCtaClick(endCta.ctaId ?? 'end_cta')}
                style={{
                  padding: '12px 20px',
                  borderRadius: 'var(--mf-video-radius, 8px)',
                  background: `var(--mf-video-accent, ${config.accentColor})`,
                  color: '#ffffff',
                  fontWeight: 600,
                  textDecoration: 'none'
                }}
              >
                {endCta.label}
              </a>
            ) : null}
          </div>
        )}
      </figure>

      {showTranscriptPanel && player.transcript && (
        <MoreflowVideoTranscript
          transcript={player.transcript}
          currentTime={state.currentTime}
          onSeekToSegment={(start) => void player.seekAndPlay(start)}
        />
      )}
    </div>
  );
}
