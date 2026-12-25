declare const BaseHtmlElement: typeof HTMLElement;
export declare class MoreflowVideoElement extends BaseHtmlElement {
    static get observedAttributes(): string[];
    private session;
    private manifest;
    private observer;
    private cancelPreviewSchedule;
    private previewVideo;
    private activated;
    private fetchSeq;
    private manifestAbort;
    /**
     * Between connectedCallback and disconnectedCallback. Upgrading an element already in the page reports
     * every attribute before connectedCallback while `isConnected` is true; the first render covers them all.
     */
    private started;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void;
    private teardown;
    private labels;
    private config;
    private initManifest;
    private setupViewportObserver;
    private mountAnimatedPreview;
    private activatePlayer;
    private renderPosterShell;
}
export declare function defineMoreflowVideoElement(tagName?: string): void;
export {};
