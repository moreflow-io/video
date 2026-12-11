import type { MoreflowVideoControllerState } from './controller';
import type { MoreflowVideoLabels } from './i18n';
import type { HostedVideoChapter, PublicVideoManifestCaption } from './types';
import { type IconName } from './web-component-dom';
export type WebPopover = {
    element: HTMLDivElement;
    menu: HTMLDivElement;
    isOpen: () => boolean;
    setOpen: (open: boolean) => void;
    setLabel: (label: string) => void;
};
/** Icon button with an anchored menu panel. `onOpenChange` fires for every open/close transition. */
export declare function createWebPopover(icon: IconName, menuAttribute: string, onOpenChange: (open: boolean) => void): WebPopover;
export type SettingsActions = {
    setPlaybackRate: (rate: number) => void;
    setQualityLevel: (index: number) => void;
    setCaptionLanguage: (language: string | null) => void;
};
export type SettingsToggles = {
    speed: boolean;
    quality: boolean;
    captions: boolean;
};
type SettingsView = 'root' | 'speed' | 'quality' | 'captions';
type Option = {
    key: string;
    label: string;
    selected: boolean;
    select: () => void;
};
type Section = {
    view: Exclude<SettingsView, 'root'>;
    label: string;
    value: string;
    options: Option[];
};
export declare function buildSettingsSections(state: MoreflowVideoControllerState, captions: readonly PublicVideoManifestCaption[], toggles: SettingsToggles, labels: MoreflowVideoLabels, actions: SettingsActions): Section[];
export type WebSettingsMenu = {
    popover: WebPopover;
    /** Re-renders the menu; hides the button entirely when no section applies. */
    render: (sections: readonly Section[], labels: MoreflowVideoLabels) => void;
};
export declare function createWebSettingsMenu(onOpenChange: (open: boolean) => void): WebSettingsMenu;
export declare function createWebChaptersMenu(onSeek: (seconds: number) => void, onOpenChange: (open: boolean) => void): {
    popover: WebPopover;
    render: (chapters: readonly HostedVideoChapter[], visible: boolean, labels: MoreflowVideoLabels) => void;
};
export {};
