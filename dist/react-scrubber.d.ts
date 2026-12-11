import type { MoreflowVideoLabels } from './i18n';
import { clampTooltipLeft } from './scrubber-geometry';
import type { HostedVideoChapter, StoryboardCue } from './types';
export type MoreflowVideoScrubberProps = {
    accentColor: string;
    labels: MoreflowVideoLabels;
    currentTime: number;
    duration: number;
    bufferedEnd: number;
    chapters: readonly HostedVideoChapter[];
    showChapters: boolean;
    storyboardCues: readonly StoryboardCue[];
    maxSeekSeconds?: number | null | undefined;
    seekClampEnabled?: boolean | undefined;
    onSeek: (seconds: number) => void;
};
export { clampTooltipLeft };
export declare function MoreflowVideoScrubber(props: MoreflowVideoScrubberProps): import("react").JSX.Element;
