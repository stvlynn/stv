/**
 * Every user-facing string on the site, in English (the default locale).
 * Components read from a dictionary by key; nothing visible is written inline
 * in JSX. `ja.ts` and `zh.ts` must provide the same keys (`Dictionary`).
 */
export const en = {
  meta: {
    title: 'Steven Lynn',
    description: 'Building foundations for the next generation of humans and agents.'
  },
  intro: {
    name: 'Steven Lynn',
    bio: ['Earth collector | taste engineer | product manager | knows a little AI']
  },
  work: {
    title: 'Work',
    companies: {
      tencent: { name: 'Tencent', role: 'Product Manager', period: 'Now' },
      dify: { name: 'Dify', role: 'Operations', period: 'Before' }
    }
  },
  writing: {
    title: 'Writing',
    all: 'All posts'
  },
  talks: {
    title: 'Talks'
  },
  photos: {
    title: 'Photos',
    more: 'More on Unsplash',
    gallery: 'Photographs by Steven Lynn',
    untitled: 'Untitled photograph',
    viewOnUnsplash: 'View on Unsplash',
    open: (alt: string) => `Open ${alt}`,
    viewer: {
      close: 'Close viewer',
      previous: 'Previous photo',
      next: 'Next photo',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      panHelp:
        'When zoomed in, drag the photo to pan, or keep this control focused and use the arrow keys.',
      failed: 'This photo could not be loaded.'
    }
  },
  coffeeChat: {
    title: 'Coffee chat',
    note: 'Pick a time that works for you.',
    openInNewTab: 'Open in a new tab'
  },
  elsewhere: {
    title: 'Elsewhere',
    links: {
      x: 'X',
      telegram: 'Telegram',
      github: 'GitHub',
      unsplash: 'Unsplash'
    }
  },
  socialCard: {
    alt: 'Earth as a single pale blue point of light inside a band of scattered sunlight, photographed by Voyager 1 from about six billion kilometres away'
  },
  stories: {
    note: 'Note',
    open: 'Watch stories',
    dialog: 'Stories',
    position: (current: number, total: number) => `Story ${current} of ${total}`,
    previous: 'Previous story',
    next: 'Next story',
    pause: 'Pause',
    play: 'Play',
    close: 'Close stories',
    reply: 'Reply on GitHub'
  },
  music: {
    play: 'Play',
    pause: 'Pause',
    previous: 'Previous song',
    next: 'Next song',
    seek: 'Playback position',
    lyrics: 'Lyrics',
    playlist: 'Playlist',
    showPlaylist: 'Show playlist',
    hidePlaylist: 'Hide playlist',
    listen: 'Listen on YouTube Music',
    unavailable: 'This song can’t be played here',
    backToPlayer: 'Back to the player'
  },
  preferences: {
    open: 'Language and appearance',
    language: 'Language',
    darkMode: 'Dark mode'
  },
  notFound: {
    title: 'Page not found',
    home: 'Back to the homepage'
  }
} as const
