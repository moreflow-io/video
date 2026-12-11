import type { MoreflowVideoLabels } from './i18n';
import { SPEED_OPTIONS } from './playback-speeds';
import type { PublicVideoManifestCaption, VideoQualityLevel } from './types';
export { SPEED_OPTIONS };
export type SettingsMenuProps = {
    labels: MoreflowVideoLabels;
    showSpeed: boolean;
    showQuality: boolean;
    showCaptions: boolean;
    playbackRate: number;
    qualityLevels: readonly VideoQualityLevel[];
    currentQualityLevel: number;
    captions: readonly PublicVideoManifestCaption[];
    activeCaptionLanguage: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onPlaybackRateChange: (rate: number) => void;
    onQualityChange: (levelIndex: number) => void;
    onCaptionChange: (language: string | null) => void;
};
/** One Settings popover with Speed, Quality, and Captions submenus instead of native selects. */
export declare function SettingsMenu(props: SettingsMenuProps): import("react").JSX.Element | null;
