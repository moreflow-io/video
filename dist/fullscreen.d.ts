export declare function isFullscreenActive(video: HTMLVideoElement | null, doc?: Document): boolean;
export declare function toggleFullscreenWithFallback(container: HTMLElement | null, video: HTMLVideoElement | null, doc?: Document): Promise<void>;
/** Calls `onChange(active)` whenever any fullscreen flavour starts or ends. Returns an unsubscribe. */
export declare function subscribeFullscreenChange(video: HTMLVideoElement, onChange: (active: boolean) => void, doc?: Document | null): () => void;
