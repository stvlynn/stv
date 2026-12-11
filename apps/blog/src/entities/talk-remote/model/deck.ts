/**
 * A deck as the console and the remote see it.
 *
 * `DeckHost` is what `/talks/_shared/deck-console.js` puts on the deck's
 * window as `talkDeck`; the console page reads it from its frame. A
 * `DeckSnapshot` is the deck's slides as static markup, which the console's
 * overview and the remote's previews draw without running the deck.
 */

/** Settings a deck can offer; `hideCursor` is provided by the console itself. */
export const DECK_OPTION_KEYS = ['notes', 'progress', 'clickToAdvance', 'reducedMotion', 'hideCursor'] as const;
export type DeckOptionKey = (typeof DECK_OPTION_KEYS)[number];

/** Actions a deck can offer. */
export const DECK_ACTION_KEYS = ['presenter', 'replay'] as const;
export type DeckActionKey = (typeof DECK_ACTION_KEYS)[number];

/** The views the console opens on. */
export type ConsoleView = 'overview' | 'settings' | 'remote';

export interface DeckHost {
  version: 1;
  locale: string;
  /** The fixed-size element the slides are laid out in. */
  stage: Element;
  size: { width: number; height: number };
  slides: Element[];
  index(): number;
  go(index: number): void;
  step(delta: -1 | 1): void;
  optionKeys(): DeckOptionKey[];
  getOption(key: DeckOptionKey): boolean;
  setOption(key: DeckOptionKey, value: boolean): void;
  actionKeys(): string[];
  run(action: DeckActionKey): void;
  on(type: 'slide', fn: (index: number) => void): () => void;
  on(type: 'view', fn: (view: ConsoleView | null) => void): () => void;
  /** Fires once the deck has drawn its stills, with how many it drew. */
  on(type: 'stills', fn: (count: number) => void): () => void;
  /** Slide `index` at its finished frame, when the deck draws its content with script. */
  still(index: number): Element | null;
  view(): ConsoleView | null;
  open(view?: ConsoleView): void;
  close(): void;
  keepAlive(on: boolean): void;
}

export interface SlideSnapshot {
  id: string;
  /** The slide's heading in the deck's own language, or its id. */
  title: string;
  /** Speaker notes: the slide's `aside`. */
  notes: string;
  /** The slide as it shows on screen, without its notes, as markup. */
  html: string;
}

export interface DeckSnapshot {
  title: string;
  /** `lang` of the deck's document. */
  lang: string;
  /** Base URL that the slides' relative links resolve against. */
  base: string;
  /** Absolute URLs of the deck's stylesheets, in order. */
  stylesheets: string[];
  /** The stage element's tag, id and class, so stage-scoped rules match. */
  stage: { tag: string; id: string; className: string };
  size: { width: number; height: number };
  slides: SlideSnapshot[];
  /** Other editions of the deck (`<link rel="alternate" hreflang>`). */
  editions: { lang: string; href: string }[];
}

declare global {
  interface Window {
    /** Set by `/talks/_shared/deck-console.js` on a deck's window. */
    talkDeck?: DeckHost;
  }
}
