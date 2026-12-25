# `@moreflow/video`

Embed moreflow hosted videos on any website. The playback code loads only when a visitor
plays the video, so the page stays fast.

`videoId` is the public key shown in the video's embed settings in moreflow.

## HTML, WordPress, Webflow and Framer

Paste these two lines where the video belongs. No installation is needed.

```html
<script src="https://api.moreflow.io/public/sdk/video/browser.js" defer></script>
<moreflow-video video-id="pub_demo_key"></moreflow-video>
```

A Content Security Policy must allow `https://api.moreflow.io` in `script-src` and
`https://media.moreflow.io` in `connect-src`, `img-src` and `media-src`, plus `blob:` in
`media-src` and `worker-src`.

## React

```bash
npm install @moreflow/video
```

```tsx
import { MoreflowVideo } from '@moreflow/video/react';

export function ProductVideo() {
  return <MoreflowVideo videoId="pub_demo_key" />;
}
```

## Next.js (App Router)

Load the video on the server, so the poster is in the first HTML and search engines read
the `VideoObject` data. `loadMoreflowVideo` works in any server code despite its entry name:

```tsx
// app/demo/page.tsx
import { MoreflowVideo } from '@moreflow/video/react';
import { loadMoreflowVideo } from '@moreflow/video/tanstack-start';

export default async function DemoPage() {
  const { manifest, transcript, jsonLd } = await loadMoreflowVideo({ videoId: 'pub_demo_key' });
  return <MoreflowVideo manifest={manifest} transcript={transcript} jsonLd={jsonLd} showTranscript />;
}
```

## TanStack Start SSR + `<MoreflowVideo />`

Load the video manifest, optional transcript, poster preload link, and Schema.org `VideoObject` JSON-LD on the server, then pass `manifest` and `transcript` to `<MoreflowVideo />` for zero-CLS initial paint with zero playback JS until play:

```tsx
import { loadMoreflowVideo } from '@moreflow/video/tanstack-start';
import { MoreflowVideo } from '@moreflow/video/react';

export async function loadHeroVideo() {
  return loadMoreflowVideo({
    videoId: 'pub_demo_key',
    includeTranscript: true
  });
}

export function HeroVideoSection({ data }: { data: Awaited<ReturnType<typeof loadHeroVideo>> }) {
  return (
    <MoreflowVideo
      manifest={data.manifest}
      transcript={data.transcript}
      jsonLd={data.jsonLd}
      showTranscript
    />
  );
}
```

## Custom CTA slot (`@moreflow/meetings` / `@moreflow/forms`)

Use `renderCta` to render a custom React CTA (such as a booking button or lead form) when the video reaches `endCta.atSeconds` or finishes playing:

```tsx
import { MoreflowVideo } from '@moreflow/video/react';

export function VideoWithBookingCta({ videoId }: { videoId: string }) {
  return (
    <MoreflowVideo
      videoId={videoId}
      renderCta={({ ctaId, recordCtaClick }) => (
        <a
          href="/book-demo"
          onClick={() => recordCtaClick(ctaId)}
        >
          Book a 15-minute call
        </a>
      )}
    />
  );
}
```

## `<moreflow-video>` with a bundler

In Vue, Svelte and other bundled apps, install the package and register the `<moreflow-video>` custom element:

```ts
import { defineMoreflowVideoElement } from '@moreflow/video';

defineMoreflowVideoElement();
```

```html
<moreflow-video
  video-id="pub_demo_key"
  aspect-ratio="16:9"
  poster-mode="animated"
  accent-color="#2563eb"
></moreflow-video>
```

## Telemetry & CSS variable theming

Telemetry automatically wires into `window.moreflowAnalytics.track` (from `@moreflow/analytics` or `/_mf/a.js`; events fired before the tracker loads are queued on `window.moreflowAnalytics.q`) and emits:

- `video_impression` (`video_id`, `embed_loaded`, `in_viewport`)
- `video_play` (`video_id`, `view_id`, `muted_autoplay`)
- `video_milestone` (`video_id`, `view_id`, `milestone`: `25 | 50 | 75 | 100`)
- `video_engagement` (`video_id`, `view_id`, `watch_seconds_delta`, `duration_seconds`, `max_percent`, `buckets`)
- `video_cta_click` (`video_id`, `view_id`, `cta_id`)

Customize the accent color and corner radius with CSS custom properties:

```css
.my-player {
  --mf-video-accent: #16a34a;
  --mf-video-radius: 12px;
}
```
