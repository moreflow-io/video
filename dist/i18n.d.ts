export type MoreflowVideoLocale = 'de' | 'en';
export type MoreflowVideoLabels = {
    play: string;
    pause: string;
    replay: string;
    /** Fallback for `${play} ${title}` on the poster button when the video has no title. */
    video: string;
    videoThumbnail: string;
    clickForSound: string;
    mute: string;
    unmute: string;
    volume: string;
    seek: string;
    /** Joins current time and duration in the seek slider's value text: "0:10 of 1:40". */
    timeOf: string;
    settings: string;
    back: string;
    speed: string;
    normalSpeed: string;
    quality: string;
    auto: string;
    captions: string;
    off: string;
    chapters: string;
    pictureInPicture: string;
    fullscreen: string;
    exitFullscreen: string;
    continueWatching: string;
    buffering: string;
    errorTitle: string;
    errorBody: string;
    retry: string;
    transcript: string;
    showTranscript: string;
    hideTranscript: string;
};
export declare const MOREFLOW_VIDEO_LABELS: Readonly<Record<MoreflowVideoLocale, MoreflowVideoLabels>>;
export declare function resolveVideoLabels(locale: MoreflowVideoLocale | undefined, overrides?: Partial<MoreflowVideoLabels> | undefined): MoreflowVideoLabels;
