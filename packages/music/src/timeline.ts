import type { LyricLine } from './track';

/** The line being sung at `time`: the last one that has started, or -1 before the first. */
export function activeLine(lines: readonly Pick<LyricLine, 'time'>[], time: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const entry = lines[middle];
    if (entry && entry.time <= time) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

/**
 * The language a set of lines is sung in, judged by its script: kana means
 * Japanese, Hangul Korean, Han alone Chinese, Latin letters English. It sets
 * `lang` on the lines so each script gets its own typeface.
 */
export function lyricLanguage(lines: readonly Pick<LyricLine, 'text'>[]): string {
  const text = lines.map((line) => line.text).join('');
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return 'ja';
  if (/\p{Script=Hangul}/u.test(text)) return 'ko';
  if (/\p{Script=Han}/u.test(text)) return 'zh';
  if (/\p{Script=Latin}/u.test(text)) return 'en';
  return 'und';
}
