import {
  createVideoTelemetryController,
  type MoreflowAnalyticsTrackFn,
  type VideoTelemetryController,
} from './telemetry';
import { subscribeFullscreenChange, toggleFullscreenWithFallback } from './fullscreen';
import {
  attachHlsRecovery,
  canPlayNativeHls,
  type HlsInstanceLike,
  loadHlsConstructor,
  prefersNativeHls,
  selectHlsEngine,
} from './hls-engine';
import type { MoreflowVideoCallbacks, PublicVideoManifest, VideoQualityLevel } from './types';

export { canPlayNativeHls, loadHlsConstructor };

/** Set when playback failed and could not be recovered automatically; cleared by `retry()`. */
export type MoreflowVideoPlaybackError = 'playback_failed';

export type MoreflowVideoControllerState = {
  attached: boolean;
  playing: boolean;
  muted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  /** End (seconds) of the buffered range containing the playhead, or the furthest buffered end. */
  bufferedEnd: number;
  playbackRate: number;
  qualityLevels: VideoQualityLevel[];
  currentQualityLevel: number;
  activeCaptionLanguage: string | null;
  heroMutedPreview: boolean;
  buffering: boolean;
  fullscreen: boolean;
  error: MoreflowVideoPlaybackError | null;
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
  /** Tears down the current engine and reloads the source from the last known position. */
  retry: () => Promise<void>;
  destroy: () => void;
};

/** The caption shown automatically during a muted preview: the manifest's default track, else the first one. */
export function pickDefaultCaption(manifest: PublicVideoManifest): PublicVideoManifest['captions'][number] | null {
  const captions = manifest.captions ?? [];
  return captions.find((caption) => caption.isDefault) ?? captions[0] ?? null;
}

/** End of the buffered range containing the playhead; falls back to the furthest buffered end. */
export function readBufferedEnd(video: Pick<HTMLVideoElement, 'buffered' | 'currentTime'>): number {
  const ranges = video.buffered;
  if (!ranges || ranges.length === 0) return 0;
  let furthest = 0;
  for (let i = 0; i < ranges.length; i += 1) {
    const start = ranges.start(i);
    const end = ranges.end(i);
    if (video.currentTime >= start && video.currentTime <= end) return end;
    furthest = Math.max(furthest, end);
  }
  return furthest;
}

export function createMoreflowVideoController(options: MoreflowVideoControllerOptions): MoreflowVideoController {
  const telemetry = createVideoTelemetryController({
    videoId: options.manifest.publicKey,
    track: options.track,
    beaconUrl: options.beaconUrl,
    onEvent: options.callbacks?.onEvent,
    onMilestone: options.callbacks?.onMilestone,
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
  // Hero/muted autoplay shows captions automatically; the viewer's own choice (if any) wins on unmute.
  let autoCaptionsActive = false;
  let captionPreference: string | null = null;
  let userChoseCaptionsDuringPreview = false;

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
    bufferedEnd: 0,
    playbackRate: 1,
    qualityLevels: [],
    currentQualityLevel: -1,
    activeCaptionLanguage: null,
    heroMutedPreview: Boolean(options.heroUnmuteMode),
    buffering: false,
    fullscreen: false,
    error: null,
  };

  const notify = (): void => {
    options.onStateChange?.({ ...state, qualityLevels: [...state.qualityLevels] });
  };

  const preloadHls = async (): Promise<void> => {
    if (typeof document === 'undefined') return;
    const probe = videoEl ?? document.createElement('video');
    if (prefersNativeHls(probe)) return;
    await loadHlsConstructor();
  };

  const detachVideoListeners = (): void => {
    cleanupListeners?.();
    cleanupListeners = null;
  };

  const failPlayback = (): void => {
    if (state.error) return;
    state.error = 'playback_failed';
    state.playing = false;
    state.buffering = false;
    hlsInstance?.destroy();
    hlsInstance = null;
    options.callbacks?.onError?.();
    notify();
  };

  const updateBufferedEnd = (video: HTMLVideoElement): boolean => {
    const next = readBufferedEnd(video);
    if (next === state.bufferedEnd) return false;
    state.bufferedEnd = next;
    return true;
  };

  const setBuffering = (buffering: boolean): void => {
    if (state.buffering === buffering) return;
    state.buffering = buffering;
    notify();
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
    state.error = null;
    state.buffering = false;
    state.bufferedEnd = 0;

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
      updateBufferedEnd(video);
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
      updateBufferedEnd(video);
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
      // hls.js owns error handling (and recovery) while it is attached.
      if (hlsInstance) return;
      failPlayback();
    };
    const onWaiting = (): void => setBuffering(true);
    const onReady = (): void => setBuffering(false);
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
      updateBufferedEnd(video);
      applyInitialTime();
      notify();
    };
    const onProgress = (): void => {
      if (updateBufferedEnd(video)) notify();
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
    video.addEventListener('progress', onProgress);
    const bufferingEvents = ['waiting', 'stalled'] as const;
    const readyEvents = ['playing', 'canplay', 'seeked', 'pause', 'ended'] as const;
    for (const name of bufferingEvents) video.addEventListener(name, onWaiting);
    for (const name of readyEvents) video.addEventListener(name, onReady);
    const unsubscribeFullscreen = subscribeFullscreenChange(video, (active) => {
      state.fullscreen = active;
      notify();
    });

    cleanupListeners = () => {
      for (const name of bufferingEvents) video.removeEventListener(name, onWaiting);
      for (const name of readyEvents) video.removeEventListener(name, onReady);
      unsubscribeFullscreen();
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('seeking', onSeeking);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('progress', onProgress);
    };

    if (video.readyState >= 1) {
      applyInitialTime();
    }
    enableMutedPreviewCaptions();

    const nativePreferred = prefersNativeHls(video);
    const HlsCtor = nativePreferred ? null : await loadHlsConstructor();
    if (destroyed || seq !== attachSeq) {
      if (destroyed) {
        detachVideoListeners();
        if (videoEl === video) videoEl = null;
        state.attached = false;
      }
      return;
    }
    if (HlsCtor && selectHlsEngine(video, HlsCtor) === 'hls.js') {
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
          label: lvl.height ? `${lvl.height}p` : `Level ${index + 1}`,
        }));
        state.currentQualityLevel = hls.currentLevel;
        notify();
      });
      hls.on(HlsCtor.Events.LEVEL_SWITCHED, () => {
        state.currentQualityLevel = hls.currentLevel;
        notify();
      });
      attachHlsRecovery(hls, HlsCtor, () => {
        if (hlsInstance === hls) failPlayback();
      });
      notify();
      return;
    }

    // Native HLS (Apple Safari, or no MSE); browsers with neither still get the URL so the media error surfaces.
    video.src = options.manifest.hlsUrl;
    notify();
  };

  /** Starts playback; a rejected play() (autoplay policy, Low Power Mode, power saving) never wedges state. */
  const safePlay = async (video: HTMLVideoElement): Promise<void> => {
    try {
      await video.play();
    } catch {
      state.playing = !video.paused;
      state.buffering = false;
      notify();
    }
  };

  const play = async (): Promise<void> => {
    if (!videoEl || state.error) return;
    await safePlay(videoEl);
  };

  const pause = (): void => {
    videoEl?.pause();
  };

  const togglePlay = async (): Promise<void> => {
    if (!videoEl) return;
    if (videoEl.paused) {
      await play();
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

  const applyCaptionLanguage = (language: string | null): void => {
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

  const setCaptionLanguage = (language: string | null): void => {
    if (autoCaptionsActive) {
      userChoseCaptionsDuringPreview = true;
      autoCaptionsActive = false;
    }
    captionPreference = language;
    applyCaptionLanguage(language);
  };

  function enableMutedPreviewCaptions(): void {
    const muted = Boolean(options.mutedAutoplay || state.heroMutedPreview);
    if (!muted || autoCaptionsActive || userChoseCaptionsDuringPreview || state.activeCaptionLanguage !== null) return;
    const caption = pickDefaultCaption(options.manifest);
    if (!caption) return;
    captionPreference = state.activeCaptionLanguage;
    autoCaptionsActive = true;
    applyCaptionLanguage(caption.language);
  }

  const restartUnmuted = async (): Promise<void> => {
    state.heroMutedPreview = false;
    if (autoCaptionsActive) {
      autoCaptionsActive = false;
      applyCaptionLanguage(captionPreference);
    }
    telemetry.resetView();
    if (videoEl) {
      videoEl.currentTime = 0;
      videoEl.muted = false;
      state.muted = false;
      state.currentTime = 0;
      await safePlay(videoEl);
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
    if (!container && !videoEl) return;
    await toggleFullscreenWithFallback(container ?? null, videoEl);
  };

  const retry = async (): Promise<void> => {
    const video = videoEl;
    if (!video || destroyed) return;
    const resumeAt = lastKnownTime;
    state.error = null;
    state.attached = false;
    hlsInstance?.destroy();
    hlsInstance = null;
    video.removeAttribute('src');
    if (typeof video.load === 'function') video.load();
    await attach(video);
    if (destroyed || videoEl !== video) return;
    if (resumeAt > 0) seek(resumeAt);
    await play();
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
    retry,
    destroy,
  };
}
