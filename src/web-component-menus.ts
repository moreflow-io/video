// Popover menus for <moreflow-video>: one Settings menu (Speed, Quality, Captions submenus, no native
// selects) and a Chapters menu. Both close on outside pointer down and Escape.
import type { MoreflowVideoControllerState } from './controller';
import { formatTimeLabel } from './format-time';
import type { MoreflowVideoLabels } from './i18n';
import { SPEED_OPTIONS } from './playback-speeds';
import type { HostedVideoChapter, PublicVideoManifestCaption } from './types';
import { createButton, createEl, createIcon, type IconName, setLabel } from './web-component-dom';

export type WebPopover = {
  element: HTMLDivElement;
  menu: HTMLDivElement;
  isOpen: () => boolean;
  setOpen: (open: boolean) => void;
  setLabel: (label: string) => void;
};

/** Icon button with an anchored menu panel. `onOpenChange` fires for every open/close transition. */
export function createWebPopover(
  icon: IconName,
  menuAttribute: string,
  onOpenChange: (open: boolean) => void
): WebPopover {
  const button = createButton('mf-btn', '', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
  button.appendChild(createIcon(icon));
  const menu = createEl('div', { class: 'mf-menu', role: 'menu', [menuAttribute]: 'true', hidden: '' });
  const element = createEl('div', { class: 'mf-popover' }, [button, menu]);
  let open = false;

  const onDocumentPointerDown = (event: PointerEvent): void => {
    if (event.composedPath().includes(element)) return;
    setOpen(false);
  };

  function setOpen(next: boolean): void {
    if (open === next) return;
    open = next;
    menu.hidden = !next;
    button.setAttribute('aria-expanded', next ? 'true' : 'false');
    if (next) document.addEventListener('pointerdown', onDocumentPointerDown);
    else document.removeEventListener('pointerdown', onDocumentPointerDown);
    onOpenChange(next);
  }

  button.addEventListener('click', () => setOpen(!open));
  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    button.focus();
  });

  return {
    element,
    menu,
    isOpen: () => open,
    setOpen,
    setLabel: (label) => {
      setLabel(button, label);
      menu.setAttribute('aria-label', label);
    },
  };
}

function menuItem(label: string, onClick: () => void, attrs: Record<string, string> = {}): HTMLButtonElement {
  const item = createEl('button', { type: 'button', class: 'mf-menu-item', role: 'menuitem', ...attrs }, [
    createEl('span', {}, [label]),
  ]);
  item.addEventListener('click', onClick);
  return item;
}

export type SettingsActions = {
  setPlaybackRate: (rate: number) => void;
  setQualityLevel: (index: number) => void;
  setCaptionLanguage: (language: string | null) => void;
};

export type SettingsToggles = { speed: boolean; quality: boolean; captions: boolean };

type SettingsView = 'root' | 'speed' | 'quality' | 'captions';
type Option = { key: string; label: string; selected: boolean; select: () => void };
type Section = { view: Exclude<SettingsView, 'root'>; label: string; value: string; options: Option[] };

function speedLabel(rate: number, labels: MoreflowVideoLabels): string {
  return rate === 1 ? labels.normalSpeed : `${rate}×`;
}

export function buildSettingsSections(
  state: MoreflowVideoControllerState,
  captions: readonly PublicVideoManifestCaption[],
  toggles: SettingsToggles,
  labels: MoreflowVideoLabels,
  actions: SettingsActions
): Section[] {
  const sections: Section[] = [];
  if (toggles.speed) {
    sections.push({
      view: 'speed',
      label: labels.speed,
      value: speedLabel(state.playbackRate, labels),
      options: SPEED_OPTIONS.map((rate) => ({
        key: String(rate),
        label: speedLabel(rate, labels),
        selected: state.playbackRate === rate,
        select: () => actions.setPlaybackRate(rate),
      })),
    });
  }
  if (toggles.quality && state.qualityLevels.length > 0) {
    const current = state.qualityLevels.find((lvl) => lvl.index === state.currentQualityLevel);
    sections.push({
      view: 'quality',
      label: labels.quality,
      value: current?.label ?? labels.auto,
      options: [
        {
          key: '-1',
          label: labels.auto,
          selected: state.currentQualityLevel === -1,
          select: () => actions.setQualityLevel(-1),
        },
        ...state.qualityLevels.map((lvl) => ({
          key: String(lvl.index),
          label: lvl.label,
          selected: state.currentQualityLevel === lvl.index,
          select: () => actions.setQualityLevel(lvl.index),
        })),
      ],
    });
  }
  if (toggles.captions && captions.length > 0) {
    const active = captions.find((caption) => caption.language === state.activeCaptionLanguage);
    sections.push({
      view: 'captions',
      label: labels.captions,
      value: active?.label ?? labels.off,
      options: [
        {
          key: '',
          label: labels.off,
          selected: state.activeCaptionLanguage === null,
          select: () => actions.setCaptionLanguage(null),
        },
        ...captions.map((caption) => ({
          key: caption.language,
          label: caption.label,
          selected: state.activeCaptionLanguage === caption.language,
          select: () => actions.setCaptionLanguage(caption.language),
        })),
      ],
    });
  }
  return sections;
}

export type WebSettingsMenu = {
  popover: WebPopover;
  /** Re-renders the menu; hides the button entirely when no section applies. */
  render: (sections: readonly Section[], labels: MoreflowVideoLabels) => void;
};

export function createWebSettingsMenu(onOpenChange: (open: boolean) => void): WebSettingsMenu {
  let view: SettingsView = 'root';
  let last: { sections: readonly Section[]; labels: MoreflowVideoLabels } | null = null;
  let signature = '';
  const rerender = (): void => {
    if (last) render(last.sections, last.labels);
  };
  const popover = createWebPopover('settings', 'data-mf-settings-menu', (open) => {
    if (!open) view = 'root';
    rerender();
    onOpenChange(open);
  });

  function render(sections: readonly Section[], labels: MoreflowVideoLabels): void {
    last = { sections, labels };
    popover.setLabel(labels.settings);
    popover.element.hidden = sections.length === 0;
    if (!popover.isOpen()) {
      signature = '';
      return;
    }
    // Playback updates arrive many times a second; rebuild only when the menu content changed so focus stays put.
    const next = JSON.stringify([
      view,
      sections.map((s) => [s.view, s.label, s.value, s.options.map((o) => [o.key, o.label, o.selected])]),
    ]);
    if (next === signature) return;
    signature = next;
    const section = sections.find((s) => s.view === view);
    if (!section) {
      popover.menu.replaceChildren(
        ...sections.map((s) => {
          const item = menuItem(
            s.label,
            () => {
              view = s.view;
              rerender();
            },
            { 'aria-haspopup': 'menu', 'data-mf-settings-section': s.view }
          );
          item.append(createEl('span', { class: 'mf-menu-value' }, [s.value, createIcon('chevron-right', 18)]));
          return item;
        })
      );
      return;
    }
    const back = menuItem(section.label, () => {
      view = 'root';
      rerender();
    });
    back.classList.add('mf-menu-back');
    back.prepend(createIcon('chevron-left', 18));
    const group = createEl('div', { role: 'group', 'aria-label': section.label });
    for (const option of section.options) {
      const item = menuItem(
        option.label,
        () => {
          option.select();
          popover.setOpen(false);
        },
        { role: 'menuitemradio', 'aria-checked': option.selected ? 'true' : 'false', 'data-mf-option': option.key }
      );
      if (option.selected) item.append(createIcon('check', 18));
      group.append(item);
    }
    popover.menu.replaceChildren(back, group);
  }

  return { popover, render };
}

export function createWebChaptersMenu(
  onSeek: (seconds: number) => void,
  onOpenChange: (open: boolean) => void
): {
  popover: WebPopover;
  render: (chapters: readonly HostedVideoChapter[], visible: boolean, labels: MoreflowVideoLabels) => void;
} {
  const popover = createWebPopover('chapters', 'data-mf-chapters-menu', onOpenChange);
  let rendered: readonly HostedVideoChapter[] | null = null;
  return {
    popover,
    render: (chapters, visible, labels) => {
      popover.setLabel(labels.chapters);
      popover.element.hidden = !visible || chapters.length === 0;
      if (rendered === chapters) return;
      rendered = chapters;
      popover.menu.replaceChildren(
        ...chapters.map((chapter) => {
          const item = menuItem(chapter.title, () => {
            onSeek(chapter.startSeconds);
            popover.setOpen(false);
          });
          item.append(createEl('span', { class: 'mf-menu-time' }, [formatTimeLabel(chapter.startSeconds)]));
          return item;
        })
      );
    },
  };
}
