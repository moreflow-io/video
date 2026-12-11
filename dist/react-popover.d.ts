import type { CSSProperties, ReactNode } from 'react';
export declare const controlButtonStyle: CSSProperties;
export declare const menuItemStyle: CSSProperties;
export type ControlPopoverProps = {
    label: string;
    icon: ReactNode;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    menuAttribute: string;
    children: ReactNode;
};
/** Icon button with an anchored menu panel; closes on outside pointer down and Escape. */
export declare function ControlPopover(props: ControlPopoverProps): import("react").JSX.Element;
