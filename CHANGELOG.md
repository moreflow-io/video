# Changelog

All notable changes to `@moreflow/video` are documented in this file.

## Unreleased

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
