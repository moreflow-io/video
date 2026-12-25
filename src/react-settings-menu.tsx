import { useEffect, useState } from 'react';
import type { MoreflowVideoLabels } from './i18n';
import { CheckIcon, ChevronIcon, SettingsIcon } from './icons';
import { SPEED_OPTIONS } from './playback-speeds';
import { ControlPopover, menuItemStyle } from './react-popover';
import type { PublicVideoManifestCaption, VideoQualityLevel } from './types';

export { SPEED_OPTIONS };

type SettingsView = 'root' | 'speed' | 'quality' | 'captions';

type Option = { key: string; label: string; selected: boolean; select: () => void };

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

function speedLabel(rate: number, labels: MoreflowVideoLabels): string {
  return rate === 1 ? labels.normalSpeed : `${rate}×`;
}

/** One Settings popover with Speed, Quality, and Captions submenus instead of native selects. */
export function SettingsMenu(props: SettingsMenuProps) {
  const { labels } = props;
  const [view, setView] = useState<SettingsView>('root');

  useEffect(() => {
    if (!props.open) setView('root');
  }, [props.open]);

  const close = () => props.onOpenChange(false);
  const sections: { view: Exclude<SettingsView, 'root'>; label: string; value: string; options: Option[] }[] = [];

  if (props.showSpeed) {
    sections.push({
      view: 'speed',
      label: labels.speed,
      value: speedLabel(props.playbackRate, labels),
      options: SPEED_OPTIONS.map((rate) => ({
        key: String(rate),
        label: speedLabel(rate, labels),
        selected: props.playbackRate === rate,
        select: () => props.onPlaybackRateChange(rate),
      })),
    });
  }
  if (props.showQuality && props.qualityLevels.length > 0) {
    const current = props.qualityLevels.find((lvl) => lvl.index === props.currentQualityLevel);
    sections.push({
      view: 'quality',
      label: labels.quality,
      value: current?.label ?? labels.auto,
      options: [
        {
          key: '-1',
          label: labels.auto,
          selected: props.currentQualityLevel === -1,
          select: () => props.onQualityChange(-1),
        },
        ...props.qualityLevels.map((lvl) => ({
          key: String(lvl.index),
          label: lvl.label,
          selected: props.currentQualityLevel === lvl.index,
          select: () => props.onQualityChange(lvl.index),
        })),
      ],
    });
  }
  if (props.showCaptions && props.captions.length > 0) {
    const active = props.captions.find((caption) => caption.language === props.activeCaptionLanguage);
    sections.push({
      view: 'captions',
      label: labels.captions,
      value: active?.label ?? labels.off,
      options: [
        {
          key: '',
          label: labels.off,
          selected: props.activeCaptionLanguage === null,
          select: () => props.onCaptionChange(null),
        },
        ...props.captions.map((caption) => ({
          key: caption.language,
          label: caption.label,
          selected: props.activeCaptionLanguage === caption.language,
          select: () => props.onCaptionChange(caption.language),
        })),
      ],
    });
  }

  if (sections.length === 0) return null;
  const section = sections.find((s) => s.view === view);

  return (
    <ControlPopover
      label={labels.settings}
      icon={<SettingsIcon />}
      open={props.open}
      onOpenChange={props.onOpenChange}
      menuAttribute="data-mf-settings-menu"
    >
      {section ? (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => setView('root')}
            style={{ ...menuItemStyle, justifyContent: 'flex-start', fontWeight: 600 }}
          >
            <ChevronIcon direction="left" />
            <span>{section.label}</span>
          </button>
          <div role="group" aria-label={section.label}>
            {section.options.map((option) => (
              <button
                key={option.key}
                type="button"
                role="menuitemradio"
                aria-checked={option.selected}
                onClick={() => {
                  option.select();
                  close();
                }}
                style={menuItemStyle}
              >
                <span>{option.label}</span>
                {option.selected && <CheckIcon />}
              </button>
            ))}
          </div>
        </>
      ) : (
        sections.map((s) => (
          <button
            key={s.view}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            onClick={() => setView(s.view)}
            style={menuItemStyle}
          >
            <span>{s.label}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', opacity: 0.7 }}>
              {s.value}
              <ChevronIcon direction="right" />
            </span>
          </button>
        ))
      )}
    </ControlPopover>
  );
}
