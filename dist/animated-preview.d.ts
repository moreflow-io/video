/**
 * Skips the decorative animated preview clip when the viewer prefers reduced motion,
 * has Save-Data enabled, or is on a slow cellular link (`slow-2g`, `2g`, `3g`).
 */
export declare function shouldSkipAnimatedPreview(): boolean;
/**
 * Defers mounting the decorative `preview.mp4` until after `window.load`, the poster `<img>`
 * (if present) has settled, and an idle slice passes, so it never competes with the poster or LCP.
 */
export declare function scheduleAnimatedPreviewMount(getPosterImage: () => HTMLImageElement | null, onReady: () => void): () => void;
