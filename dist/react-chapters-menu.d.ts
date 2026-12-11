import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoChapter } from './types';
export type ChaptersMenuProps = {
    labels: MoreflowVideoLabels;
    chapters: readonly HostedVideoChapter[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSeek: (seconds: number) => void;
};
export declare function ChaptersMenu(props: ChaptersMenuProps): import("react").JSX.Element;
