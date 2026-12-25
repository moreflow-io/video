// Framework-free DOM builders and inline SVG icons for the <moreflow-video> chrome (no React, no icon library).

const SVG_NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | undefined>;

/** Creates an element with string attributes (never HTML parsing, so untrusted text cannot inject markup). */
export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: readonly (Node | string)[] = []
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== undefined) node.setAttribute(name, value);
  }
  for (const child of children) node.append(child);
  return node;
}

export function createButton(className: string, label: string, attrs: Attrs = {}): HTMLButtonElement {
  return createEl('button', { type: 'button', class: className, 'aria-label': label, title: label, ...attrs });
}

export type IconName =
  | 'play'
  | 'pause'
  | 'replay'
  | 'volume-muted'
  | 'volume-low'
  | 'volume-high'
  | 'settings'
  | 'chapters'
  | 'fullscreen'
  | 'fullscreen-exit'
  | 'chevron-left'
  | 'chevron-right'
  | 'check'
  | 'pip';

type Shape = { d: string; stroke?: true };

const SPEAKER = 'M4 9.5v5a1 1 0 0 0 1 1h3l4.4 3.6a.6.6 0 0 0 1-.47V5.37a.6.6 0 0 0-1-.47L8 8.5H5a1 1 0 0 0-1 1z';

const ICONS: Record<IconName, readonly Shape[]> = {
  play: [{ d: 'M8 5.14v13.72a1 1 0 0 0 1.52.85l10.9-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z' }],
  pause: [
    {
      d: 'M7.2 5h1.6A1.2 1.2 0 0 1 10 6.2v11.6A1.2 1.2 0 0 1 8.8 19H7.2A1.2 1.2 0 0 1 6 17.8V6.2A1.2 1.2 0 0 1 7.2 5zm8 0h1.6A1.2 1.2 0 0 1 18 6.2v11.6a1.2 1.2 0 0 1-1.2 1.2h-1.6a1.2 1.2 0 0 1-1.2-1.2V6.2A1.2 1.2 0 0 1 15.2 5z',
    },
  ],
  replay: [{ d: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z' }],
  'volume-muted': [{ d: SPEAKER }, { d: 'M16.5 9.5l5 5m0-5l-5 5', stroke: true }],
  'volume-low': [{ d: SPEAKER }, { d: 'M15.5 9a4 4 0 0 1 0 6', stroke: true }],
  'volume-high': [
    { d: SPEAKER },
    { d: 'M15.5 9a4 4 0 0 1 0 6', stroke: true },
    { d: 'M18 6.5a7.5 7.5 0 0 1 0 11', stroke: true },
  ],
  settings: [
    {
      d: 'M19.43 12.98c.04-.32.07-.65.07-.98s-.03-.66-.07-.98l2.11-1.65a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.38-2.65A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.49.49 0 0 0 .12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65a.5.5 0 0 0-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.65zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z',
    },
  ],
  chapters: [{ d: 'M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zm-4 5h2v2H4zm4 0h12v2H8z' }],
  fullscreen: [{ d: 'M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z' }],
  'fullscreen-exit': [{ d: 'M8 4v4H4v2h6V4zm8 0h-2v6h6V8h-4zM4 14v2h4v4h2v-6zm10 0v6h2v-4h4v-2z' }],
  'chevron-left': [{ d: 'M14.7 6.7 9.4 12l5.3 5.3 1.4-1.4-3.9-3.9 3.9-3.9z' }],
  'chevron-right': [{ d: 'M9.3 6.7 14.6 12l-5.3 5.3-1.4-1.4 3.9-3.9-3.9-3.9z' }],
  check: [{ d: 'M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z' }],
  pip: [
    { d: 'M19 7h-8v6h8V7zm2-4H3a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z' },
  ],
};

export function createIcon(name: IconName, size = 22): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-mf-icon', name);
  for (const shape of ICONS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', shape.d);
    if (shape.stroke) {
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '1.8');
      path.setAttribute('stroke-linecap', 'round');
    }
    svg.appendChild(path);
  }
  return svg;
}

/** Swaps the icon inside a button only when it changed, so hover/focus state is preserved. */
export function setIcon(button: HTMLElement, name: IconName): void {
  const current = button.querySelector('svg');
  if (current?.getAttribute('data-mf-icon') === name) return;
  const next = createIcon(name);
  if (current) current.replaceWith(next);
  else button.prepend(next);
}

export function setLabel(button: HTMLElement, label: string): void {
  if (button.getAttribute('aria-label') === label) return;
  button.setAttribute('aria-label', label);
  button.setAttribute('title', label);
}
