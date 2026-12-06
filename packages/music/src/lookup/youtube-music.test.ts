import { describe, expect, it } from 'vitest';
import { extractNextDetails, parseLength } from './youtube-music';

describe('parseLength', () => {
  it('parses m:ss and h:mm:ss durations', () => {
    expect(parseLength('3:53')).toBe(233);
    expect(parseLength('1:02:05')).toBe(3725);
    expect(parseLength('0:09')).toBe(9);
  });

  it('returns 0 for malformed durations', () => {
    expect(parseLength('')).toBe(0);
    expect(parseLength('live')).toBe(0);
  });
});

describe('extractNextDetails', () => {
  const wrap = (item: Record<string, unknown>) => ({
    contents: {
      singleColumnMusicWatchNextResultsRenderer: {
        tabbedRenderer: {
          watchNextTabbedResultsRenderer: {
            tabs: [
              {
                tabRenderer: {
                  content: {
                    musicQueueRenderer: {
                      content: {
                        playlistPanelRenderer: { contents: [item] },
                      },
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
  });

  it('reads playlistPanelVideoRenderer fields', () => {
    const response = wrap({
      playlistPanelVideoRenderer: {
        videoId: '3qTWFjeItaw',
        title: { runs: [{ text: '神様のダンス - Dance of You' }] },
        shortBylineText: { runs: [{ text: 'Yorushika' }] },
        lengthText: { runs: [{ text: '3:53' }] },
        thumbnail: { thumbnails: [{ url: 'https://example.com/a.jpg', width: 544, height: 544 }] },
      },
    });
    expect(extractNextDetails(response, '3qTWFjeItaw')).toEqual({
      videoId: '3qTWFjeItaw',
      title: '神様のダンス - Dance of You',
      author: 'Yorushika',
      duration: 233,
      thumbnails: [{ url: 'https://example.com/a.jpg', width: 544, height: 544 }],
    });
  });

  it('unwraps playlistPanelVideoWrapperRenderer', () => {
    const response = wrap({
      playlistPanelVideoWrapperRenderer: {
        primaryRenderer: {
          playlistPanelVideoRenderer: {
            videoId: 'DvAwGsPX-_0',
            title: { runs: [{ text: '優しい彗星' }] },
            shortBylineText: { runs: [{ text: 'YOASOBI' }] },
            lengthText: { runs: [{ text: '3:34' }] },
          },
        },
      },
    });
    expect(extractNextDetails(response, 'DvAwGsPX-_0')).toMatchObject({
      videoId: 'DvAwGsPX-_0',
      title: '優しい彗星',
      author: 'YOASOBI',
      duration: 214,
    });
  });

  it('returns null when videoId does not match', () => {
    const response = wrap({
      playlistPanelVideoRenderer: {
        videoId: 'other123456',
        title: { runs: [{ text: 'Other' }] },
      },
    });
    expect(extractNextDetails(response, '3qTWFjeItaw')).toBeNull();
  });
});
