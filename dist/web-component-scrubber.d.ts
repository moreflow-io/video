import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoChapter, StoryboardCue } from './types';
export type ScrubberState = {
    currentTime: number;
    duration: number;
    bufferedEnd: number;
};
export type WebScrubber = {
    element: HTMLDivElement;
    update: (state: ScrubberState, labels: MoreflowVideoLabels) => void;
    setChapters: (chapters: readonly HostedVideoChapter[]) => void;
    setStoryboardCues: (cues: readonly StoryboardCue[]) => void;
};
export declare function createWebScrubber(onSeek: (seconds: number) => void): WebScrubber;
