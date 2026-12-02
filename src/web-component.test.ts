// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { defineMoreflowVideoElement, type PublicVideoManifest } from './index';

const manifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_wc_1',
  revision: 1,
  title: 'WC Video',
  durationSeconds: 30,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_wc_1/1/master.m3u8',
  posterUrl: 'https://media.moreflow.io/v/pub_wc_1/1/poster.webp',
  previewUrl: 'https://media.moreflow.io/v/pub_wc_1/1/preview.mp4',
  storyboardUrl: 'https://media.moreflow.io/v/pub_wc_1/1/storyboard.webp',
  storyboardVttUrl: 'https://media.moreflow.io/v/pub_wc_1/1/storyboard.vtt',
  playerConfig: null,
  chapters: [],
  captions: [],
  transcriptUrl: null,
  updatedAt: '2026-12-01T10:00:00.000Z'
};

describe('<moreflow-video> web component', () => {
  it('registers custom element and renders locked-aspect-ratio poster shell before play', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(manifest), { status: 200 }))
    );

    defineMoreflowVideoElement();
    expect(customElements.get('moreflow-video')).toBeDefined();

    const el = document.createElement('moreflow-video');
    el.setAttribute('video-id', 'pub_wc_1');
    document.body.appendChild(el);

    await vi.waitFor(() => {
      const img = el.shadowRoot?.querySelector('img');
      expect(img?.getAttribute('src')).toBe(manifest.posterUrl);
    });

    const figure = el.shadowRoot?.querySelector('figure');
    expect(figure?.style.aspectRatio).toBe('16 / 9');
    expect(el.shadowRoot?.querySelector('button')?.getAttribute('aria-label')).toContain('Play WC Video');

    el.remove();
    vi.unstubAllGlobals();
  });
});
