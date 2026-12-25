// Player chrome copy (DE/EN). Every visible string and aria-label of the React player comes from here.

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

export const MOREFLOW_VIDEO_LABELS: Readonly<Record<MoreflowVideoLocale, MoreflowVideoLabels>> = {
  en: {
    play: 'Play',
    pause: 'Pause',
    replay: 'Replay',
    video: 'video',
    videoThumbnail: 'Video thumbnail',
    clickForSound: 'Click for sound',
    mute: 'Mute',
    unmute: 'Unmute',
    volume: 'Volume',
    seek: 'Seek',
    timeOf: 'of',
    settings: 'Settings',
    back: 'Back',
    speed: 'Speed',
    normalSpeed: 'Normal',
    quality: 'Quality',
    auto: 'Auto',
    captions: 'Captions',
    off: 'Off',
    chapters: 'Chapters',
    pictureInPicture: 'Picture in Picture',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    continueWatching: 'Continue watching',
    buffering: 'Loading video',
    errorTitle: 'This video could not be played.',
    errorBody: 'Check your connection and try again.',
    retry: 'Retry',
    transcript: 'Transcript',
    showTranscript: 'Show transcript',
    hideTranscript: 'Hide transcript',
  },
  de: {
    play: 'Abspielen',
    pause: 'Pausieren',
    replay: 'Erneut abspielen',
    video: 'Video',
    videoThumbnail: 'Video-Vorschaubild',
    clickForSound: 'Für Ton klicken',
    mute: 'Stummschalten',
    unmute: 'Ton einschalten',
    volume: 'Lautstärke',
    seek: 'Zeitleiste',
    timeOf: 'von',
    settings: 'Einstellungen',
    back: 'Zurück',
    speed: 'Geschwindigkeit',
    normalSpeed: 'Normal',
    quality: 'Qualität',
    auto: 'Automatisch',
    captions: 'Untertitel',
    off: 'Aus',
    chapters: 'Kapitel',
    pictureInPicture: 'Bild-in-Bild',
    fullscreen: 'Vollbild',
    exitFullscreen: 'Vollbild beenden',
    continueWatching: 'Weiterschauen',
    buffering: 'Video wird geladen',
    errorTitle: 'Dieses Video konnte nicht abgespielt werden.',
    errorBody: 'Prüfe deine Verbindung und versuche es erneut.',
    retry: 'Erneut versuchen',
    transcript: 'Transkript',
    showTranscript: 'Transkript anzeigen',
    hideTranscript: 'Transkript ausblenden',
  },
};

export function resolveVideoLabels(
  locale: MoreflowVideoLocale | undefined,
  overrides?: Partial<MoreflowVideoLabels> | undefined
): MoreflowVideoLabels {
  const base = MOREFLOW_VIDEO_LABELS[locale === 'de' ? 'de' : 'en'];
  return overrides ? { ...base, ...overrides } : base;
}
