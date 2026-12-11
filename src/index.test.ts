import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bitmapToBucketsString,
  buildStoryboardVttCueStyle,
  buildVideoManifestUrl,
  buildVideoObjectJsonLd,
  createMoreflowVideoController,
  createVideoTelemetryController,
  DEFAULT_ACCENT_COLOR,
  findStoryboardCueAtTime,
  formatIso8601Duration,
  isSafeHttpUrl,
  loadVideoManifest,
  loadVideoTranscript,
  parseAspectRatioCss,
  parseStoryboardVtt,
  parseVttTimestamp,
  percentToBucketIndex,
  resolvePlayerConfig,
  sanitizeAccentColor,
  type PublicVideoManifest,
  type VideoTelemetryEvent
} from './index';

const sampleManifest: PublicVideoManifest = {
  version: 1,
  publicKey: 'pub_abc123',
  revision: 2,
  title: 'Product Walkthrough',
  durationSeconds: 125,
  aspectRatio: '16:9',
  hlsUrl: 'https://media.moreflow.io/v/pub_abc123/2/master.m3u8',
  posterUrl: 'https://media.moreflow.io/v/pub_abc123/2/poster.webp',
  previewUrl: 'https://media.moreflow.io/v/pub_abc123/2/preview.mp4',
  storyboardUrl: 'https://media.moreflow.io/v/pub_abc123/2/storyboard.webp',
  storyboardVttUrl: 'https://media.moreflow.io/v/pub_abc123/2/storyboard.vtt',
  playerConfig: {
    accentColor: '#2563eb',
    playButtonStyle: 'circle',
    posterMode: 'static',
    controls: true,
    controlToggles: { play: true, speed: false }
  },
  chapters: [{ title: 'Intro', startSeconds: 0 }],
  captions: [{ language: 'en', label: 'English', vttUrl: 'https://media.moreflow.io/v/pub_abc123/2/en.vtt' }],
  transcriptUrl: 'https://media.moreflow.io/v/pub_abc123/2/transcript.json',
  updatedAt: '2026-12-01T10:00:00.000Z'
};

describe('storyboard VTT parser', () => {
  it('parses VTT timestamps and #xywh cues', () => {
    expect(parseVttTimestamp('00:01:05.500')).toBe(65.5);
    expect(parseVttTimestamp('02:10.000')).toBe(130);

    const vtt = [
      'WEBVTT',
      '',
      '00:00:00.000 --> 00:00:05.000',
      'storyboard.webp#xywh=0,0,160,90',
      '',
      '00:00:05.000 --> 00:00:10.000',
      'https://media.moreflow.io/v/pub_abc123/2/storyboard.webp#xywh=160,0,160,90',
      ''
    ].join('\n');

    const cues = parseStoryboardVtt(vtt, 'https://media.moreflow.io/v/pub_abc123/2/storyboard.vtt');
    expect(cues).toEqual([
      {
        start: 0,
        end: 5,
        imageUrl: 'https://media.moreflow.io/v/pub_abc123/2/storyboard.webp',
        x: 0,
        y: 0,
        w: 160,
        h: 90
      },
      {
        start: 5,
        end: 10,
        imageUrl: 'https://media.moreflow.io/v/pub_abc123/2/storyboard.webp',
        x: 160,
        y: 0,
        w: 160,
        h: 90
      }
    ]);

    const cue = findStoryboardCueAtTime(cues, 7.2);
    expect(cue?.x).toBe(160);
    expect(buildStoryboardVttCueStyle(cue!)).toEqual({
      backgroundImage: 'url("https://media.moreflow.io/v/pub_abc123/2/storyboard.webp")',
      backgroundPosition: '-160px -0px',
      backgroundRepeat: 'no-repeat',
      width: '160px',
      height: '90px'
    });
  });
});

describe('manifest, config, and JSON-LD', () => {
  it('builds manifest URL and loads manifest & transcript', async () => {
    expect(buildVideoManifestUrl('pub_abc123')).toBe('https://media.moreflow.io/v/pub_abc123/manifest.json');
    expect(buildVideoManifestUrl('pub_abc123', 'https://media-staging.moreflow.io/')).toBe(
      'https://media-staging.moreflow.io/v/pub_abc123/manifest.json'
    );

    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('manifest.json')) {
        return new Response(JSON.stringify(sampleManifest), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          version: 1,
          language: 'en',
          fullText: 'Hello world',
          segments: [{ start: 0, end: 2, text: 'Hello world' }]
        }),
        { status: 200 }
      );
    });

    const loaded = await loadVideoManifest({ videoId: 'pub_abc123', fetch: fetchMock });
    expect(loaded.publicKey).toBe('pub_abc123');

    const transcript = await loadVideoTranscript(loaded.transcriptUrl!, { fetch: fetchMock });
    expect(transcript.fullText).toBe('Hello world');
    expect(transcript.segments).toHaveLength(1);
  });

  it('merges playerConfig overrides and parses aspect ratio', () => {
    const resolved = resolvePlayerConfig(sampleManifest.playerConfig, {
      accentColor: '#16a34a',
      controlToggles: { speed: true }
    });
    expect(resolved.accentColor).toBe('#16a34a');
    expect(resolved.controlToggles.play).toBe(true);
    expect(resolved.controlToggles.speed).toBe(true);
    expect(parseAspectRatioCss('9:16')).toBe('9 / 16');
    expect(parseAspectRatioCss(null)).toBe('16 / 9');

    expect(sanitizeAccentColor('#abc')).toBe('#abc');
    expect(sanitizeAccentColor('#16a34a')).toBe('#16a34a');
    expect(sanitizeAccentColor('#16a34a80')).toBe('#16a34a80');
    expect(sanitizeAccentColor('red; background: url(javascript:alert(1))')).toBe(DEFAULT_ACCENT_COLOR);
    expect(
      resolvePlayerConfig(sampleManifest.playerConfig, { accentColor: 'not-a-hex' }).accentColor
    ).toBe(DEFAULT_ACCENT_COLOR);

    expect(isSafeHttpUrl('https://moreflow.io/demo')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000/demo')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('/relative')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  it('formats ISO 8601 durations and builds VideoObject JSON-LD', () => {
    expect(formatIso8601Duration(125)).toBe('PT2M5S');
    expect(formatIso8601Duration(3661)).toBe('PT1H1M1S');
    expect(formatIso8601Duration(0)).toBe('PT0S');

    const jsonLd = buildVideoObjectJsonLd(sampleManifest, {
      transcript: { version: 1, language: 'en', fullText: 'Full transcript text', segments: [] }
    });
    expect(jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: 'Product Walkthrough',
      thumbnailUrl: ['https://media.moreflow.io/v/pub_abc123/2/poster.webp'],
      contentUrl: 'https://media.moreflow.io/v/pub_abc123/2/master.m3u8',
      uploadDate: '2026-12-01T10:00:00.000Z',
      duration: 'PT2M5S',
      transcript: 'Full transcript text'
    });
  });
});

describe('telemetry engine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits all 5 events with deduplicated 5%-bucket bitmap and once-only milestones', () => {
    let nowMs = 1_000_000;
    const events: VideoTelemetryEvent[] = [];
    const track = vi.fn();

    const telemetry = createVideoTelemetryController({
      videoId: 'pub_abc123',
      track,
      onEvent: (ev) => events.push(ev),
      attachLifecycleListeners: false,
      now: () => nowMs,
      createViewId: () => 'view_1'
    });

    telemetry.recordImpression(false);
    telemetry.recordImpression(false);
    telemetry.recordImpression(true);
    telemetry.recordImpression(true);

    const impressions = events.filter((e) => e.name === 'video_impression');
    expect(impressions).toEqual([
      { name: 'video_impression', properties: { video_id: 'pub_abc123', embed_loaded: true, in_viewport: false } },
      { name: 'video_impression', properties: { video_id: 'pub_abc123', embed_loaded: false, in_viewport: true } }
    ]);

    telemetry.recordPlay(false);
    telemetry.recordPlay(false);
    expect(events.filter((e) => e.name === 'video_play')).toHaveLength(1);

    // Advance in 3s ticks up to 15s (25% of 60s)
    for (let t = 3; t <= 15; t += 3) {
      nowMs += 3000;
      telemetry.recordProgress(t, 60, true);
    }

    const milestones25 = events.filter((e) => e.name === 'video_milestone');
    expect(milestones25).toEqual([
      { name: 'video_milestone', properties: { video_id: 'pub_abc123', view_id: 'view_1', milestone: 25 } }
    ]);

    const engagements = events.filter((e) => e.name === 'video_engagement');
    expect(engagements).toHaveLength(1);
    expect(engagements[0]?.properties).toEqual({
      video_id: 'pub_abc123',
      view_id: 'view_1',
      watch_seconds_delta: 15,
      duration_seconds: 60,
      max_percent: 25,
      buckets: '1,2,3,4,5'
    });

    // Seek backwards and replay same buckets -> milestone 25 not duplicated, buckets bitmap deduplicated
    telemetry.recordSeek(15, 5, 60);
    nowMs += 3000;
    telemetry.recordProgress(15, 60, true);
    telemetry.recordPause(15, 60);
    expect(events.filter((e) => e.name === 'video_milestone' && e.properties.milestone === 25)).toHaveLength(1);

    // Reach end
    telemetry.recordEnded(60);
    expect(events.filter((e) => e.name === 'video_milestone').map((e) => e.properties.milestone)).toEqual([
      25,
      50,
      75,
      100
    ]);

    telemetry.recordCtaClick('book_demo');
    expect(events.at(-1)).toEqual({
      name: 'video_cta_click',
      properties: { video_id: 'pub_abc123', view_id: 'view_1', cta_id: 'book_demo' }
    });
    expect(track).toHaveBeenCalled();
  });

  it('computes bucket indices and bitmaps cleanly', () => {
    expect(percentToBucketIndex(0)).toBe(0);
    expect(percentToBucketIndex(25)).toBe(5);
    expect(percentToBucketIndex(100)).toBe(19);
    expect(bitmapToBucketsString((1 << 0) | (1 << 5) | (1 << 19))).toBe('0,5,19');
  });

  it('aborts attach cleanly when destroy() is called before hls.js resolves', async () => {
    const hlsCtorSpy = vi.fn();
    vi.doMock('hls.js', () => ({
      default: Object.assign(hlsCtorSpy, {
        isSupported: () => true,
        Events: { MANIFEST_PARSED: 'mp', LEVEL_SWITCHED: 'ls', ERROR: 'err' }
      })
    }));

    const controller = createMoreflowVideoController({ manifest: sampleManifest });
    const fakeVideo = {
      src: '',
      readyState: 0,
      currentTime: 0,
      duration: 125,
      muted: false,
      volume: 1,
      paused: true,
      canPlayType: () => '',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    } as unknown as HTMLVideoElement;

    const attachPromise = controller.attach(fakeVideo);
    controller.destroy();
    await attachPromise;

    expect(controller.getState().attached).toBe(false);
    expect(hlsCtorSpy).not.toHaveBeenCalled();
    expect(fakeVideo.src).toBe('');
    vi.doUnmock('hls.js');
  });
});
