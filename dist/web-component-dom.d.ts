type Attrs = Record<string, string | undefined>;
/** Creates an element with string attributes (never HTML parsing, so untrusted text cannot inject markup). */
export declare function createEl<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs, children?: readonly (Node | string)[]): HTMLElementTagNameMap[K];
export declare function createButton(className: string, label: string, attrs?: Attrs): HTMLButtonElement;
export type IconName = 'play' | 'pause' | 'replay' | 'volume-muted' | 'volume-low' | 'volume-high' | 'settings' | 'chapters' | 'fullscreen' | 'fullscreen-exit' | 'chevron-left' | 'chevron-right' | 'check' | 'pip';
export declare function createIcon(name: IconName, size?: number): SVGSVGElement;
/** Swaps the icon inside a button only when it changed, so hover/focus state is preserved. */
export declare function setIcon(button: HTMLElement, name: IconName): void;
export declare function setLabel(button: HTMLElement, label: string): void;
export {};
