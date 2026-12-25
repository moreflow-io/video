import type { StoryboardCue } from './types';

export function parseVttTimestamp(raw: string): number {
  const trimmed = raw.trim().split(/\s+/u)[0] ?? '';
  const parts = trimmed.split(':');
  if (parts.length < 2 || parts.length > 3) {
    return Number.NaN;
  }
  const secondsPart = Number(parts.at(-1));
  const minutesPart = Number(parts.at(-2));
  const hoursPart = parts.length === 3 ? Number(parts[0]) : 0;
  if (!Number.isFinite(secondsPart) || !Number.isFinite(minutesPart) || !Number.isFinite(hoursPart)) {
    return Number.NaN;
  }
  return hoursPart * 3600 + minutesPart * 60 + secondsPart;
}

function resolveCueImageUrl(rawUrl: string, baseUrl?: string): string {
  const trimmed = rawUrl.trim();
  if (!baseUrl) return trimmed;
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return trimmed;
  }
}

export function parseStoryboardVtt(vttText: string, baseUrl?: string): StoryboardCue[] {
  const blocks = vttText
    .replace(/^\uFEFF/u, '')
    .split(/\r?\n\s*\r?\n/u)
    .map((block) => block.trim())
    .filter(Boolean);

  const cues: StoryboardCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    const timingIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingIndex === -1) continue;

    const timingLine = lines[timingIndex] ?? '';
    const [startRaw, endRaw] = timingLine.split('-->');
    if (!startRaw || !endRaw) continue;
    const start = parseVttTimestamp(startRaw);
    const end = parseVttTimestamp(endRaw);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;

    const payloadLine = lines.slice(timingIndex + 1).find((line) => line.includes('#xywh='));
    if (!payloadLine) continue;

    const hashIndex = payloadLine.indexOf('#xywh=');
    const rawImageUrl = payloadLine.slice(0, hashIndex);
    const xywhMatch = /^#xywh=(\d+),(\d+),(\d+),(\d+)/u.exec(payloadLine.slice(hashIndex));
    if (!xywhMatch) continue;

    const x = Number(xywhMatch[1]);
    const y = Number(xywhMatch[2]);
    const w = Number(xywhMatch[3]);
    const h = Number(xywhMatch[4]);
    if (w <= 0 || h <= 0) continue;

    cues.push({
      start,
      end,
      imageUrl: resolveCueImageUrl(rawImageUrl, baseUrl),
      x,
      y,
      w,
      h,
    });
  }

  return cues;
}

export function findStoryboardCueAtTime(cues: readonly StoryboardCue[], seconds: number): StoryboardCue | null {
  if (cues.length === 0 || !Number.isFinite(seconds) || seconds < 0) return null;
  let low = 0;
  let high = cues.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const cue = cues[mid];
    if (!cue) break;
    if (seconds < cue.start) {
      high = mid - 1;
    } else if (seconds > cue.end) {
      low = mid + 1;
    } else {
      return cue;
    }
  }
  return null;
}
