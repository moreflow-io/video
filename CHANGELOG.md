# Changelog

All notable changes to `@moreflow/video` are documented in this file.

## Unreleased

## 0.2.0

- **Breaking — requires the next minor release:** the minimum Node.js version is 22.12. Node.js 18 and 20 no longer receive security fixes. Browser support is unchanged (moreflow-d28s0o.2).
- The package also loads through `require()`, so CommonJS projects can use it without a dynamic import (moreflow-d28s0o.2).
- Fix: the repository, issue and README links on npm open this package's own repository instead of a missing page (moreflow-d28s0o.1).
- `@moreflow/video/react` is marked as a client module, so it works in the Next.js App Router without a wrapper file (moreflow-d28s0o.5).
- Add a script-tag build at `https://api.moreflow.io/public/sdk/video/browser.js` (`@moreflow/video/browser`). It registers `<moreflow-video>` without a bundler and loads the playback code on play (moreflow-d28s0o.3).
- Fix: after a failed load of the playback code, the next play tries again (moreflow-d28s0o.3).
- Fix: a `<moreflow-video>` that is in the page before the script loads requests its manifest once instead of once per attribute (moreflow-d28s0o.8).
- Docs: add HTML, React and Next.js instructions (moreflow-d28s0o.5).

## 0.1.3

- Bundle private shared helpers for the standalone public SDK mirror and update workspace build metadata (moreflow-jd3ixy.5).

## 0.1.2

- Sales-grade control bar: inline SVG icons, hover volume slider, one Settings popover (Speed, Quality, Captions) instead of native selects, and a Chapters popover. PiP is now opt-in (`controlToggles.pip` defaults to `false`).
- Buffered range bar (`bufferedEnd` in controller state, `readBufferedEnd`), hover/drag scrubber thumb, and a storyboard tooltip clamped inside the player.
- Controls auto-hide after 2.5s of inactivity while playing and stay visible while paused, hovered, focused, or while a menu is open.
- Readable caption styling that lifts captions above the visible control bar.
- `locale` (`'de' | 'en'`) and `labels` props localize every control string and aria-label; `MOREFLOW_VIDEO_LABELS` and `resolveVideoLabels` are exported.
- Defer animated `preview.mp4` mount until after `window.load`, poster settlement, and idle; cross-fade in on first frame, pause off-screen, skip on slow cellular links (`slow-2g`/`2g`/`3g`), and support `posterFetchPriority` (defaulting to `'high'` in `hero` mode).

## 0.1.1

- Export `sanitizeAccentColor` and `isSafeHttpUrl` to restrict accent colors to strict CSS hex and end-CTA URLs to `http:`/`https:`, and replace `innerHTML` in `<moreflow-video>` with safe DOM construction.
- Fix React player re-attachment, `crossOrigin` caption loading, attach/destroy race, single-counted `embed_loaded` telemetry, viewport impression reporting, and keyboard accessibility.

## 0.1.0

- Initial release of `@moreflow/video`:
  - Zero-JS-until-play `<MoreflowVideo />` React component and `useMoreflowVideo` hook (`@moreflow/video/react`) with locked aspect-ratio SSR `<figure>`, `poster.webp` eager render, reduced-motion/Save-Data-aware `preview.mp4` viewport mount, dynamic `import('hls.js')` on hover/click, Wistia-grade accessible controls, storyboard VTT scrub-bar thumbnails, chapter markers, WebVTT captions, clickable transcript panel, hero click-to-unmute mode, and timed/end-screen CTA slots.
  - `@moreflow/video/tanstack-start` SSR loader (`loadMoreflowVideo`) returning `{ manifest, transcript, preloadLinks, jsonLd }` and `buildVideoObjectJsonLd` for Schema.org `VideoObject` structured data.
  - Headless player controller (`createMoreflowVideoController`), storyboard VTT parser (`parseStoryboardVtt`), manifest/transcript loaders (`loadVideoManifest`, `loadVideoTranscript`), engagement telemetry engine (`createVideoTelemetryController`), and `<moreflow-video>` Web Component (`defineMoreflowVideoElement`).
