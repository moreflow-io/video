import type { StoryboardCue } from './types';
export declare function parseVttTimestamp(raw: string): number;
export declare function parseStoryboardVtt(vttText: string, baseUrl?: string): StoryboardCue[];
export declare function findStoryboardCueAtTime(cues: readonly StoryboardCue[], seconds: number): StoryboardCue | null;
