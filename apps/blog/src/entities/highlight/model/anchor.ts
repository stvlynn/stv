import type { Localized } from '@stv/i18n';

/**
 * A highlight names a passage of a post by position: the block it starts in
 * and the character offset there, the block it ends in and the offset there.
 * Blocks are the article's text blocks, numbered at build time
 * (`app/markdown/rehype-text-blocks`); offsets count the block's text as the
 * browser's `textContent` does. Pure: the Worker shares this module.
 */

/** Elements that can be a text block, when no other one is inside them. */
export const TEXT_BLOCK_TAGS = ['p', 'li', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'figcaption', 'td', 'th', 'dt', 'dd'] as const;
/** The attribute holding a block's number, in HTML. */
export const TEXT_BLOCK_ATTRIBUTE = 'data-block';
/** The same attribute as a hast property name. */
export const TEXT_BLOCK_PROPERTY = 'dataBlock';

/** The query parameter a shared link carries its highlight in. */
export const HIGHLIGHT_PARAM = 'hl';

/** Characters of the surrounding text a card shows before and after the quote. */
export const CONTEXT_LENGTH = 72;

export interface Position {
  block: number;
  offset: number;
}

export interface Anchor {
  start: Position;
  end: Position;
}

/** A passage and the text around it, as a card or a comment shows it. */
export interface Passage {
  before: string;
  quote: string;
  after: string;
}

const FORMAT = /^(\d{1,5})\.(\d{1,6})-(\d{1,5})\.(\d{1,6})$/;

export const serializeAnchor = ({ start, end }: Anchor) => `${start.block}.${start.offset}-${end.block}.${end.offset}`;

const compare = (a: Position, b: Position) => a.block - b.block || a.offset - b.offset;

/** The anchor a parameter names, or `undefined` when it is not one. */
export function parseAnchor(value: string | null | undefined): Anchor | undefined {
  const match = value?.match(FORMAT);
  if (!match) return undefined;
  const [startBlock, startOffset, endBlock, endOffset] = match.slice(1).map(Number);
  const anchor = { start: { block: startBlock, offset: startOffset }, end: { block: endBlock, offset: endOffset } };
  return compare(anchor.start, anchor.end) < 0 ? anchor : undefined;
}

/**
 * The passage an anchor names in a post's blocks, with the text before and
 * after it in the same blocks. `undefined` when the anchor no longer fits
 * the post, which happens once a post is edited above or inside it.
 */
export function passageOf(blocks: readonly string[], { start, end }: Anchor): Passage | undefined {
  const first = blocks[start.block];
  const last = blocks[end.block];
  if (first === undefined || last === undefined || start.offset > first.length || end.offset > last.length) return undefined;

  const parts =
    start.block === end.block
      ? [first.slice(start.offset, end.offset)]
      : [first.slice(start.offset), ...blocks.slice(start.block + 1, end.block), last.slice(0, end.offset)];
  const quote = parts.map((part) => part.trim()).filter(Boolean).join('\n');
  if (!quote) return undefined;

  return {
    before: [...first.slice(0, start.offset)].slice(-CONTEXT_LENGTH).join('').trimStart(),
    quote,
    after: [...last.slice(end.offset)].slice(0, CONTEXT_LENGTH).join('').trimEnd(),
  };
}

/** Cuts text to at most `length` characters, ending in an ellipsis when cut. */
export function truncate(text: string, length: number): string {
  const chars = [...text];
  return chars.length <= length ? text : `${chars.slice(0, length - 1).join('').trimEnd()}…`;
}

/** The two highlight cards: `og`, the link preview, and `story`, the portrait card a reader saves. */
export type QuoteCardLayout = 'og' | 'story';

/** Path of a highlight card under a locale's blog base (`/blog`, `/blog/en` or `/blog/ja`); the Worker draws it. */
export const quoteCardPath = (localeBase: string, layout: QuoteCardLayout, id: string, anchor: Anchor) =>
  `${localeBase}/og/quote/${layout}/${id}/${serializeAnchor(anchor)}.png`;

/** Path of a post's text, which the Worker reads to resolve an anchor. */
export const postTextPath = (blogBase: string, id: string) => `${blogBase}/posts/${id}/text.json`;

/** What `postTextPath` serves. */
export interface PostText {
  title: Localized<string>;
  summary: Localized<string>;
  blocks: string[];
}
