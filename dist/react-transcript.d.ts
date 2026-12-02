import type { VideoTranscriptDocument } from './types';
export type MoreflowVideoTranscriptProps = {
    transcript: VideoTranscriptDocument;
    currentTime: number;
    onSeekToSegment: (startSeconds: number) => void;
};
export declare function MoreflowVideoTranscript(props: MoreflowVideoTranscriptProps): import("react").JSX.Element;
