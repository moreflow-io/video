import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { scheduleAnimatedPreviewMount, shouldSkipAnimatedPreview } from './animated-preview';
import {
  createMoreflowVideoController,
  type MoreflowVideoController,
  type MoreflowVideoControllerState,
} from './controller';
import { isSafeHttpUrl, loadVideoManifest, loadVideoTranscript, resolvePlayerConfig } from './manifest';
import { clearPlaybackPosition, createPlaybackPositionWriter, readPlaybackPosition } from './playback-storage';
import { parseStoryboardVtt } from './storyboard';
import type { MoreflowAnalyticsTrackFn } from './telemetry';
import type {
  FetchLike,
  HostedVideoPlayerConfig,
  MoreflowVideoCallbacks,
  PublicVideoManifest,
  ResolvedVideoPlayerConfig,
  StoryboardCue,
  VideoTranscriptDocument,
} from './types';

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
  /**
   * Resume from the last position saved in localStorage (default `true`, `false` in hero unmute mode).
   * Never restores when `initialTimeSeconds` is given or seek clamping is active.
   */
  rememberPosition?: boolean | undefined;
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
  containerRef: RefObject<HTMLDivElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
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
  /** Restarts from 0:00 after the video ended (or any time). */
  replay: () => Promise<void>;
  togglePip: () => Promise<void>;
  toggleFullscreen: () => Promise<void>;
  retry: () => Promise<void>;
  recordCtaClick: (ctaId: string) => void;
};

const INITIAL_STATE: MoreflowVideoControllerState = {
  attached: false,
  playing: false,
  muted: false,
  volume: 1,
  currentTime: 0,
  duration: 0,
  bufferedEnd: 0,
  playbackRate: 1,
  qualityLevels: [],
  currentQualityLevel: -1,
  activeCaptionLanguage: null,
  heroMutedPreview: false,
  buffering: false,
  fullscreen: false,
  error: null,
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
      playerConfig: null,
      chapters: [],
      captions: [],
      transcriptUrl: null,
      updatedAt: '',
    };
  }, [options.manifest, directHlsUrl, options.videoId, options.title, options.durationSeconds, options.posterUrl]);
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
    heroMutedPreview: config.heroUnmuteMode,
  }));
  const [activated, setActivated] = useState(false);
  const [ended, setEnded] = useState(false);
  const [inViewport, setInViewport] = useState(false);
  const [showAnimatedPreview, setShowAnimatedPreview] = useState(false);
  const [storyboardCues, setStoryboardCues] = useState<StoryboardCue[]>([]);
  const [controllerVersion, setControllerVersion] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controllerRef = useRef<MoreflowVideoController | null>(null);
  const pendingSeekSecondsRef = useRef<number | null>(null);
  const pendingRestartUnmutedRef = useRef(false);
  const inViewportRef = useRef(false);
  const manifestRef = useRef(manifest);
  manifestRef.current = manifest;
  const configRef = useRef(config);
  configRef.current = config;
  const trackRef = useRef(options.track);
  trackRef.current = options.track;
  const hasTrack = Boolean(options.track);
  const callbacksRef = useRef(options.callbacks);
  callbacksRef.current = options.callbacks;
  const maxSeekRef = useRef<number | null | undefined>(options.maxSeekSeconds);
  maxSeekRef.current = options.maxSeekSeconds;
  const seekClampActive =
    options.seekClampEnabled ?? (options.maxSeekSeconds !== undefined && options.maxSeekSeconds !== null);
  const rememberPosition =
    (options.rememberPosition ?? !config.heroUnmuteMode) &&
    options.initialTimeSeconds === undefined &&
    !seekClampActive;

  useEffect(() => {
    if (options.manifest || directHlsUrl || !options.videoId) return;
    const abort = new AbortController();
    void loadVideoManifest({
      videoId: options.videoId,
      mediaBaseUrl: options.mediaBaseUrl,
      fetch: options.fetch,
      signal: abort.signal,
    })
      .then((loaded) => {
        if (!abort.signal.aborted) setFetchedManifest(loaded);
      })
      .catch(() => undefined);
    return () => {
      abort.abort();
    };
  }, [options.manifest, directHlsUrl, options.videoId, options.mediaBaseUrl, options.fetch]);

  useEffect(() => {
    if (options.transcript || !manifest?.transcriptUrl || !(options.showTranscript ?? config.showTranscript)) {
      return;
    }
    const abort = new AbortController();
    void loadVideoTranscript(manifest.transcriptUrl, { fetch: options.fetch, signal: abort.signal })
      .then((doc) => {
        if (!abort.signal.aborted) setFetchedTranscript(doc);
      })
      .catch(() => undefined);
    return () => {
      abort.abort();
    };
  }, [options.transcript, manifest?.transcriptUrl, options.showTranscript, config.showTranscript, options.fetch]);

  const mediaPublicKey = manifest?.publicKey;
  const mediaHlsUrl = manifest?.hlsUrl;

  useEffect(() => {
    void mediaPublicKey;
    const currentManifest = manifestRef.current;
    if (!currentManifest || !mediaHlsUrl) return;
    const currentConfig = configRef.current;
    const positionKey = options.videoId ?? currentManifest.publicKey;
    const positionWriter = rememberPosition ? createPlaybackPositionWriter(positionKey) : null;
    const resumeSeconds = rememberPosition ? readPlaybackPosition(positionKey) : null;
    controllerRef.current?.destroy();
    const ctrl = createMoreflowVideoController({
      manifest: currentManifest,
      heroUnmuteMode: currentConfig.heroUnmuteMode,
      mutedAutoplay: currentConfig.autoplay && currentConfig.muted,
      initialTimeSeconds: options.initialTimeSeconds ?? resumeSeconds ?? undefined,
      seekClampEnabled: options.seekClampEnabled,
      getMaxSeekSeconds: () => maxSeekRef.current,
      track: hasTrack ? (name, properties) => trackRef.current?.(name, properties) : undefined,
      beaconUrl: options.beaconUrl,
      callbacks: {
        onPlay: () => {
          setEnded(false);
          callbacksRef.current?.onPlay?.();
        },
        onPause: () => {
          const current = controllerRef.current?.getState();
          if (current) positionWriter?.flush(current.currentTime, current.duration);
          callbacksRef.current?.onPause?.();
        },
        onTimeUpdate: (t, d) => {
          positionWriter?.update(t, d);
          callbacksRef.current?.onTimeUpdate?.(t, d);
        },
        onMilestone: (m) => callbacksRef.current?.onMilestone?.(m),
        onEnded: () => {
          if (positionWriter) clearPlaybackPosition(positionKey);
          setEnded(true);
          callbacksRef.current?.onEnded?.();
        },
        onError: () => callbacksRef.current?.onError?.(),
        onCtaClick: (id) => callbacksRef.current?.onCtaClick?.(id),
        onEvent: (ev) => callbacksRef.current?.onEvent?.(ev),
      },
      onStateChange: (next) => setState(next),
    });
    controllerRef.current = ctrl;
    ctrl.telemetry.recordImpression(inViewportRef.current);
    setState(ctrl.getState());
    setControllerVersion((v) => v + 1);
    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, [
    mediaPublicKey,
    mediaHlsUrl,
    hasTrack,
    options.beaconUrl,
    options.initialTimeSeconds,
    options.videoId,
    rememberPosition,
    options.seekClampEnabled,
  ]);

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
          inViewportRef.current = entry.isIntersecting;
          setInViewport(entry.isIntersecting);
          if (entry.isIntersecting) {
            controllerRef.current?.telemetry.recordImpression(true);
          }
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const previewUrl = manifest?.previewUrl;
  useEffect(() => {
    if (
      activated ||
      showAnimatedPreview ||
      !inViewport ||
      (config.posterMode !== 'animated' && config.posterMode !== 'hero') ||
      !isSafeHttpUrl(previewUrl) ||
      shouldSkipAnimatedPreview()
    ) {
      return;
    }
    return scheduleAnimatedPreviewMount(
      () => containerRef.current?.querySelector('img') ?? null,
      () => setShowAnimatedPreview(true)
    );
  }, [activated, showAnimatedPreview, inViewport, config.posterMode, previewUrl]);

  const storyboardVttUrl = manifest?.storyboardVttUrl;
  const storyboardUrl = manifest?.storyboardUrl;
  useEffect(() => {
    if (!activated || !storyboardVttUrl || !isSafeHttpUrl(storyboardVttUrl)) return;
    let cancelled = false;
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') return;
    const abort = new AbortController();
    void fetchImpl(storyboardVttUrl, { signal: abort.signal })
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!cancelled && text) {
          setStoryboardCues(parseStoryboardVtt(text, storyboardVttUrl || storyboardUrl));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      abort.abort();
    };
  }, [activated, storyboardVttUrl, storyboardUrl, options.fetch]);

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
    void controllerVersion;
    if (!activated || !videoRef.current || !controllerRef.current) return;
    const ctrl = controllerRef.current;
    if (ctrl.getState().attached) return;
    let cancelled = false;
    void ctrl.attach(videoRef.current).then(async () => {
      if (cancelled) return;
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
    return () => {
      cancelled = true;
    };
  }, [activated, controllerVersion]);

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
  const replay = useCallback(async () => {
    setEnded(false);
    if (!activated) {
      pendingSeekSecondsRef.current = 0;
      setActivated(true);
      return;
    }
    controllerRef.current?.seek(0);
    await controllerRef.current?.play().catch(() => undefined);
  }, [activated]);
  const togglePip = useCallback(async () => {
    await controllerRef.current?.togglePip();
  }, []);
  const toggleFullscreen = useCallback(async () => {
    await controllerRef.current?.toggleFullscreen(containerRef.current);
  }, []);
  const retry = useCallback(async () => {
    await controllerRef.current?.retry();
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
    replay,
    togglePip,
    toggleFullscreen,
    retry,
    recordCtaClick,
  };
}
