// Seek bar for <moreflow-video>: Pointer Events drag-scrubbing, buffered range, chapter markers, and a
// horizontally clamped storyboard thumbnail tooltip.
import { formatTimeLabel } from './format-time';
import type { MoreflowVideoLabels } from './i18n';
import { clampTooltipLeft, percentOf } from './scrubber-geometry';
import { findStoryboardCueAtTime } from './storyboard';
import { buildStoryboardVttCueStyle } from './storyboard-style';
import type { HostedVideoChapter, StoryboardCue } from './types';
import { createEl } from './web-component-dom';

const TEXT_TOOLTIP_WIDTH = 52;
const TOOLTIP_PADDING = 3;

export type ScrubberState = {
  currentTime: number;
  duration: number;
  bufferedEnd: number;
};

export type WebScrubber = {
  element: HTMLDivElement;
  update: (state: ScrubberState, labels: MoreflowVideoLabels) => void;
  setChapters: (chapters: readonly HostedVideoChapter[]) => void;
  setStoryboardCues: (cues: readonly StoryboardCue[]) => void;
};

function safeCapture(el: HTMLElement, pointerId: number): void {
  try {
    if (typeof el.setPointerCapture === 'function') el.setPointerCapture(pointerId);
  } catch {
    // Capture can throw for synthetic or already-released pointers; dragging still works without it.
  }
}

function safeRelease(el: HTMLElement, pointerId: number): void {
  try {
    if (typeof el.hasPointerCapture === 'function' && !el.hasPointerCapture(pointerId)) return;
    if (typeof el.releasePointerCapture === 'function') el.releasePointerCapture(pointerId);
  } catch {
    // Already released.
  }
}

export function createWebScrubber(onSeek: (seconds: number) => void): WebScrubber {
  const buffered = createEl('div', { class: 'mf-fill mf-buffered', 'data-mf-video-buffered': 'true' });
  const hoverFill = createEl('div', { class: 'mf-fill mf-hover-fill', hidden: '' });
  const progress = createEl('div', { class: 'mf-fill mf-progress', 'data-mf-video-progress': 'true' });
  const markers = createEl('div');
  const thumb = createEl('span', { class: 'mf-thumb', 'data-mf-video-thumb': 'true' });
  const track = createEl('div', { class: 'mf-track' }, [buffered, hoverFill, progress, markers, thumb]);
  const frame = createEl('div', { class: 'mf-tooltip-frame', hidden: '' });
  const tooltipTime = createEl('span', { class: 'mf-tooltip-time' });
  const tooltip = createEl('div', { class: 'mf-tooltip', 'data-mf-storyboard-tooltip': 'true', hidden: '' }, [
    frame,
    tooltipTime,
  ]);
  const element = createEl(
    'div',
    { class: 'mf-scrubber', role: 'slider', tabindex: '0', 'data-mf-video-scrubber': 'true' },
    [tooltip, track]
  );

  let state: ScrubberState = { currentTime: 0, duration: 0, bufferedEnd: 0 };
  let chapters: readonly HostedVideoChapter[] = [];
  let cues: readonly StoryboardCue[] = [];
  let hoverTime: number | null = null;
  let focused = false;
  let draggingPointer: number | null = null;

  const duration = (): number => (state.duration > 0 ? state.duration : 0);
  const clampTarget = (target: number): number => Math.max(0, duration() > 0 ? Math.min(duration(), target) : target);

  const renderActive = (): void => {
    element.setAttribute('data-active', hoverTime !== null || focused ? 'true' : 'false');
  };

  const renderHover = (): void => {
    renderActive();
    if (hoverTime === null) {
      tooltip.hidden = true;
      hoverFill.hidden = true;
      return;
    }
    const hoverPercent = percentOf(hoverTime, duration());
    const cue = findStoryboardCueAtTime(cues, hoverTime);
    if (cue) {
      const style = buildStoryboardVttCueStyle(cue);
      frame.style.backgroundImage = style.backgroundImage;
      frame.style.backgroundPosition = style.backgroundPosition;
      frame.style.backgroundRepeat = style.backgroundRepeat;
      frame.style.width = style.width;
      frame.style.height = style.height;
      frame.hidden = false;
    } else {
      frame.hidden = true;
    }
    tooltipTime.textContent = formatTimeLabel(hoverTime);
    const trackWidth = element.getBoundingClientRect().width;
    const tooltipWidth = cue ? cue.w + TOOLTIP_PADDING * 2 : TEXT_TOOLTIP_WIDTH;
    tooltip.style.left =
      trackWidth > 0
        ? `${clampTooltipLeft((hoverPercent / 100) * trackWidth, tooltipWidth, trackWidth)}px`
        : `${hoverPercent}%`;
    tooltip.hidden = false;
    hoverFill.style.width = `${hoverPercent}%`;
    hoverFill.hidden = false;
  };

  const renderMarkers = (): void => {
    const total = duration();
    markers.replaceChildren(
      ...(total > 0 ? chapters.filter((chapter) => chapter.startSeconds > 0) : []).map((chapter) => {
        const marker = createEl('span', {
          class: 'mf-chapter-marker',
          title: chapter.title,
          'data-mf-chapter-marker': 'true',
        });
        marker.style.left = `${percentOf(chapter.startSeconds, total)}%`;
        return marker;
      })
    );
  };

  const seekFromEvent = (event: PointerEvent, commit: boolean): void => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || duration() <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const target = clampTarget(ratio * duration());
    hoverTime = target;
    renderHover();
    if (commit) onSeek(target);
  };

  const endDrag = (event: PointerEvent): void => {
    if (draggingPointer !== event.pointerId) return;
    draggingPointer = null;
    safeRelease(element, event.pointerId);
    if (event.pointerType !== 'mouse') {
      hoverTime = null;
      renderHover();
    }
  };

  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.stopPropagation();
    draggingPointer = event.pointerId;
    safeCapture(element, event.pointerId);
    seekFromEvent(event, true);
  });
  element.addEventListener('pointermove', (event) => {
    const dragging = draggingPointer === event.pointerId;
    if (!dragging && event.pointerType !== 'mouse') return;
    seekFromEvent(event, dragging);
  });
  element.addEventListener('pointerup', (event) => {
    if (draggingPointer === event.pointerId) seekFromEvent(event, true);
    endDrag(event);
  });
  element.addEventListener('pointercancel', endDrag);
  element.addEventListener('pointerleave', () => {
    if (draggingPointer !== null) return;
    hoverTime = null;
    renderHover();
  });
  element.addEventListener('keydown', (event) => {
    if (duration() <= 0) return;
    const targets: Record<string, number> = {
      ArrowRight: state.currentTime + 5,
      ArrowLeft: state.currentTime - 5,
      Home: 0,
      End: duration(),
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    onSeek(clampTarget(target));
  });
  element.addEventListener('focus', () => {
    focused = true;
    renderActive();
  });
  element.addEventListener('blur', () => {
    focused = false;
    renderActive();
  });

  const update = (next: ScrubberState, labels: MoreflowVideoLabels): void => {
    const durationChanged = next.duration !== state.duration;
    state = next;
    const total = duration();
    const progressPercent = percentOf(next.currentTime, total);
    progress.style.width = `${progressPercent}%`;
    thumb.style.left = `${progressPercent}%`;
    buffered.style.width = `${Math.max(progressPercent, percentOf(next.bufferedEnd, total))}%`;
    element.setAttribute('aria-label', labels.seek);
    element.setAttribute('aria-valuemin', '0');
    element.setAttribute('aria-valuemax', String(Math.round(total)));
    element.setAttribute('aria-valuenow', String(Math.round(next.currentTime)));
    element.setAttribute(
      'aria-valuetext',
      `${formatTimeLabel(next.currentTime)} ${labels.timeOf} ${formatTimeLabel(total)}`
    );
    if (durationChanged) renderMarkers();
  };

  renderActive();
  return {
    element,
    update,
    setChapters: (next) => {
      chapters = next;
      renderMarkers();
    },
    setStoryboardCues: (next) => {
      cues = next;
    },
  };
}
