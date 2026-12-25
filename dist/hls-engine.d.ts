export type HlsLevelLike = {
    height?: number;
    width?: number;
    bitrate?: number;
};
export type HlsInstanceLike = {
    levels?: HlsLevelLike[];
    currentLevel: number;
    loadSource: (url: string) => void;
    attachMedia: (media: HTMLVideoElement) => void;
    startLoad: (startPosition?: number) => void;
    recoverMediaError: () => void;
    on: (event: string, listener: (...args: unknown[]) => void) => void;
    destroy: () => void;
};
export type HlsConstructorLike = {
    new (config?: Record<string, unknown>): HlsInstanceLike;
    isSupported: () => boolean;
    Events: {
        MANIFEST_PARSED: string;
        LEVEL_SWITCHED: string;
        ERROR: string;
        FRAG_LOADED?: string;
    };
    ErrorTypes?: {
        NETWORK_ERROR: string;
        MEDIA_ERROR: string;
    };
};
/** Replaces how hls.js is loaded; the script-tag build has no bundler to resolve the package. */
export declare function setHlsImporter(importer: () => Promise<unknown>): void;
export declare function loadHlsConstructor(): Promise<HlsConstructorLike | null>;
export declare function canPlayNativeHls(video?: Pick<HTMLVideoElement, 'canPlayType'> | null): boolean;
type NavigatorLike = {
    userAgent?: string;
    maxTouchPoints?: number;
} | undefined;
/** True for Apple Safari/WebKit (iOS, iPadOS, macOS) — not Chromium, Firefox, Android, or Samsung Internet. */
export declare function isAppleSafari(nav?: NavigatorLike): boolean;
/** Whether native HLS should win without loading hls.js at all. */
export declare function prefersNativeHls(video: Pick<HTMLVideoElement, 'canPlayType'> | null, nav?: NavigatorLike): boolean;
export type HlsEngine = 'hls.js' | 'native';
export declare function selectHlsEngine(video: Pick<HTMLVideoElement, 'canPlayType'>, HlsCtor: Pick<HlsConstructorLike, 'isSupported'> | null, nav?: NavigatorLike): HlsEngine;
export declare const MAX_NETWORK_RECOVERIES = 3;
export declare const MAX_MEDIA_RECOVERIES = 2;
/**
 * Attaches a bounded recovery handler to hls.js fatal errors: network errors
 * restart loading, media errors call recoverMediaError, each up to a limit.
 * `onUnrecoverable` fires once when recovery gives up.
 */
export declare function attachHlsRecovery(hls: HlsInstanceLike, HlsCtor: HlsConstructorLike, onUnrecoverable: () => void): void;
export {};
