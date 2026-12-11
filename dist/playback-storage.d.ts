/** Positions at or past this fraction of the duration count as "watched" and are cleared. */
export declare const RESUME_CLEAR_FRACTION = 0.95;
/** Minimum interval between writes during playback. */
export declare const RESUME_WRITE_INTERVAL_MS = 5000;
export declare function readPlaybackPosition(videoId: string): number | null;
export declare function clearPlaybackPosition(videoId: string): void;
/** Saves the position, or clears it once the viewer has watched at least 95%. */
export declare function writePlaybackPosition(videoId: string, seconds: number, durationSeconds: number): void;
/** Throttled writer for timeupdate events; `flush` writes immediately (pause, page hide). */
export declare function createPlaybackPositionWriter(videoId: string, now?: () => number): {
    update: (seconds: number, durationSeconds: number) => void;
    flush: (seconds: number, durationSeconds: number) => void;
};
