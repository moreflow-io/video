export type HostedVideoPlayButtonStyle = 'circle' | 'rounded' | 'minimal';
export type HostedVideoPosterMode = 'static' | 'animated' | 'hero';
export type HostedVideoControlToggles = {
    play?: boolean | undefined;
    volume?: boolean | undefined;
    speed?: boolean | undefined;
    quality?: boolean | undefined;
    captions?: boolean | undefined;
    chapters?: boolean | undefined;
    pip?: boolean | undefined;
    fullscreen?: boolean | undefined;
};
export type HostedVideoEndCta = {
    label: string;
    url: string;
    atSeconds?: number | null | undefined;
    openInNewTab?: boolean | undefined;
    ctaId?: string | undefined;
};
export type HostedVideoPlayerConfig = {
    accentColor?: string | undefined;
    playButtonStyle?: HostedVideoPlayButtonStyle | undefined;
    posterMode?: HostedVideoPosterMode | undefined;
    heroUnmuteMode?: boolean | undefined;
    autoplay?: boolean | undefined;
    loop?: boolean | undefined;
    muted?: boolean | undefined;
    controls?: boolean | undefined;
    controlToggles?: HostedVideoControlToggles | undefined;
    showTitle?: boolean | undefined;
    showChapters?: boolean | undefined;
    showTranscript?: boolean | undefined;
    endCta?: HostedVideoEndCta | null | undefined;
};
export type ResolvedVideoControlToggles = {
    play: boolean;
    volume: boolean;
    speed: boolean;
    quality: boolean;
    captions: boolean;
    chapters: boolean;
    pip: boolean;
    fullscreen: boolean;
};
export type ResolvedVideoPlayerConfig = {
    accentColor: string;
    playButtonStyle: HostedVideoPlayButtonStyle;
    posterMode: HostedVideoPosterMode;
    heroUnmuteMode: boolean;
    autoplay: boolean;
    loop: boolean;
    muted: boolean;
    controls: boolean;
    controlToggles: ResolvedVideoControlToggles;
    showTitle: boolean;
    showChapters: boolean;
    showTranscript: boolean;
    endCta: HostedVideoEndCta | null;
};
export type HostedVideoChapter = {
    title: string;
    startSeconds: number;
};
export type PublicVideoManifestCaption = {
    language: string;
    label: string;
    vttUrl: string;
    /** Shown automatically while a hero/autoplay preview plays muted. */
    isDefault?: boolean | undefined;
};
export type PublicVideoManifest = {
    version: 1;
    publicKey: string;
    revision: number;
    title: string | null;
    durationSeconds: number | null;
    aspectRatio: string | null;
    hlsUrl: string;
    posterUrl: string;
    previewUrl: string;
    storyboardUrl: string;
    storyboardVttUrl: string;
    playerConfig: HostedVideoPlayerConfig | null;
    chapters: HostedVideoChapter[];
    captions: PublicVideoManifestCaption[];
    transcriptUrl: string | null;
    updatedAt: string;
};
export type VideoTranscriptSegment = {
    start: number;
    end: number;
    text: string;
};
export type VideoTranscriptDocument = {
    version: 1;
    language: string;
    fullText: string;
    segments: VideoTranscriptSegment[];
};
export type StoryboardCue = {
    start: number;
    end: number;
    imageUrl: string;
    x: number;
    y: number;
    w: number;
    h: number;
};
export type VideoQualityLevel = {
    index: number;
    height: number;
    width: number;
    bitrate: number;
    label: string;
};
export type VideoMilestone = 25 | 50 | 75 | 100;
export type VideoImpressionEvent = {
    name: 'video_impression';
    properties: {
        video_id: string;
        embed_loaded: boolean;
        in_viewport: boolean;
    };
};
export type VideoPlayEvent = {
    name: 'video_play';
    properties: {
        video_id: string;
        view_id: string;
        muted_autoplay: boolean;
    };
};
export type VideoMilestoneEvent = {
    name: 'video_milestone';
    properties: {
        video_id: string;
        view_id: string;
        milestone: VideoMilestone;
    };
};
export type VideoEngagementEvent = {
    name: 'video_engagement';
    properties: {
        video_id: string;
        view_id: string;
        watch_seconds_delta: number;
        duration_seconds: number;
        max_percent: number;
        buckets: string;
    };
};
export type VideoCtaClickEvent = {
    name: 'video_cta_click';
    properties: {
        video_id: string;
        view_id: string;
        cta_id: string;
    };
};
export type VideoTelemetryEvent = VideoImpressionEvent | VideoPlayEvent | VideoMilestoneEvent | VideoEngagementEvent | VideoCtaClickEvent;
export type MoreflowVideoCallbacks = {
    onPlay?: (() => void) | undefined;
    onPause?: (() => void) | undefined;
    onTimeUpdate?: ((currentTime: number, duration: number) => void) | undefined;
    onMilestone?: ((milestone: VideoMilestone) => void) | undefined;
    onEnded?: (() => void) | undefined;
    onError?: (() => void) | undefined;
    onCtaClick?: ((ctaId: string) => void) | undefined;
    onEvent?: ((event: VideoTelemetryEvent) => void) | undefined;
};
export type VideoObjectJsonLd = {
    '@context': 'https://schema.org';
    '@type': 'VideoObject';
    name: string;
    thumbnailUrl: string[];
    contentUrl: string;
    uploadDate: string;
    duration?: string | undefined;
    description?: string | undefined;
    embedUrl?: string | undefined;
    transcript?: string | undefined;
};
export type MoreflowVideoPosterFetchPriority = 'high' | 'low' | 'auto';
export type MoreflowPreloadLink = {
    rel: 'preload';
    as: 'image';
    href: string;
    type: 'image/webp';
    fetchPriority?: MoreflowVideoPosterFetchPriority | undefined;
};
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
