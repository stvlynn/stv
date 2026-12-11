/**
 * Reads a running deck into a `DeckSnapshot`: each slide's markup without
 * its notes, the notes as text, and what a static copy needs to look the
 * same (stylesheets, base URL, the stage element).
 */
import type { DeckHost, DeckSnapshot, SlideSnapshot } from '@entities/talk-remote';

/**
 * The template's runtime marks the slide on screen with `active` and the one
 * fading out with `leaving` (`deck.js`). A snapshot shows every slide as if
 * it were on screen.
 */
const SHOWN_CLASS = 'active';
const LEAVING_CLASS = 'leaving';

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The slide's first heading, in the deck's language (inline translations marked with another `lang` are left out). */
export function slideTitle(slide: Element, lang: string): string {
  const heading = slide.querySelector('h1, h2');
  if (!heading) return slide.id;
  const copy = heading.cloneNode(true) as Element;
  const base = lang.split('-')[0];
  copy.querySelectorAll('[lang]').forEach((node) => {
    if (node.getAttribute('lang')?.split('-')[0] !== base) node.remove();
  });
  return collapse(copy.textContent ?? '') || slide.id;
}

/** Removes the indent every line of `text` shares, so Markdown written inside an indented `aside` keeps its structure. */
export function dedent(text: string): string {
  const lines = text.replace(/\t/g, '  ').split('\n');
  const indents = lines.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(cut).trimEnd()).join('\n').trim();
}

/**
 * Speaker notes, as Markdown. An `aside` of plain text is taken as written
 * (so it may be Markdown); one of paragraphs and list items becomes
 * paragraphs and bullets.
 */
export function slideNotes(slide: Element): string {
  const aside = slide.querySelector('aside');
  if (!aside) return '';
  const blocks = [...aside.querySelectorAll('p, li')];
  if (blocks.length === 0) return dedent(aside.textContent ?? '');
  return blocks
    .map((block) => {
      const text = collapse(block.textContent ?? '');
      return text && block.localName === 'li' ? `- ${text}` : text;
    })
    .filter(Boolean)
    .join('\n\n');
}

function snapshotSlide(slide: Element, still: Element | null, lang: string): SlideSnapshot {
  const copy = (still ?? slide).cloneNode(true) as Element;
  copy.querySelectorAll('aside').forEach((aside) => aside.remove());
  copy.classList.remove(LEAVING_CLASS);
  copy.classList.add(SHOWN_CLASS);
  return { id: slide.id, title: slideTitle(slide, lang), notes: slideNotes(slide), html: copy.outerHTML };
}

export function snapshotDeck(host: DeckHost): DeckSnapshot {
  const doc = host.stage.ownerDocument;
  const lang = doc.documentElement.lang;
  return {
    title: doc.title,
    lang,
    base: doc.baseURI,
    stylesheets: [...doc.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]')].map((link) => link.href),
    stage: { tag: host.stage.localName, id: host.stage.id, className: host.stage.getAttribute('class') ?? '' },
    size: host.size,
    slides: host.slides.map((slide, i) => snapshotSlide(slide, host.still(i), lang)),
    editions: [...doc.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')].map((link) => ({
      lang: link.hreflang,
      href: link.href,
    })),
  };
}
