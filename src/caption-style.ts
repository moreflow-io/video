// Readable subtitles: high-contrast cues that lift above the control bar while it is visible.
const ROOT = '[data-mf-video-root="true"]';
const RAISED = '[data-mf-video-captions-raised="true"]';

export const CAPTION_STYLE_CSS = [
  `${ROOT} video::cue{background-color:rgba(9,9,11,0.78);color:#ffffff;font-family:inherit;font-size:1.05em;line-height:1.4;text-shadow:0 1px 2px rgba(0,0,0,0.85)}`,
  `${ROOT} video::-webkit-media-text-track-container{transition:transform 0.25s ease}`,
  `${ROOT} video::-webkit-media-text-track-display{padding:0.15em 0.45em;border-radius:4px}`,
  `${ROOT} ${RAISED} video::-webkit-media-text-track-container{transform:translateY(-64px)}`,
].join('\n');
