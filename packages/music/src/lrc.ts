import type { LyricLine } from './track';

const STAMP = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
const OFFSET = /^\[offset:\s*([+-]?\d+)\]/im;
/** A credit line services prepend to the lyrics: `作词 : …`, `Composer: …`. */
const CREDIT = /^[^:：]{1,16}\s[:：]\s|^(?:作词|作曲|编曲|词|曲|lyricist|composer|arranger|producer)\s*[:：]/i;

/**
 * Timed lines from LRC text, in order. A line with several stamps appears at
 * each of them; `[offset:ms]` shifts every stamp (positive is earlier, as the
 * format defines). Metadata tags and untimed lines are dropped, and so are
 * the credits some services add before the first lyric.
 */
export function parseLrc(source: string): LyricLine[] {
  const offset = Number(source.match(OFFSET)?.[1] ?? 0) / 1000;
  const lines: LyricLine[] = [];
  for (const raw of source.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(STAMP)];
    const firstStamp = stamps[0];
    if (!firstStamp || firstStamp.index !== 0) continue;
    const last = stamps.at(-1)!;
    const text = raw.slice(last.index + last[0].length).trim();
    for (const [, minutes, seconds] of stamps) {
      if (minutes === undefined || seconds === undefined) continue;
      const time = Number(minutes) * 60 + Number(seconds.replace(':', '.')) - offset;
      lines.push({ time: Math.max(0, round(time)), text });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  const first = lines.findIndex((line) => line.text && !CREDIT.test(line.text));
  return trimGaps(first < 0 ? [] : lines.slice(first));
}

/**
 * Lines with their translations, matched by time stamp. A translation line
 * that repeats the original, or a stamp the original lacks, adds nothing.
 */
export function withTranslations(lines: LyricLine[], translations: LyricLine[]): LyricLine[] {
  const byTime = new Map(translations.filter((line) => line.text).map((line) => [key(line.time), line.text]));
  return lines.map((line) => {
    const translation = line.text ? byTime.get(key(line.time)) : undefined;
    return translation && translation !== line.text ? { ...line, translation } : line;
  });
}

/**
 * Lines with translations taken from another timing of the same lyrics (the
 * album take's, say, for a music video's), matched by the line's words
 * rather than its time. A line sung several times gets the same translation
 * each time.
 */
export function withTranslationsByText(lines: LyricLine[], translated: LyricLine[]): LyricLine[] {
  const byText = new Map(translated.filter((line) => line.translation).map((line) => [wordsOf(line.text), line.translation!]));
  return lines.map((line) => {
    const translation = line.text ? byText.get(wordsOf(line.text)) : undefined;
    return translation && translation !== line.text ? { ...line, translation } : line;
  });
}

/** A line's words without case, width, spacing or punctuation. */
const wordsOf = (text: string) => text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');

/** One gap at most between lyrics, none at the end. */
function trimGaps(lines: LyricLine[]): LyricLine[] {
  const out = lines.filter((line, index) => line.text || (index > 0 && lines[index - 1]?.text));
  while (out.length && !out.at(-1)!.text) out.pop();
  return out;
}

const round = (seconds: number) => Math.round(seconds * 1000) / 1000;
const key = (seconds: number) => Math.round(seconds * 10);
