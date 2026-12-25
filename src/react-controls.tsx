import { useCallback, useState } from 'react';
import { formatTimeLabel } from './format-time';
import { MOREFLOW_VIDEO_LABELS, type MoreflowVideoLabels } from './i18n';
import { FullscreenIcon, PauseIcon, PipIcon, PlayIcon, ReplayIcon, VolumeIcon } from './icons';
import { ChaptersMenu } from './react-chapters-menu';
import { controlButtonStyle } from './react-popover';
import { MoreflowVideoScrubber } from './react-scrubber';
import { SettingsMenu } from './react-settings-menu';
import type {
  HostedVideoChapter,
  PublicVideoManifestCaption,
  ResolvedVideoPlayerConfig,
  StoryboardCue,
  VideoQualityLevel,
} from './types';
import type { ControlsPinReason } from './use-controls-visibility';

export { formatTimeLabel };

export type MoreflowVideoControlsProps = {
  config: ResolvedVideoPlayerConfig;
  labels?: MoreflowVideoLabels | undefined;
  playing: boolean;
  ended?: boolean | undefined;
  muted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  /** End (seconds) of the buffered range around the playhead. */
  bufferedEnd?: number | undefined;
  fullscreen?: boolean | undefined;
  playbackRate: number;
  qualityLevels: readonly VideoQualityLevel[];
  currentQualityLevel: number;
  captions: readonly PublicVideoManifestCaption[];
  activeCaptionLanguage: string | null;
  chapters: readonly HostedVideoChapter[];
  storyboardCues: readonly StoryboardCue[];
  maxSeekSeconds?: number | null | undefined;
  seekClampEnabled?: boolean | undefined;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onQualityChange: (levelIndex: number) => void;
  onCaptionChange: (language: string | null) => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
  /** False hides the controls (auto-hide); they stay mounted for a smooth fade. */
  visible?: boolean | undefined;
  /** Called on any pointer interaction so auto-hide restarts its timer. */
  onInteract?: (() => void) | undefined;
  /** Keeps the controls visible while hovered, focused, or while a menu is open. */
  onPinChange?: ((reason: ControlsPinReason, pinned: boolean) => void) | undefined;
};

type OpenMenu = 'settings' | 'chapters' | null;

export function MoreflowVideoControls(props: MoreflowVideoControlsProps) {
  const { config, onPinChange } = props;
  const labels = props.labels ?? MOREFLOW_VIDEO_LABELS.en;
  const toggles = config.controlToggles;
  const [openMenu, setOpenMenuState] = useState<OpenMenu>(null);
  const [volumeExpanded, setVolumeExpanded] = useState(false);
  const hidden = props.visible === false;

  const setOpenMenu = useCallback(
    (menu: OpenMenu) => {
      setOpenMenuState(menu);
      onPinChange?.('menu', menu !== null);
    },
    [onPinChange]
  );
  const menuHandler = (menu: Exclude<OpenMenu, null>) => (open: boolean) => setOpenMenu(open ? menu : null);

  const silent = props.muted || props.volume === 0;
  const volumeLevel = silent ? 'muted' : props.volume < 0.5 ? 'low' : 'high';
  const playLabel = props.playing ? labels.pause : props.ended ? labels.replay : labels.play;
  const fullscreenLabel = props.fullscreen ? labels.exitFullscreen : labels.fullscreen;

  return (
    <div
      data-mf-video-controls="true"
      data-mf-video-controls-visible={hidden ? 'false' : 'true'}
      aria-hidden={hidden ? true : undefined}
      onPointerDownCapture={props.onInteract}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') onPinChange?.('hover', true);
      }}
      onPointerLeave={() => onPinChange?.('hover', false)}
      onFocus={() => onPinChange?.('focus', true)}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        onPinChange?.('focus', false);
      }}
      style={{
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? 'none' : 'auto',
        transition: 'opacity 0.25s ease',
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        padding: '40px 12px 4px',
        background: 'linear-gradient(transparent, rgba(0, 0, 0, 0.35) 40%, rgba(0, 0, 0, 0.75))',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        fontFamily: 'inherit',
        zIndex: 3,
      }}
    >
      <MoreflowVideoScrubber
        accentColor={config.accentColor}
        labels={labels}
        currentTime={props.currentTime}
        duration={props.duration}
        bufferedEnd={props.bufferedEnd ?? 0}
        chapters={props.chapters}
        showChapters={config.showChapters}
        storyboardCues={props.storyboardCues}
        maxSeekSeconds={props.maxSeekSeconds}
        seekClampEnabled={props.seekClampEnabled}
        onSeek={props.onSeek}
      />

      <div
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', fontSize: '13px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', minWidth: 0 }}>
          {toggles.play && (
            <button
              type="button"
              onClick={props.onTogglePlay}
              aria-label={playLabel}
              title={playLabel}
              style={controlButtonStyle}
            >
              {props.playing ? <PauseIcon /> : props.ended ? <ReplayIcon /> : <PlayIcon />}
            </button>
          )}
          {toggles.volume && (
            <div
              data-mf-video-volume="true"
              style={{ display: 'flex', alignItems: 'center' }}
              onPointerEnter={() => setVolumeExpanded(true)}
              onPointerLeave={() => setVolumeExpanded(false)}
              onFocus={() => setVolumeExpanded(true)}
              onBlur={() => setVolumeExpanded(false)}
            >
              <button
                type="button"
                onClick={props.onToggleMute}
                aria-label={silent ? labels.unmute : labels.mute}
                title={silent ? labels.unmute : labels.mute}
                style={controlButtonStyle}
              >
                <VolumeIcon level={volumeLevel} />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={silent ? 0 : props.volume}
                aria-label={labels.volume}
                onChange={(e) => props.onVolumeChange(Number(e.target.value))}
                style={{
                  width: volumeExpanded ? '72px' : '0px',
                  opacity: volumeExpanded ? 1 : 0,
                  height: '44px',
                  margin: volumeExpanded ? '0 8px 0 2px' : 0,
                  transition: 'width 0.2s ease, opacity 0.2s ease, margin 0.2s ease',
                  accentColor: '#ffffff',
                  cursor: 'pointer',
                }}
              />
            </div>
          )}
          <span
            data-mf-video-time="true"
            style={{
              fontVariantNumeric: 'tabular-nums',
              padding: '0 6px',
              whiteSpace: 'nowrap',
              textShadow: '0 1px 2px rgba(0,0,0,0.6)',
            }}
          >
            {formatTimeLabel(props.currentTime)}{' '}
            <span style={{ opacity: 0.7 }}>/ {formatTimeLabel(props.duration)}</span>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          {toggles.chapters && config.showChapters && props.chapters.length > 0 && (
            <ChaptersMenu
              labels={labels}
              chapters={props.chapters}
              open={openMenu === 'chapters'}
              onOpenChange={menuHandler('chapters')}
              onSeek={props.onSeek}
            />
          )}
          <SettingsMenu
            labels={labels}
            showSpeed={toggles.speed}
            showQuality={toggles.quality}
            showCaptions={toggles.captions}
            playbackRate={props.playbackRate}
            qualityLevels={props.qualityLevels}
            currentQualityLevel={props.currentQualityLevel}
            captions={props.captions}
            activeCaptionLanguage={props.activeCaptionLanguage}
            open={openMenu === 'settings'}
            onOpenChange={menuHandler('settings')}
            onPlaybackRateChange={props.onPlaybackRateChange}
            onQualityChange={props.onQualityChange}
            onCaptionChange={props.onCaptionChange}
          />
          {toggles.pip && (
            <button
              type="button"
              onClick={props.onTogglePip}
              aria-label={labels.pictureInPicture}
              title={labels.pictureInPicture}
              style={controlButtonStyle}
            >
              <PipIcon />
            </button>
          )}
          {toggles.fullscreen && (
            <button
              type="button"
              onClick={props.onToggleFullscreen}
              aria-label={fullscreenLabel}
              title={fullscreenLabel}
              style={controlButtonStyle}
            >
              <FullscreenIcon active={Boolean(props.fullscreen)} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
