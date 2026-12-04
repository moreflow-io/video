import {
  canPlayNativeHls,
  createMoreflowVideoController,
  loadHlsConstructor,
  type MoreflowVideoController
} from './controller';
import { loadVideoManifest, parseAspectRatioCss, resolvePlayerConfig, sanitizeAccentColor } from './manifest';
import type { PublicVideoManifest } from './types';

function shouldSkipAnimatedPreview(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
}

const BaseHtmlElement = (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) as typeof HTMLElement;

export class MoreflowVideoElement extends BaseHtmlElement {
  static get observedAttributes(): string[] {
    return ['video-id', 'media-base-url', 'aspect-ratio', 'poster-mode', 'accent-color'];
  }

  private controller: MoreflowVideoController | null = null;
  private manifest: PublicVideoManifest | null = null;
  private observer: IntersectionObserver | null = null;
  private activated = false;
  private fetchSeq = 0;
  private activateSeq = 0;

  connectedCallback(): void {
    this.renderPosterShell();
    void this.initManifest();
  }

  disconnectedCallback(): void {
    this.fetchSeq += 1;
    this.activateSeq += 1;
    this.observer?.disconnect();
    this.observer = null;
    this.controller?.destroy();
    this.controller = null;
    this.activated = false;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (this.isConnected) {
      this.fetchSeq += 1;
      this.activateSeq += 1;
      this.observer?.disconnect();
      this.observer = null;
      this.controller?.destroy();
      this.controller = null;
      this.activated = false;
      if (name === 'video-id' || name === 'media-base-url') {
        this.manifest = null;
      }
      this.renderPosterShell();
      void this.initManifest();
    }
  }

  private async initManifest(): Promise<void> {
    const seq = ++this.fetchSeq;
    const videoId = this.getAttribute('video-id');
    if (!videoId) return;
    const mediaBaseUrl = this.getAttribute('media-base-url') ?? undefined;
    try {
      const loaded = await loadVideoManifest({ videoId, mediaBaseUrl });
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
    const config = resolvePlayerConfig(this.manifest.playerConfig, {
      posterMode: (this.getAttribute('poster-mode') as 'static' | 'animated' | 'hero' | null) ?? undefined,
      accentColor: this.getAttribute('accent-color') ?? undefined
    });
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && this.isConnected && !this.activated) {
            if ((config.posterMode === 'animated' || config.posterMode === 'hero') && !shouldSkipAnimatedPreview()) {
              this.mountAnimatedPreview();
            }
          }
        }
      },
      { threshold: 0.2 }
    );
    this.observer.observe(this);
  }

  private mountAnimatedPreview(): void {
    const shadow = this.shadowRoot;
    if (!shadow || !this.manifest?.previewUrl || shadow.querySelector('video[data-preview]')) return;
    const figure = shadow.querySelector('figure');
    if (!figure) return;
    const preview = document.createElement('video');
    preview.setAttribute('data-preview', 'true');
    preview.src = this.manifest.previewUrl;
    preview.muted = true;
    preview.loop = true;
    preview.playsInline = true;
    preview.autoplay = true;
    preview.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;';
    figure.insertBefore(preview, figure.querySelector('button'));
  }

  private async activatePlayer(): Promise<void> {
    if (this.activated || !this.manifest || !this.isConnected) return;
    const seq = ++this.activateSeq;
    this.activated = true;
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const figure = shadow.querySelector('figure');
    if (!figure) return;

    figure.replaceChildren();
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.style.cssText = 'width:100%;height:100%;display:block;background:#000;';
    figure.appendChild(video);

    const ctrl = createMoreflowVideoController({ manifest: this.manifest });
    this.controller = ctrl;
    ctrl.telemetry.recordImpression(true);
    await ctrl.attach(video);
    if (!this.isConnected || seq !== this.activateSeq || this.controller !== ctrl) {
      ctrl.destroy();
      return;
    }
    await ctrl.play().catch(() => undefined);
  }

  private renderPosterShell(): void {
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const aspectRatio = parseAspectRatioCss(this.getAttribute('aspect-ratio') ?? this.manifest?.aspectRatio);
    const accent = sanitizeAccentColor(this.getAttribute('accent-color') ?? this.manifest?.playerConfig?.accentColor);
    const posterUrl = this.manifest?.posterUrl ?? '';
    const title = this.manifest?.title ?? 'video';

    const figure = document.createElement('figure');
    figure.style.position = 'relative';
    figure.style.margin = '0';
    figure.style.width = '100%';
    figure.style.aspectRatio = aspectRatio;
    figure.style.backgroundColor = '#09090b';
    figure.style.overflow = 'hidden';
    figure.style.borderRadius = 'var(--mf-video-radius, 8px)';

    if (posterUrl) {
      const img = document.createElement('img');
      img.src = posterUrl;
      img.alt = this.manifest?.title ?? 'Video thumbnail';
      img.loading = 'eager';
      img.decoding = 'async';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.display = 'block';
      figure.appendChild(img);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Play ${title}`);
    btn.style.position = 'absolute';
    btn.style.inset = '0';
    btn.style.margin = 'auto';
    btn.style.width = '64px';
    btn.style.height = '64px';
    btn.style.borderRadius = '9999px';
    btn.style.border = 'none';
    btn.style.backgroundColor = accent;
    btn.style.color = '#ffffff';
    btn.style.cursor = 'pointer';
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.justifyContent = 'center';

    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('width', '24');
    svg.setAttribute('height', '24');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(svgNs, 'path');
    path.setAttribute('d', 'M8 5v14l11-7z');
    svg.appendChild(path);
    btn.appendChild(svg);

    btn.addEventListener('pointerenter', () => {
      if (this.manifest && !this.controller && typeof document !== 'undefined') {
        const probe = document.createElement('video');
        if (!canPlayNativeHls(probe)) {
          void loadHlsConstructor();
        }
      }
    });
    btn.addEventListener('click', () => {
      void this.activatePlayer();
    });

    figure.appendChild(btn);
    shadow.replaceChildren(figure);
  }
}

export function defineMoreflowVideoElement(tagName = 'moreflow-video'): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, MoreflowVideoElement);
  }
}
