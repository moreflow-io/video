// Cross-browser fullscreen: standard API, WebKit-prefixed API (older Safari),
// and the iOS Safari video-only fallback (`webkitEnterFullscreen`), which is the
// only fullscreen iPhone Safari offers.

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type WebkitElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type WebkitVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
  webkitSupportsFullscreen?: boolean;
};

export function isFullscreenActive(video: HTMLVideoElement | null, doc: Document = document): boolean {
  const d = doc as WebkitDocument;
  if (d.fullscreenElement || d.webkitFullscreenElement) return true;
  return Boolean(video && (video as WebkitVideo).webkitDisplayingFullscreen);
}

async function exitFullscreen(video: HTMLVideoElement | null, doc: Document): Promise<void> {
  const d = doc as WebkitDocument;
  if (d.fullscreenElement && typeof d.exitFullscreen === 'function') {
    await d.exitFullscreen();
    return;
  }
  if (d.webkitFullscreenElement && typeof d.webkitExitFullscreen === 'function') {
    await d.webkitExitFullscreen();
    return;
  }
  const v = video as WebkitVideo | null;
  if (v?.webkitDisplayingFullscreen && typeof v.webkitExitFullscreen === 'function') {
    v.webkitExitFullscreen();
  }
}

async function enterFullscreen(container: HTMLElement | null, video: HTMLVideoElement | null): Promise<void> {
  const target = (container ?? video) as WebkitElement | null;
  if (target && typeof target.requestFullscreen === 'function') {
    try {
      await target.requestFullscreen();
      return;
    } catch {
      // Fall through to the prefixed / video-only fallbacks.
    }
  }
  if (target && typeof target.webkitRequestFullscreen === 'function') {
    try {
      await target.webkitRequestFullscreen();
      return;
    } catch {
      // Fall through to the iOS video-only fallback.
    }
  }
  const v = video as WebkitVideo | null;
  if (v && typeof v.webkitEnterFullscreen === 'function') {
    v.webkitEnterFullscreen();
  }
}

export async function toggleFullscreenWithFallback(
  container: HTMLElement | null,
  video: HTMLVideoElement | null,
  doc: Document = document
): Promise<void> {
  if (isFullscreenActive(video, doc)) {
    await exitFullscreen(video, doc);
  } else {
    await enterFullscreen(container, video);
  }
}

const DOCUMENT_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'] as const;
const VIDEO_EVENTS = ['webkitbeginfullscreen', 'webkitendfullscreen'] as const;

/** Calls `onChange(active)` whenever any fullscreen flavour starts or ends. Returns an unsubscribe. */
export function subscribeFullscreenChange(
  video: HTMLVideoElement,
  onChange: (active: boolean) => void,
  doc: Document | null = typeof document === 'undefined' ? null : document
): () => void {
  const handler = (event: Event): void => {
    if (event.type === 'webkitbeginfullscreen') onChange(true);
    else if (event.type === 'webkitendfullscreen') onChange(false);
    else onChange(doc ? isFullscreenActive(video, doc) : false);
  };
  for (const name of DOCUMENT_EVENTS) doc?.addEventListener(name, handler);
  for (const name of VIDEO_EVENTS) video.addEventListener(name, handler);
  return () => {
    for (const name of DOCUMENT_EVENTS) doc?.removeEventListener(name, handler);
    for (const name of VIDEO_EVENTS) video.removeEventListener(name, handler);
  };
}
