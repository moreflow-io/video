declare const BaseHtmlElement: typeof HTMLElement;
export declare class MoreflowVideoElement extends BaseHtmlElement {
    static get observedAttributes(): string[];
    private controller;
    private manifest;
    private observer;
    private activated;
    private fetchSeq;
    private activateSeq;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void;
    private initManifest;
    private setupViewportObserver;
    private mountAnimatedPreview;
    private activatePlayer;
    private renderPosterShell;
}
export declare function defineMoreflowVideoElement(tagName?: string): void;
export {};
