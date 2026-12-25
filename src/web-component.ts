// <moreflow-video>: framework-agnostic custom element with the same branded player as <MoreflowVideo />.
// Never import React here: this module ships in the root `dist/index.js` bundle.
import { scheduleAnimatedPreviewMount, shouldSkipAnimatedPreview } from './animated-preview';
import { loadHlsConstructor } from './controller';
import { prefersNativeHls } from './hls-engine';
import { type MoreflowVideoLabels, type MoreflowVideoLocale, resolveVideoLabels } from './i18n';
import {
  isSafeHttpUrl,
  loadVideoManifest,
  parseAspectRatioCss,
  resolvePlayerConfig,
  sanitizeAccentColor,
} from './manifest';
import type {
  HostedVideoPlayerConfig,
  MoreflowVideoPosterFetchPriority,
  PublicVideoManifest,
  ResolvedVideoPlayerConfig,
} from './types';
import { createEl, createIcon } from './web-component-dom';
import { createWebPlayerSession, type WebPlayerSession } from './web-component-player';
import { WEB_COMPONENT_CSS } from './web-component-styles';

/** Boolean attribute: absent → undefined, `"false"` → false, anything else (including empty) → true. */
function readBooleanAttribute(el: HTMLElement, name: string): boolean | undefined {
  const raw = el.getAttribute(name);
  if (raw === null) return undefined;
  return raw.trim().toLowerCase() !== 'false';
}

function readPosterMode(raw: string | null): HostedVideoPlayerConfig['posterMode'] {
  return raw === 'static' || raw === 'animated' || raw === 'hero' ? raw : undefined;
}

function readPosterFetchPriority(raw: string | null): MoreflowVideoPosterFetchPriority | undefined {
  return raw === 'high' || raw === 'low' || raw === 'auto' ? raw : undefined;
}

const BaseHtmlElement = (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) as typeof HTMLElement;

export class MoreflowVideoElement extends BaseHtmlElement {
  static get observedAttributes(): string[] {
    return [
      'video-id',
      'media-base-url',
      'aspect-ratio',
      'poster-mode',
      'poster-fetch-priority',
      'accent-color',
      'hero-unmute',
      'autoplay',
      'remember-position',
      'locale',
    ];
  }

  private session: WebPlayerSession | null = null;
  private manifest: PublicVideoManifest | null = null;
  private observer: IntersectionObserver | null = null;
  private cancelPreviewSchedule: (() => void) | null = null;
  private previewVideo: HTMLVideoElement | null = null;
  private activated = false;
  private fetchSeq = 0;
  private manifestAbort: AbortController | null = null;
  /**
   * Between connectedCallback and disconnectedCallback. Upgrading an element already in the page reports
   * every attribute before connectedCallback while `isConnected` is true; the first render covers them all.
   */
  private started = false;

  connectedCallback(): void {
    this.started = true;
    this.renderPosterShell();
    void this.initManifest();
  }

  disconnectedCallback(): void {
    this.started = false;
    this.teardown();
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue || !this.started) return;
    if (name === 'locale') {
      // Copy changes in place; playback keeps running.
      if (this.session) this.session.setLabels(this.labels());
      else this.renderPosterShell();
      return;
    }
    this.teardown();
    if (name === 'video-id' || name === 'media-base-url') this.manifest = null;
    this.renderPosterShell();
    void this.initManifest();
  }

  private teardown(): void {
    this.manifestAbort?.abort();
    this.manifestAbort = null;
    this.fetchSeq += 1;
    this.observer?.disconnect();
    this.observer = null;
    this.cancelPreviewSchedule?.();
    this.cancelPreviewSchedule = null;
    this.previewVideo = null;
    this.session?.destroy();
    this.session = null;
    this.activated = false;
  }

  private labels(): MoreflowVideoLabels {
    const locale: MoreflowVideoLocale = this.getAttribute('locale')?.trim().toLowerCase().startsWith('de')
      ? 'de'
      : 'en';
    return resolveVideoLabels(locale);
  }

  private config(): ResolvedVideoPlayerConfig {
    const override: HostedVideoPlayerConfig = {};
    const posterMode = readPosterMode(this.getAttribute('poster-mode'));
    if (posterMode) override.posterMode = posterMode;
    const accent = this.getAttribute('accent-color');
    if (accent) override.accentColor = accent;
    const heroUnmute = readBooleanAttribute(this, 'hero-unmute');
    if (heroUnmute !== undefined) override.heroUnmuteMode = heroUnmute;
    const autoplay = readBooleanAttribute(this, 'autoplay');
    if (autoplay !== undefined) override.autoplay = autoplay;
    return resolvePlayerConfig(this.manifest?.playerConfig, override);
  }

  private async initManifest(): Promise<void> {
    const seq = ++this.fetchSeq;
    const videoId = this.getAttribute('video-id');
    if (!videoId) return;
    const mediaBaseUrl = this.getAttribute('media-base-url') ?? undefined;
    this.manifestAbort?.abort();
    const abort = new AbortController();
    this.manifestAbort = abort;
    try {
      const loaded = await loadVideoManifest({ videoId, mediaBaseUrl, signal: abort.signal });
      if (!this.isConnected || seq !== this.fetchSeq) return;
      this.manifest = loaded;
      this.renderPosterShell();
      this.setupViewportObserver();
    } catch {
      // Leave poster shell intact if manifest fails.
    }
  }

  private setupViewportObserver(): void {
    if (!this.manifest || typeof IntersectionObserver === 'undefined') return;
    this.observer?.disconnect();
    const config = this.config();
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!this.isConnected || this.activated) continue;
          if (entry.isIntersecting) {
            if (config.autoplay) {
              void this.activatePlayer(true);
            } else if (
              (config.posterMode === 'animated' || config.posterMode === 'hero') &&
              isSafeHttpUrl(this.manifest?.previewUrl) &&
              !shouldSkipAnimatedPreview()
            ) {
              if (this.previewVideo) {
                void this.previewVideo.play().catch(() => undefined);
              } else if (!this.cancelPreviewSchedule) {
                this.cancelPreviewSchedule = scheduleAnimatedPreviewMount(
                  () => this.shadowRoot?.querySelector<HTMLImageElement>('figure > img') ?? null,
                  () => {
                    this.cancelPreviewSchedule = null;
                    if (this.isConnected && !this.activated) {
                      this.mountAnimatedPreview();
                    }
                  }
                );
              }
            }
          } else {
            this.cancelPreviewSchedule?.();
            this.cancelPreviewSchedule = null;
            this.previewVideo?.pause();
          }
        }
      },
      { threshold: 0.2 }
    );
    this.observer.observe(this);
  }

  private mountAnimatedPreview(): void {
    const figure = this.shadowRoot?.querySelector('figure');
    if (!figure || !isSafeHttpUrl(this.manifest?.previewUrl) || figure.querySelector('video[data-preview]')) return;
    const preview = createEl('video', { 'data-preview': 'true', 'webkit-playsinline': '', class: 'mf-poster-img' });
    preview.src = this.manifest.previewUrl;
    preview.muted = true;
    preview.loop = true;
    preview.playsInline = true;
    preview.autoplay = true;
    preview.preload = 'auto';
    preview.style.cssText =
      'position:absolute;inset:0;opacity:0;transition:opacity 200ms ease-out;pointer-events:none;';
    const reveal = () => {
      preview.style.opacity = '1';
    };
    preview.addEventListener('loadeddata', reveal, { once: true });
    preview.addEventListener('playing', reveal, { once: true });
    figure.insertBefore(preview, figure.querySelector('button'));
    this.previewVideo = preview;
  }

  private async activatePlayer(autoStarted: boolean): Promise<void> {
    const figure = this.shadowRoot?.querySelector('figure');
    const root = this.shadowRoot?.querySelector<HTMLElement>('[data-mf-video-root]');
    if (this.activated || !this.manifest || !this.isConnected || !figure || !root) return;
    this.activated = true;
    this.observer?.disconnect();
    this.observer = null;
    this.cancelPreviewSchedule?.();
    this.cancelPreviewSchedule = null;
    this.previewVideo = null;
    const config = this.config();
    const heroUnmute = config.heroUnmuteMode && autoStarted;
    const session = createWebPlayerSession({
      manifest: this.manifest,
      config,
      labels: this.labels(),
      root,
      figure,
      heroUnmute,
      autoStarted,
      rememberPosition: readBooleanAttribute(this, 'remember-position') ?? !config.heroUnmuteMode,
      positionKey: this.getAttribute('video-id') ?? this.manifest.publicKey,
    });
    this.session = session;
    await session.start();
  }

  private renderPosterShell(): void {
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const labels = this.labels();
    const config = this.config();
    const aspectRatio = parseAspectRatioCss(this.getAttribute('aspect-ratio') ?? this.manifest?.aspectRatio);
    const accent = sanitizeAccentColor(this.getAttribute('accent-color') ?? this.manifest?.playerConfig?.accentColor);
    const posterUrl = isSafeHttpUrl(this.manifest?.posterUrl) ? this.manifest.posterUrl : '';
    const title = this.manifest?.title ?? labels.video;

    const figure = createEl('figure', { class: 'mf-figure' });
    figure.style.aspectRatio = aspectRatio;
    if (posterUrl) {
      const fetchPriority =
        readPosterFetchPriority(this.getAttribute('poster-fetch-priority')) ??
        (config.posterMode === 'hero' ? 'high' : undefined);
      const imgAttrs: Record<string, string> = {
        class: 'mf-poster-img',
        alt: this.manifest?.title ?? labels.videoThumbnail,
        loading: 'eager',
        decoding: 'async',
      };
      if (fetchPriority) imgAttrs.fetchpriority = fetchPriority;
      const img = createEl('img', imgAttrs);
      img.src = posterUrl;
      figure.appendChild(img);
    }

    const btn = createEl('button', {
      type: 'button',
      class: 'mf-poster-play',
      'data-style': config.playButtonStyle,
      'aria-label': `${labels.play} ${title}`,
    });
    if (config.playButtonStyle !== 'minimal') btn.style.backgroundColor = accent;
    btn.appendChild(createIcon('play', 24));
    const preload = (): void => {
      if (this.manifest && !this.session && !prefersNativeHls(document.createElement('video')))
        void loadHlsConstructor();
    };
    btn.addEventListener('pointerenter', preload);
    btn.addEventListener('focus', preload);
    btn.addEventListener('click', () => void this.activatePlayer(false));
    figure.appendChild(btn);

    const root = createEl('div', { class: 'mf-root', 'data-mf-video-root': 'true', tabindex: '0' }, [figure]);
    root.style.setProperty('--mf-video-accent', accent);
    shadow.replaceChildren(createEl('style', {}, [WEB_COMPONENT_CSS]), root);
  }
}

export function defineMoreflowVideoElement(tagName = 'moreflow-video'): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, MoreflowVideoElement);
  }
}
