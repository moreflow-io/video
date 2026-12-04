import { createVideoTelemetryController, type MoreflowAnalyticsTrackFn, type VideoTelemetryController } from './telemetry';
import type { MoreflowVideoCallbacks, PublicVideoManifest, VideoQualityLevel } from './types';

type HlsLevelLike = {
  height?: number;
  width?: number;
  bitrate?: number;
};

type HlsInstanceLike = {
  levels?: HlsLevelLike[];
  currentLevel: number;
  loadSource: (url: string) => void;
  attachMedia: (media: HTMLVideoElement) => void;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  destroy: () => void;
};

type HlsConstructorLike = {
  new (config?: Record<string, unknown>): HlsInstanceLike;
  isSupported: () => boolean;
  Events: {
    MANIFEST_PARSED: string;
    LEVEL_SWITCHED: string;
    ERROR: string;
  };
};

let hlsModulePromise: Promise<HlsConstructorLike | null> | null = null;

export function loadHlsConstructor(): Promise<HlsConstructorLike | null> {
  if (!hlsModulePromise) {
    hlsModulePromise = import('hls.js')
      .then((mod) => {
        const ctor = (mod as unknown as { default?: HlsConstructorLike }).default ?? (mod as unknown as HlsConstructorLike);
        return ctor && typeof ctor.isSupported === 'function' ? ctor : null;
      })
      .catch(() => null);
  }
  return hlsModulePromise;
}

export function canPlayNativeHls(video?: Pick<HTMLVideoElement, 'canPlayType'> | null): boolean {
  if (!video || typeof video.canPlayType !== 'function') return false;
  return (
    video.canPlayType('application/vnd.apple.mpegurl') !== '' ||
    video.canPlayType('application/x-mpegURL') !== ''
  );
}

export type MoreflowVideoControllerState = {
  attached: boolean;
  playing: boolean;
  muted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  playbackRate: number;
  qualityLevels: VideoQualityLevel[];
  currentQualityLevel: number;
  activeCaptionLanguage: string | null;
  heroMutedPreview: boolean;
};

export type MoreflowVideoControllerOptions = {
  manifest: PublicVideoManifest;
  heroUnmuteMode?: boolean | undefined;
  mutedAutoplay?: boolean | undefined;
  initialTimeSeconds?: number | undefined;
  maxSeekSeconds?: number | null | undefined;
  seekClampEnabled?: boolean | undefined;
  getMaxSeekSeconds?: (() => number | null | undefined) | undefined;
  track?: MoreflowAnalyticsTrackFn | undefined;
  beaconUrl?: string | undefined;
  callbacks?: MoreflowVideoCallbacks | undefined;
  onStateChange?: ((state: MoreflowVideoControllerState) => void) | undefined;
};

export type MoreflowVideoController = {
  readonly telemetry: VideoTelemetryController;
  getState: () => MoreflowVideoControllerState;
  preloadHls: () => Promise<void>;
  attach: (video: HTMLVideoElement) => Promise<void>;
  play: () => Promise<void>;
  pause: () => void;
  togglePlay: () => Promise<void>;
  seek: (seconds: number) => void;
  setMaxSeekSeconds: (seconds: number | null) => void;
  setSeekClampEnabled: (enabled: boolean) => void;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
  setQualityLevel: (levelIndex: number) => void;
  setCaptionLanguage: (language: string | null) => void;
  restartUnmuted: () => Promise<void>;
  togglePip: () => Promise<void>;
  toggleFullscreen: (container?: HTMLElement | null) => Promise<void>;
  destroy: () => void;
};

export function createMoreflowVideoController(options: MoreflowVideoControllerOptions): MoreflowVideoController {
  const telemetry = createVideoTelemetryController({
    videoId: options.manifest.publicKey,
    track: options.track,
    beaconUrl: options.beaconUrl,
    onEvent: options.callbacks?.onEvent,
    onMilestone: options.callbacks?.onMilestone
  });

  let videoEl: HTMLVideoElement | null = null;
  let hlsInstance: HlsInstanceLike | null = null;
  let lastKnownTime = 0;
  let cleanupListeners: (() => void) | null = null;
  let destroyed = false;
  let attachSeq = 0;
  let maxSeekOverride: number | null | undefined = options.maxSeekSeconds;
  let clampEnabled =
    options.seekClampEnabled ??
    ((options.maxSeekSeconds !== undefined && options.maxSeekSeconds !== null) ||
      options.getMaxSeekSeconds !== undefined);
  let initialSeekApplied = false;

  const resolveMaxSeek = (): number | null => {
    if (!clampEnabled) return null;
    const raw = options.getMaxSeekSeconds ? options.getMaxSeekSeconds() : maxSeekOverride;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      return raw;
    }
    return null;
  };

  const clampSeekTarget = (seconds: number, duration: number): number => {
    let clamped = Math.max(0, duration > 0 ? Math.min(duration, seconds) : seconds);
    const maxSeek = resolveMaxSeek();
    if (maxSeek !== null) {
      clamped = Math.min(clamped, maxSeek);
    }
    return clamped;
  };

  const state: MoreflowVideoControllerState = {
    attached: false,
    playing: false,
    muted: Boolean(options.mutedAutoplay || options.heroUnmuteMode),
    volume: 1,
    currentTime: 0,
    duration: options.manifest.durationSeconds ?? 0,
    playbackRate: 1,
    qualityLevels: [],
    currentQualityLevel: -1,
    activeCaptionLanguage: null,
    heroMutedPreview: Boolean(options.heroUnmuteMode)
  };

  const notify = (): void => {
    options.onStateChange?.({ ...state, qualityLevels: [...state.qualityLevels] });
  };

  const preloadHls = async (): Promise<void> => {
    if (typeof document === 'undefined') return;
    const probe = videoEl ?? document.createElement('video');
    if (canPlayNativeHls(probe)) return;
    await loadHlsConstructor();
  };

  const detachVideoListeners = (): void => {
    cleanupListeners?.();
    cleanupListeners = null;
  };

  const attach = async (video: HTMLVideoElement): Promise<void> => {
    if (destroyed) return;
    if (videoEl === video && state.attached) return;
    const seq = ++attachSeq;
    detachVideoListeners();
    hlsInstance?.destroy();
    hlsInstance = null;
    videoEl = video;
    state.attached = true;

    const onPlay = (): void => {
      state.playing = true;
      telemetry.recordPlay(Boolean(video.muted && (options.mutedAutoplay || state.heroMutedPreview)));
      options.callbacks?.onPlay?.();
      notify();
    };
    const onPause = (): void => {
      state.playing = false;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : state.duration;
      telemetry.recordPause(video.currentTime, dur);
      options.callbacks?.onPause?.();
      notify();
    };
    const onTimeUpdate = (): void => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : state.duration;
      state.currentTime = video.currentTime;
      state.duration = dur;
      lastKnownTime = video.currentTime;
      telemetry.recordProgress(video.currentTime, dur, !video.paused);
      options.callbacks?.onTimeUpdate?.(video.currentTime, dur);
      notify();
    };
    const onSeeked = (): void => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : state.duration;
      telemetry.recordSeek(lastKnownTime, video.currentTime, dur);
      lastKnownTime = video.currentTime;
      state.currentTime = video.currentTime;
      notify();
    };
    const onSeeking = (): void => {
      const maxSeek = resolveMaxSeek();
      if (maxSeek !== null && video.currentTime > maxSeek) {
        video.currentTime = maxSeek;
        state.currentTime = maxSeek;
        notify();
      }
    };
    const onEnded = (): void => {
      state.playing = false;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : state.duration;
      telemetry.recordEnded(dur);
      options.callbacks?.onEnded?.();
      notify();
    };
    const onError = (): void => {
      options.callbacks?.onError?.();
    };
    const applyInitialTime = (): void => {
      if (initialSeekApplied) return;
      const init = options.initialTimeSeconds;
      if (typeof init !== 'number' || !Number.isFinite(init) || init <= 0) {
        initialSeekApplied = true;
        return;
      }
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : state.duration;
      const clamped = clampSeekTarget(init, dur);
      video.currentTime = clamped;
      state.currentTime = clamped;
      lastKnownTime = clamped;
      initialSeekApplied = true;
      notify();
    };
    const onLoadedMetadata = (): void => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        state.duration = video.duration;
      }
      applyInitialTime();
      notify();
    };
    const onVolumeChange = (): void => {
      state.muted = video.muted;
      state.volume = video.volume;
      notify();
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('seeking', onSeeking);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('volumechange', onVolumeChange);

    cleanupListeners = () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('seeking', onSeeking);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('volumechange', onVolumeChange);
    };

    if (video.readyState >= 1) {
      applyInitialTime();
    }

    if (canPlayNativeHls(video)) {
      video.src = options.manifest.hlsUrl;
      notify();
      return;
    }

    const HlsCtor = await loadHlsConstructor();
    if (destroyed || seq !== attachSeq) {
      if (destroyed) {
        detachVideoListeners();
        if (videoEl === video) videoEl = null;
        state.attached = false;
      }
      return;
    }
    if (HlsCtor && HlsCtor.isSupported()) {
      const hls = new HlsCtor({ enableWorker: true });
      hlsInstance = hls;
      hls.loadSource(options.manifest.hlsUrl);
      hls.attachMedia(video);
      hls.on(HlsCtor.Events.MANIFEST_PARSED, () => {
        const rawLevels = hls.levels ?? [];
        state.qualityLevels = rawLevels.map((lvl, index) => ({
          index,
          height: lvl.height ?? 0,
          width: lvl.width ?? 0,
          bitrate: lvl.bitrate ?? 0,
          label: lvl.height ? `${lvl.height}p` : `Level ${index + 1}`
        }));
        state.currentQualityLevel = hls.currentLevel;
        notify();
      });
      hls.on(HlsCtor.Events.LEVEL_SWITCHED, () => {
        state.currentQualityLevel = hls.currentLevel;
        notify();
      });
      hls.on(HlsCtor.Events.ERROR, (_event: unknown, data: unknown) => {
        if (data && typeof data === 'object' && (data as { fatal?: boolean }).fatal) {
          options.callbacks?.onError?.();
        }
      });
      notify();
      return;
    }

    video.src = options.manifest.hlsUrl;
    notify();
  };

  const play = async (): Promise<void> => {
    if (!videoEl) return;
    await videoEl.play();
  };

  const pause = (): void => {
    videoEl?.pause();
  };

  const togglePlay = async (): Promise<void> => {
    if (!videoEl) return;
    if (videoEl.paused) {
      await videoEl.play();
    } else {
      videoEl.pause();
    }
  };

  const seek = (seconds: number): void => {
    if (!videoEl) return;
    const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : state.duration;
    const clamped = clampSeekTarget(seconds, dur);
    videoEl.currentTime = clamped;
    state.currentTime = clamped;
    notify();
  };

  const setMaxSeekSeconds = (seconds: number | null): void => {
    maxSeekOverride = seconds;
  };

  const setSeekClampEnabled = (enabled: boolean): void => {
    clampEnabled = enabled;
  };

  const setVolume = (volume: number): void => {
    if (!videoEl) return;
    const clamped = Math.max(0, Math.min(1, volume));
    videoEl.volume = clamped;
    if (clamped > 0 && videoEl.muted) {
      videoEl.muted = false;
    }
    state.volume = clamped;
    state.muted = videoEl.muted;
    notify();
  };

  const setMuted = (muted: boolean): void => {
    if (!videoEl) return;
    videoEl.muted = muted;
    state.muted = muted;
    notify();
  };

  const toggleMute = (): void => {
    setMuted(!state.muted);
  };

  const setPlaybackRate = (rate: number): void => {
    if (!videoEl) return;
    videoEl.playbackRate = rate;
    state.playbackRate = rate;
    notify();
  };

  const setQualityLevel = (levelIndex: number): void => {
    if (hlsInstance) {
      hlsInstance.currentLevel = levelIndex;
    }
    state.currentQualityLevel = levelIndex;
    notify();
  };

  const setCaptionLanguage = (language: string | null): void => {
    state.activeCaptionLanguage = language;
    if (videoEl && videoEl.textTracks) {
      for (let i = 0; i < videoEl.textTracks.length; i += 1) {
        const track = videoEl.textTracks[i];
        if (!track) continue;
        track.mode = language !== null && track.language === language ? 'showing' : 'disabled';
      }
    }
    notify();
  };

  const restartUnmuted = async (): Promise<void> => {
    state.heroMutedPreview = false;
    telemetry.resetView();
    if (videoEl) {
      videoEl.currentTime = 0;
      videoEl.muted = false;
      state.muted = false;
      state.currentTime = 0;
      await videoEl.play();
    }
    notify();
  };

  const togglePip = async (): Promise<void> => {
    if (!videoEl || typeof document === 'undefined') return;
    if (document.pictureInPictureElement === videoEl && typeof document.exitPictureInPicture === 'function') {
      await document.exitPictureInPicture();
    } else if (typeof videoEl.requestPictureInPicture === 'function') {
      await videoEl.requestPictureInPicture();
    }
  };

  const toggleFullscreen = async (container?: HTMLElement | null): Promise<void> => {
    if (typeof document === 'undefined') return;
    const target = container ?? videoEl;
    if (!target) return;
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    } else if (typeof target.requestFullscreen === 'function') {
      await target.requestFullscreen();
    }
  };

  const destroy = (): void => {
    destroyed = true;
    attachSeq += 1;
    state.attached = false;
    state.playing = false;
    detachVideoListeners();
    hlsInstance?.destroy();
    hlsInstance = null;
    videoEl = null;
    telemetry.destroy();
  };

  return {
    telemetry,
    getState: () => ({ ...state, qualityLevels: [...state.qualityLevels] }),
    preloadHls,
    attach,
    play,
    pause,
    togglePlay,
    seek,
    setMaxSeekSeconds,
    setSeekClampEnabled,
    setVolume,
    setMuted,
    toggleMute,
    setPlaybackRate,
    setQualityLevel,
    setCaptionLanguage,
    restartUnmuted,
    togglePip,
    toggleFullscreen,
    destroy
  };
}
