import { formatTimeLabel } from './format-time';
import type { MoreflowVideoLabels } from './i18n';
import { ChaptersIcon } from './icons';
import { ControlPopover, menuItemStyle } from './react-popover';
import type { HostedVideoChapter } from './types';

export type ChaptersMenuProps = {
  labels: MoreflowVideoLabels;
  chapters: readonly HostedVideoChapter[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSeek: (seconds: number) => void;
};

export function ChaptersMenu(props: ChaptersMenuProps) {
  return (
    <ControlPopover
      label={props.labels.chapters}
      icon={<ChaptersIcon />}
      open={props.open}
      onOpenChange={props.onOpenChange}
      menuAttribute="data-mf-chapters-menu"
    >
      {props.chapters.map((chapter) => (
        <button
          key={`${chapter.startSeconds}-${chapter.title}`}
          type="button"
          role="menuitem"
          onClick={() => {
            props.onSeek(chapter.startSeconds);
            props.onOpenChange(false);
          }}
          style={menuItemStyle}
        >
          <span>{chapter.title}</span>
          <span style={{ opacity: 0.65, fontVariantNumeric: 'tabular-nums' }}>
            {formatTimeLabel(chapter.startSeconds)}
          </span>
        </button>
      ))}
    </ControlPopover>
  );
}
