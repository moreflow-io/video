// Branded control bar for <moreflow-video>: play/pause/replay, volume with hover/focus slider, time
// readout, chapters and settings popovers, optional PiP, and fullscreen.
import type { MoreflowVideoControllerState } from './controller';
import { formatTimeLabel } from './format-time';
import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoChapter, PublicVideoManifestCaption, ResolvedVideoPlayerConfig, StoryboardCue } from './types';
import { createButton, createEl, setIcon, setLabel } from './web-component-dom';
import {
  buildSettingsSections,
  createWebChaptersMenu,
  createWebSettingsMenu,
  type SettingsActions,
} from './web-component-menus';
import { createWebScrubber } from './web-component-scrubber';
import type { WebControlsPinReason } from './web-component-visibility';

export type WebControlActions = SettingsActions & {
  togglePlay: () => void;
  seek: (seconds: number) => void;
  toggleMute: () => void;
  setVolume: (volume: number) => void;
  togglePip: () => void;
  toggleFullscreen: () => void;
};

export type WebControlsView = {
  state: MoreflowVideoControllerState;
  labels: MoreflowVideoLabels;
  ended: boolean;
  visible: boolean;
  captions: readonly PublicVideoManifestCaption[];
  chapters: readonly HostedVideoChapter[];
};

export type WebControls = {
  element: HTMLDivElement;
  update: (view: WebControlsView) => void;
  setStoryboardCues: (cues: readonly StoryboardCue[]) => void;
};

export function createWebControls(
  config: ResolvedVideoPlayerConfig,
  actions: WebControlActions,
  onPinChange: (reason: WebControlsPinReason, pinned: boolean) => void,
  onInteract: () => void
): WebControls {
  const toggles = config.controlToggles;
  const scrubber = createWebScrubber(actions.seek);

  const playBtn = createButton('mf-btn', '', { 'data-mf-video-play': 'true' });
  playBtn.addEventListener('click', actions.togglePlay);
  playBtn.hidden = !toggles.play;

  const muteBtn = createButton('mf-btn', '', { 'data-mf-video-mute': 'true' });
  muteBtn.addEventListener('click', actions.toggleMute);
  const volumeSlider = createEl('input', {
    type: 'range',
    min: '0',
    max: '1',
    step: '0.05',
    class: 'mf-volume-slider',
    'data-mf-video-volume-slider': 'true',
  });
  volumeSlider.addEventListener('input', () => actions.setVolume(Number(volumeSlider.value)));
  const volume = createEl('div', { class: 'mf-volume', 'data-mf-video-volume': 'true' }, [muteBtn, volumeSlider]);
  volume.hidden = !toggles.volume;

  const current = createEl('span');
  const total = createEl('span', { class: 'mf-time-total' });
  const time = createEl('span', { class: 'mf-time', 'data-mf-video-time': 'true' }, [current, ' ', total]);

  // Opening one menu closes the other; the controls stay pinned while either is open.
  let openMenus = 0;
  const trackMenu = (other: () => { setOpen: (open: boolean) => void }) => (open: boolean) => {
    openMenus += open ? 1 : -1;
    if (open) other().setOpen(false);
    onPinChange('menu', openMenus > 0);
  };
  const chapters = createWebChaptersMenu(
    actions.seek,
    trackMenu(() => settings.popover)
  );
  const settings = createWebSettingsMenu(trackMenu(() => chapters.popover));

  const pipBtn = createButton('mf-btn', '', { 'data-mf-video-pip': 'true' });
  pipBtn.addEventListener('click', actions.togglePip);
  setIcon(pipBtn, 'pip');
  // Picture-in-Picture is opt-in (`controlToggles.pip`, default false).
  pipBtn.hidden = !toggles.pip;

  const fullscreenBtn = createButton('mf-btn', '', { 'data-mf-video-fullscreen': 'true' });
  fullscreenBtn.addEventListener('click', actions.toggleFullscreen);
  fullscreenBtn.hidden = !toggles.fullscreen;

  const left = createEl('div', { class: 'mf-group' }, [playBtn, volume, time]);
  const right = createEl('div', { class: 'mf-group' }, [
    chapters.popover.element,
    settings.popover.element,
    pipBtn,
    fullscreenBtn,
  ]);
  const element = createEl('div', { class: 'mf-controls', 'data-mf-video-controls': 'true' }, [
    scrubber.element,
    createEl('div', { class: 'mf-bar' }, [left, right]),
  ]);

  element.addEventListener('pointerdown', onInteract, { capture: true });
  element.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') onPinChange('hover', true);
  });
  element.addEventListener('pointerleave', () => onPinChange('hover', false));
  element.addEventListener('focusin', () => onPinChange('focus', true));
  element.addEventListener('focusout', (event) => {
    const next = event.relatedTarget;
    if (next instanceof Node && element.contains(next)) return;
    onPinChange('focus', false);
  });

  const update = (view: WebControlsView): void => {
    const { state, labels } = view;
    element.setAttribute('data-mf-video-controls-visible', view.visible ? 'true' : 'false');
    if (view.visible) element.removeAttribute('aria-hidden');
    else element.setAttribute('aria-hidden', 'true');

    scrubber.update(
      { currentTime: state.currentTime, duration: state.duration, bufferedEnd: state.bufferedEnd },
      labels
    );
    scrubber.setChapters(config.showChapters ? view.chapters : []);

    setIcon(playBtn, state.playing ? 'pause' : view.ended ? 'replay' : 'play');
    setLabel(playBtn, state.playing ? labels.pause : view.ended ? labels.replay : labels.play);

    const silent = state.muted || state.volume === 0;
    setIcon(muteBtn, silent ? 'volume-muted' : state.volume < 0.5 ? 'volume-low' : 'volume-high');
    setLabel(muteBtn, silent ? labels.unmute : labels.mute);
    volumeSlider.value = String(silent ? 0 : state.volume);
    volumeSlider.setAttribute('aria-label', labels.volume);

    current.textContent = formatTimeLabel(state.currentTime);
    total.textContent = `/ ${formatTimeLabel(state.duration)}`;

    chapters.render(view.chapters, toggles.chapters && config.showChapters, labels);
    settings.render(buildSettingsSections(state, view.captions, toggles, labels, actions), labels);

    setLabel(pipBtn, labels.pictureInPicture);
    setIcon(fullscreenBtn, state.fullscreen ? 'fullscreen-exit' : 'fullscreen');
    setLabel(fullscreenBtn, state.fullscreen ? labels.exitFullscreen : labels.fullscreen);
  };

  return { element, update, setStoryboardCues: scrubber.setStoryboardCues };
}
