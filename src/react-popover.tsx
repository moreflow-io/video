import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef } from 'react';

export const controlButtonStyle: CSSProperties = {
  background: 'transparent',
  color: '#ffffff',
  border: 'none',
  borderRadius: '9999px',
  padding: 0,
  minWidth: '44px',
  minHeight: '44px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  filter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))',
};

export const menuItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  width: '100%',
  minHeight: '44px',
  padding: '6px 12px',
  background: 'transparent',
  color: '#ffffff',
  border: 'none',
  borderRadius: '6px',
  textAlign: 'left',
  cursor: 'pointer',
  fontSize: '13px',
};

export type ControlPopoverProps = {
  label: string;
  icon: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  menuAttribute: string;
  children: ReactNode;
};

/** Icon button with an anchored menu panel; closes on outside pointer down and Escape. */
export function ControlPopover(props: ControlPopoverProps) {
  const { open, onOpenChange } = props;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && rootRef.current?.contains(target)) return;
      onOpenChange(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, onOpenChange]);

  return (
    <div
      ref={rootRef}
      style={{ position: 'relative' }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        event.stopPropagation();
        onOpenChange(false);
        buttonRef.current?.focus();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={props.label}
        title={props.label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        style={controlButtonStyle}
      >
        {props.icon}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={props.label}
          {...{ [props.menuAttribute]: 'true' }}
          style={{
            position: 'absolute',
            bottom: '52px',
            right: 0,
            minWidth: '220px',
            maxHeight: '260px',
            overflowY: 'auto',
            background: 'rgba(24, 24, 27, 0.94)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '10px',
            padding: '6px',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(8px)',
            zIndex: 10,
          }}
        >
          {props.children}
        </div>
      )}
    </div>
  );
}
