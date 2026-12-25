import type { StoryboardCue } from './types';

export type StoryboardThumbnailStyle = {
  backgroundImage: string;
  backgroundPosition: string;
  backgroundRepeat: 'no-repeat';
  width: string;
  height: string;
};

export function buildStoryboardVttCueStyle(cue: StoryboardCue): StoryboardThumbnailStyle {
  return {
    backgroundImage: `url("${cue.imageUrl}")`,
    backgroundPosition: `-${cue.x}px -${cue.y}px`,
    backgroundRepeat: 'no-repeat',
    width: `${cue.w}px`,
    height: `${cue.h}px`,
  };
}
