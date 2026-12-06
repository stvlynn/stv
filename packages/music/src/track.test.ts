import { describe, expect, it } from 'vitest';
import { parseLrc, withTranslations, withTranslationsByText } from './lrc';
import { activeLine, lyricLanguage } from './timeline';
import { clock, hasTranslation, showsTranslation, type Lyrics } from './track';
import { youtubeVideoId } from './video-id';

describe('youtubeVideoId', () => {
  it('reads YouTube Music, YouTube and short links', () => {
    expect(youtubeVideoId('https://music.youtube.com/watch?v=lYBUbBu4W08&si=abc')).toBe('lYBUbBu4W08');
    expect(youtubeVideoId('https://www.youtube.com/watch?v=lYBUbBu4W08')).toBe('lYBUbBu4W08');
    expect(youtubeVideoId('https://youtu.be/lYBUbBu4W08')).toBe('lYBUbBu4W08');
  });

  it('refuses other links', () => {
    expect(youtubeVideoId('https://music.youtube.com/playlist?list=PL123')).toBeNull();
    expect(youtubeVideoId('https://example.com/watch?v=lYBUbBu4W08')).toBeNull();
    expect(youtubeVideoId('https://music.youtube.com/watch?v=short')).toBeNull();
    expect(youtubeVideoId('not a link')).toBeNull();
  });
});

describe('parseLrc', () => {
  it('reads stamps, repeats and the offset tag', () => {
    const lines = parseLrc('[ar:Someone]\n[offset:500]\n[00:10.50]first\n[00:20.00][01:00.00]chorus\nuntimed');
    expect(lines).toEqual([
      { time: 10, text: 'first' },
      { time: 19.5, text: 'chorus' },
      { time: 59.5, text: 'chorus' },
    ]);
  });

  it('drops leading credits and trailing gaps, and keeps one gap between lyrics', () => {
    const lines = parseLrc('[00:00.000] 作词 : 黒うさP\n[00:01.000] 作曲 : 黒うさP\n[00:05.00]a\n[00:08.00]\n[00:09.00]\n[00:12.00]b\n[00:20.00]');
    expect(lines.map((line) => line.text)).toEqual(['a', '', 'b']);
  });

  it('reads the colon variant of hundredths', () => {
    expect(parseLrc('[01:02:50]x')).toEqual([{ time: 62.5, text: 'x' }]);
  });
});

describe('withTranslations', () => {
  it('matches translations by stamp and skips ones that repeat the line', () => {
    const lines = parseLrc('[00:01.00]桜\n[00:02.00]Hello\n[00:03.00]夜');
    const translated = withTranslations(lines, parseLrc('[00:01.00]樱\n[00:02.00]Hello\n[00:03.01]夜晚'));
    expect(translated).toEqual([
      { time: 1, text: '桜', translation: '樱' },
      { time: 2, text: 'Hello' },
      { time: 3, text: '夜', translation: '夜晚' },
    ]);
  });
});

describe('withTranslationsByText', () => {
  it('matches translations by the line’s words, whatever their times', () => {
    const lines = parseLrc('[00:05.00]雨の匂いに、\n[00:09.00]夏が近づく\n[00:20.00]雨の匂いに');
    const album = withTranslations(parseLrc('[00:01.00]雨の匂いに\n[00:04.00]夏が近づく'), parseLrc('[00:01.00]雨的气味\n[00:04.00]夏天临近'));
    expect(withTranslationsByText(lines, album).map((line) => line.translation)).toEqual(['雨的气味', '夏天临近', '雨的气味']);
  });
});

describe('activeLine', () => {
  const lines = [{ time: 1 }, { time: 4 }, { time: 9 }];
  it('finds the last line that has started', () => {
    expect(activeLine(lines, 0.5)).toBe(-1);
    expect(activeLine(lines, 1)).toBe(0);
    expect(activeLine(lines, 8.99)).toBe(1);
    expect(activeLine(lines, 120)).toBe(2);
  });
});

describe('lyricLanguage', () => {
  it('judges by script', () => {
    expect(lyricLanguage([{ text: '千本桜 夜ニ紛レ' }])).toBe('ja');
    expect(lyricLanguage([{ text: '月亮代表我的心' }])).toBe('zh');
    expect(lyricLanguage([{ text: '사랑해' }])).toBe('ko');
    expect(lyricLanguage([{ text: 'Never gonna give you up' }])).toBe('en');
  });
});

describe('showsTranslation', () => {
  it('follows the page locale', () => {
    expect(showsTranslation('ja', 'zh', 'zh')).toBe(true);
    expect(showsTranslation('ja', 'zh', 'zh-CN')).toBe(true);
    expect(showsTranslation('ja', 'zh', 'en')).toBe(false);
    expect(showsTranslation('ja', 'zh', 'ja')).toBe(false);
    expect(showsTranslation('ja', 'zh', '')).toBe(false);
  });
  it('shows none for lyrics sung in the page language', () => {
    expect(showsTranslation('zh', 'zh', 'zh')).toBe(false);
    expect(showsTranslation('zh', 'zh', 'zh-CN')).toBe(false);
  });
});

describe('hasTranslation', () => {
  const lyrics: Lyrics = { source: 'test', lang: 'ja', translationLang: 'zh', lines: [{ time: 0, text: '桜', translation: '樱' }] };
  it('needs translated lines in another language', () => {
    expect(hasTranslation(lyrics)).toBe(true);
    expect(hasTranslation({ ...lyrics, lang: 'zh' })).toBe(false);
    expect(hasTranslation({ ...lyrics, lines: [{ time: 0, text: '桜' }] })).toBe(false);
  });
});

describe('clock', () => {
  it('counts minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(214.9)).toBe('3:34');
  });
});
