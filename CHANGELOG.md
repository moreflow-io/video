# Changelog

All notable changes to `@moreflow/video` are documented in this file.

## Unreleased

## 0.1.0

- Initial release of `@moreflow/video`:
  - Zero-JS-until-play `<MoreflowVideo />` React component and `useMoreflowVideo` hook (`@moreflow/video/react`) with locked aspect-ratio SSR `<figure>`, `poster.webp` eager render, reduced-motion/Save-Data-aware `preview.mp4` viewport mount, dynamic `import('hls.js')` on hover/click, Wistia-grade accessible controls, storyboard VTT scrub-bar thumbnails, chapter markers, WebVTT captions, clickable transcript panel, hero click-to-unmute mode, and timed/end-screen CTA slots.
  - `@moreflow/video/tanstack-start` SSR loader (`loadMoreflowVideo`) returning `{ manifest, transcript, preloadLinks, jsonLd }` and `buildVideoObjectJsonLd` for Schema.org `VideoObject` structured data.
  - Headless player controller (`createMoreflowVideoController`), storyboard VTT parser (`parseStoryboardVtt`), manifest/transcript loaders (`loadVideoManifest`, `loadVideoTranscript`), engagement telemetry engine (`createVideoTelemetryController`), and `<moreflow-video>` Web Component (`defineMoreflowVideoElement`).
