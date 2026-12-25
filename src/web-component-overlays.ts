// Overlays for <moreflow-video>: buffering spinner, fatal error + Retry, hero "click for sound" prompt,
// optional title bar, and the timed CTA card / end-of-video CTA overlay.
import type { MoreflowVideoLabels } from './i18n';
import { isSafeHttpUrl } from './manifest';
import type { HostedVideoEndCta } from './types';
import { createEl, createIcon } from './web-component-dom';

export type WebOverlayActions = {
  retry: () => void;
  restartUnmuted: () => void;
  replay: () => void;
  ctaClick: () => void;
};

export type WebOverlayView = {
  labels: MoreflowVideoLabels;
  buffering: boolean;
  error: boolean;
  heroMutedPreview: boolean;
  playing: boolean;
  controlsVisible: boolean;
  title: string;
  ended: boolean;
  currentTime: number;
};

export type WebOverlays = {
  /** Nodes to append to the player figure, in stacking order. */
  nodes: readonly HTMLElement[];
  update: (view: WebOverlayView) => void;
};

function textButton(className: string, onClick: () => void, attrs: Record<string, string>): HTMLButtonElement {
  const button = createEl('button', { type: 'button', class: className, ...attrs });
  button.addEventListener('click', onClick);
  return button;
}

function createCtaLink(cta: HostedVideoEndCta, onClick: () => void): HTMLAnchorElement {
  const link = createEl(
    'a',
    {
      class: 'mf-cta-btn mf-cta-link',
      href: cta.url.trim(),
      target: cta.openInNewTab ? '_blank' : undefined,
      rel: cta.openInNewTab ? 'noopener noreferrer' : undefined,
      'data-mf-video-cta-link': 'true',
    },
    [cta.label]
  );
  link.addEventListener('click', onClick);
  return link;
}

export function createWebOverlays(endCta: HostedVideoEndCta | null, actions: WebOverlayActions): WebOverlays {
  const buffering = createEl(
    'div',
    { class: 'mf-buffering', role: 'status', 'data-mf-video-buffering': 'true', hidden: '' },
    [createEl('div', { class: 'mf-spinner' })]
  );

  const errorTitle = createEl('strong', { class: 'mf-error-title' });
  const errorBody = createEl('span', { class: 'mf-error-body' });
  const retryBtn = textButton('mf-pill', actions.retry, { 'data-mf-video-retry': 'true' });
  const error = createEl('div', { class: 'mf-error', role: 'alert', 'data-mf-video-error': 'true', hidden: '' }, [
    errorTitle,
    errorBody,
    retryBtn,
  ]);

  const heroLabel = createEl('span');
  const hero = textButton('mf-hero-unmute', actions.restartUnmuted, { 'data-mf-hero-unmute': 'true', hidden: '' });
  hero.append(createIcon('volume-muted'), heroLabel);

  const title = createEl('div', { class: 'mf-title', 'data-mf-video-title': 'true', hidden: '' });

  const safeCta = endCta && isSafeHttpUrl(endCta.url) ? endCta : null;
  const atSeconds = endCta?.atSeconds;
  const dismissBtn = textButton(
    'mf-cta-btn mf-cta-dismiss',
    () => {
      timedDismissed = true;
      render();
    },
    { 'data-mf-video-cta-dismiss': 'true' }
  );
  const card = createEl('aside', { class: 'mf-cta-card', 'data-mf-video-cta-card': 'true', hidden: '' }, [
    ...(safeCta ? [createCtaLink(safeCta, actions.ctaClick)] : []),
    dismissBtn,
  ]);
  const replayLabel = createEl('span');
  const replayBtn = textButton(
    'mf-cta-btn mf-replay',
    () => {
      timedDismissed = false;
      actions.replay();
    },
    { 'data-mf-video-replay': 'true' }
  );
  replayBtn.append(createIcon('replay'), replayLabel);
  const endOverlay = createEl('div', { class: 'mf-cta-overlay', 'data-mf-video-cta-overlay': 'true', hidden: '' }, [
    ...(safeCta ? [createCtaLink(safeCta, actions.ctaClick)] : []),
    replayBtn,
  ]);

  let timedDismissed = false;
  let last: WebOverlayView | null = null;

  function render(): void {
    const view = last;
    if (!view) return;
    const { labels } = view;
    buffering.hidden = !(view.buffering && !view.error);
    buffering.setAttribute('aria-label', labels.buffering);

    error.hidden = !view.error;
    errorTitle.textContent = labels.errorTitle;
    errorBody.textContent = labels.errorBody;
    retryBtn.textContent = labels.retry;

    hero.hidden = !view.heroMutedPreview;
    hero.setAttribute('aria-label', labels.clickForSound);
    heroLabel.textContent = labels.clickForSound;

    title.hidden = !view.title || view.heroMutedPreview;
    title.textContent = view.title;
    title.setAttribute('aria-hidden', view.controlsVisible || !view.playing ? 'false' : 'true');

    // Rewinding before the CTA time re-arms the timed card.
    if (typeof atSeconds === 'number' && view.currentTime < atSeconds) timedDismissed = false;
    const timedReached = typeof atSeconds === 'number' && view.currentTime >= atSeconds;
    card.hidden = view.ended || !safeCta || !timedReached || timedDismissed;
    dismissBtn.textContent = labels.continueWatching;
    endOverlay.hidden = !view.ended;
    replayLabel.textContent = labels.replay;
  }

  return {
    nodes: [buffering, hero, title, card, endOverlay, error],
    update: (view) => {
      last = view;
      render();
    },
  };
}
