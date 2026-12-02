// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { defineMoreflowVideoElement } from './index';
import { MoreflowVideo } from './react';
import { loadMoreflowVideo } from './tanstack-start';
import type { PublicVideoManifest } from './types';

const mockManifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_demo_key',
  revision: 1,
  title: 'Demo',
  durationSeconds: 60,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_demo_key/1/master.m3u8',
  posterUrl: 'https://media.moreflow.io/v/pub_demo_key/1/poster.webp',
  previewUrl: 'https://media.moreflow.io/v/pub_demo_key/1/preview.mp4',
  storyboardUrl: 'https://media.moreflow.io/v/pub_demo_key/1/storyboard.webp',
  storyboardVttUrl: 'https://media.moreflow.io/v/pub_demo_key/1/storyboard.vtt',
  playerConfig: {
    endCta: { label: 'Book', url: '/book-demo', ctaId: 'book_call', atSeconds: 0 }
  },
  chapters: [],
  captions: [],
  transcriptUrl: null,
  updatedAt: '2026-12-01T10:00:00.000Z'
};

describe('README examples', () => {
  it('compiles and runs TanStack Start SSR + React + Web Component examples', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(mockManifest), { status: 200 }));
    const data = await loadMoreflowVideo({
      videoId: 'pub_demo_key',
      includeTranscript: true,
      fetch: fetchMock
    });

    const rendered = render(
      <MoreflowVideo manifest={data.manifest} transcript={data.transcript} jsonLd={data.jsonLd} showTranscript />
    );
    expect(rendered.container.querySelector('figure')).not.toBeNull();
    rendered.unmount();

    const customCta = render(
      <MoreflowVideo
        manifest={mockManifest}
        renderCta={({ ctaId, recordCtaClick }) => (
          <a href="/book-demo" onClick={() => recordCtaClick(ctaId)}>
            Book a 15-minute call
          </a>
        )}
      />
    );
    expect(customCta.container.querySelector('a')?.textContent).toBe('Book a 15-minute call');
    customCta.unmount();

    defineMoreflowVideoElement();
    expect(customElements.get('moreflow-video')).toBeDefined();
  });
});
