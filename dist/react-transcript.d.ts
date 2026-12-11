import { type MoreflowVideoLabels } from './i18n';
import type { VideoTranscriptDocument } from './types';
export type MoreflowVideoTranscriptProps = {
    transcript: VideoTranscriptDocument;
    currentTime: number;
    onSeekToSegment: (startSeconds: number) => void;
    labels?: Pick<MoreflowVideoLabels, 'transcript' | 'showTranscript' | 'hideTranscript'> | undefined;
};
export declare function MoreflowVideoTranscript(props: MoreflowVideoTranscriptProps): import("react").JSX.Element;
