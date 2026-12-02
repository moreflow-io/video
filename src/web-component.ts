import { createMoreflowVideoController, type MoreflowVideoController } from './controller';
import { loadVideoManifest, parseAspectRatioCss, resolvePlayerConfig } from './manifest';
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

  connectedCallback(): void {
    this.renderPosterShell();
    void this.initManifest();
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.controller?.destroy();
    this.controller = null;
  }

  attributeChangedCallback(): void {
    if (this.isConnected) {
      this.renderPosterShell();
      void this.initManifest();
    }
  }

  private async initManifest(): Promise<void> {
    const videoId = this.getAttribute('video-id');
    if (!videoId) return;
    const mediaBaseUrl = this.getAttribute('media-base-url') ?? undefined;
    try {
      this.manifest = await loadVideoManifest({ videoId, mediaBaseUrl });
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
          if (entry.isIntersecting && !this.activated) {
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
    if (this.activated || !this.manifest) return;
    this.activated = true;
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const figure = shadow.querySelector('figure');
    if (!figure) return;

    figure.innerHTML = '';
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.style.cssText = 'width:100%;height:100%;display:block;background:#000;';
    figure.appendChild(video);

    this.controller = createMoreflowVideoController({ manifest: this.manifest });
    this.controller.telemetry.recordImpression(true);
    await this.controller.attach(video);
    await this.controller.play().catch(() => undefined);
  }

  private renderPosterShell(): void {
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    const aspectRatio = parseAspectRatioCss(this.getAttribute('aspect-ratio') ?? this.manifest?.aspectRatio);
    const accent = this.getAttribute('accent-color') ?? this.manifest?.playerConfig?.accentColor ?? '#2563eb';
    const posterUrl = this.manifest?.posterUrl ?? '';
    const title = this.manifest?.title ?? 'Play video';

    shadow.innerHTML = `
      <figure style="position:relative;margin:0;width:100%;aspect-ratio:${aspectRatio};background:#09090b;overflow:hidden;border-radius:var(--mf-video-radius,8px);">
        ${posterUrl ? `<img src="${posterUrl}" alt="${title.replace(/"/g, '&quot;')}" loading="eager" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block;" />` : ''}
        <button type="button" aria-label="Play ${title.replace(/"/g, '&quot;')}" style="position:absolute;inset:0;margin:auto;width:64px;height:64px;border-radius:9999px;border:none;background:${accent};color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
        </button>
      </figure>
    `;
    const btn = shadow.querySelector('button');
    if (btn) {
      btn.addEventListener('pointerenter', () => {
        if (this.manifest && !this.controller) {
          void createMoreflowVideoController({ manifest: this.manifest }).preloadHls();
        }
      });
      btn.addEventListener('click', () => {
        void this.activatePlayer();
      });
    }
  }
}

export function defineMoreflowVideoElement(tagName = 'moreflow-video'): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, MoreflowVideoElement);
  }
}
