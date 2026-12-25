// One activated playback session of <moreflow-video>: the <video> element, the shared controller, the
// branded controls, overlays, auto-hide, storyboard cues, resume position, and keyboard shortcuts.
import { createMoreflowVideoController, type MoreflowVideoControllerState } from './controller';
import type { MoreflowVideoLabels } from './i18n';
import { isSafeHttpUrl } from './manifest';
import { clearPlaybackPosition, createPlaybackPositionWriter, readPlaybackPosition } from './playback-storage';
import { parseStoryboardVtt } from './storyboard';
import type { PublicVideoManifest, ResolvedVideoPlayerConfig } from './types';
import { createWebControls, type WebControls } from './web-component-controls';
import { createEl } from './web-component-dom';
import { createWebOverlays } from './web-component-overlays';
import { createControlsVisibility } from './web-component-visibility';

export type WebPlayerOptions = {
  manifest: PublicVideoManifest;
  config: ResolvedVideoPlayerConfig;
  labels: MoreflowVideoLabels;
  /** Root element that receives keyboard shortcuts and goes fullscreen. */
  root: HTMLElement;
  figure: HTMLElement;
  /** Muted autoplay with the hero "click for sound" prompt (only when started without a user gesture). */
  heroUnmute: boolean;
  /** Started without a user gesture (autoplay); muted per config so browsers allow it. */
  autoStarted: boolean;
  rememberPosition: boolean;
  positionKey: string;
};

export type WebPlayerSession = {
  start: () => Promise<void>;
  setLabels: (labels: MoreflowVideoLabels) => void;
  destroy: () => void;
};

export function createWebPlayerSession(options: WebPlayerOptions): WebPlayerSession {
  const { manifest, config, figure, root } = options;
  let labels = options.labels;
  let ended = false;
  let destroyed = false;
  let state: MoreflowVideoControllerState | null = null;
  const storyboardAbort = new AbortController();
  const positionWriter = options.rememberPosition ? createPlaybackPositionWriter(options.positionKey) : null;
  const resumeSeconds = options.rememberPosition ? readPlaybackPosition(options.positionKey) : null;

  const video = createEl('video', {
    class: 'mf-video',
    crossorigin: 'anonymous',
    'webkit-playsinline': '',
    'data-mf-video-main': 'true',
  });
  video.playsInline = true;
  video.controls = false;
  video.loop = config.loop;
  const mutedStart = options.heroUnmute || (options.autoStarted && config.muted);
  video.muted = mutedStart;
  for (const caption of manifest.captions) {
    video.append(
      createEl('track', { kind: 'subtitles', src: caption.vttUrl, srclang: caption.language, label: caption.label })
    );
  }

  const ctrl = createMoreflowVideoController({
    manifest,
    heroUnmuteMode: options.heroUnmute,
    mutedAutoplay: mutedStart,
    initialTimeSeconds: resumeSeconds ?? undefined,
    callbacks: {
      onPlay: () => {
        ended = false;
      },
      onPause: () => {
        const current = ctrl.getState();
        positionWriter?.flush(current.currentTime, current.duration);
      },
      onTimeUpdate: (t, d) => positionWriter?.update(t, d),
      onEnded: () => {
        if (positionWriter) clearPlaybackPosition(options.positionKey);
        ended = true;
      },
    },
    onStateChange: (next) => {
      state = next;
      render();
    },
  });

  const visibility = createControlsVisibility(() => render());
  const replay = (): void => {
    ended = false;
    ctrl.seek(0);
    void ctrl.play();
  };
  const controls: WebControls | null = config.controls
    ? createWebControls(
        config,
        {
          togglePlay: () => void ctrl.togglePlay(),
          seek: ctrl.seek,
          toggleMute: ctrl.toggleMute,
          setVolume: ctrl.setVolume,
          setPlaybackRate: ctrl.setPlaybackRate,
          setQualityLevel: ctrl.setQualityLevel,
          setCaptionLanguage: ctrl.setCaptionLanguage,
          togglePip: () => void ctrl.togglePip().catch(() => undefined),
          toggleFullscreen: () => void ctrl.toggleFullscreen(root).catch(() => undefined),
        },
        visibility.setPinned,
        visibility.reveal
      )
    : null;
  const ctaId = config.endCta?.ctaId ?? 'end_cta';
  const overlays = createWebOverlays(config.endCta, {
    retry: () => void ctrl.retry(),
    restartUnmuted: () => void ctrl.restartUnmuted(),
    replay,
    ctaClick: () => ctrl.telemetry.recordCtaClick(ctaId),
  });
  const titleText = config.showTitle ? (manifest.title?.trim() ?? '') : '';

  function render(): void {
    if (destroyed) return;
    const current = state ?? ctrl.getState();
    visibility.setPlaying(current.playing);
    const visible = visibility.isVisible();
    figure.setAttribute('data-mf-video-captions-raised', controls && visible ? 'true' : 'false');
    figure.setAttribute('data-mf-cursor-hidden', visible ? 'false' : 'true');
    video.muted = current.muted;
    controls?.update({
      state: current,
      labels,
      ended,
      visible,
      captions: manifest.captions,
      chapters: manifest.chapters,
    });
    overlays.update({
      labels,
      buffering: current.buffering,
      error: current.error !== null,
      heroMutedPreview: current.heroMutedPreview,
      playing: current.playing,
      controlsVisible: visible,
      title: titleText,
      ended,
      currentTime: current.currentTime,
    });
  }

  video.addEventListener('pointerdown', visibility.onSurfacePointerDown);
  video.addEventListener('click', () => visibility.onSurfaceClick(() => void ctrl.togglePlay()));
  const onPointerMove = (event: PointerEvent): void => visibility.onSurfacePointerMove(event);
  figure.addEventListener('pointermove', onPointerMove);
  const onKeyDown = (event: KeyboardEvent): void => {
    visibility.reveal();
    handleShortcut(event);
  };
  root.addEventListener('keydown', onKeyDown);

  function handleShortcut(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.composedPath()[0];
    if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.isContentEditable)) return;
    const onActivatable = target instanceof HTMLElement && Boolean(target.closest('button, a'));
    const current = ctrl.getState();
    const actions: Record<string, () => void> = {
      k: () => void ctrl.togglePlay(),
      ArrowLeft: () => ctrl.seek(Math.max(0, current.currentTime - 5)),
      ArrowRight: () => ctrl.seek(current.currentTime + 5),
      ArrowUp: () => ctrl.setVolume(Math.min(1, current.volume + 0.1)),
      ArrowDown: () => ctrl.setVolume(Math.max(0, current.volume - 0.1)),
      m: ctrl.toggleMute,
      f: () => void ctrl.toggleFullscreen(root).catch(() => undefined),
    };
    if (!onActivatable) actions[' '] = actions.k ?? (() => undefined);
    const firstCaption = manifest.captions[0];
    if (firstCaption)
      actions.c = () => ctrl.setCaptionLanguage(current.activeCaptionLanguage ? null : firstCaption.language);
    if (/^[0-9]$/u.test(event.key) && current.duration > 0) {
      actions[event.key] = () => ctrl.seek((Number(event.key) / 10) * current.duration);
    }
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  const loadStoryboard = (): void => {
    if (!controls || !isSafeHttpUrl(manifest.storyboardVttUrl) || typeof fetch !== 'function') return;
    void fetch(manifest.storyboardVttUrl, { signal: storyboardAbort.signal })
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!destroyed && text)
          controls.setStoryboardCues(parseStoryboardVtt(text, manifest.storyboardVttUrl || manifest.storyboardUrl));
      })
      .catch(() => undefined);
  };

  figure.replaceChildren(video, ...overlays.nodes, ...(controls ? [controls.element] : []));
  render();

  return {
    start: async () => {
      ctrl.telemetry.recordImpression(true);
      loadStoryboard();
      await ctrl.attach(video);
      if (destroyed) return;
      await ctrl.play().catch(() => undefined);
    },
    setLabels: (next) => {
      labels = next;
      render();
    },
    destroy: () => {
      if (destroyed) return;
      const current = ctrl.getState();
      if (current.attached && !ended) positionWriter?.flush(current.currentTime, current.duration);
      destroyed = true;
      storyboardAbort.abort();
      visibility.destroy();
      figure.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('keydown', onKeyDown);
      ctrl.destroy();
    },
  };
}
