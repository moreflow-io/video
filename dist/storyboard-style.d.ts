import type { StoryboardCue } from './types';
export type StoryboardThumbnailStyle = {
    backgroundImage: string;
    backgroundPosition: string;
    backgroundRepeat: 'no-repeat';
    width: string;
    height: string;
};
export declare function buildStoryboardVttCueStyle(cue: StoryboardCue): StoryboardThumbnailStyle;
