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

/** Speaker notes: paragraphs of the slide's `aside`, separated by blank lines. */
export function slideNotes(slide: Element): string {
  const aside = slide.querySelector('aside');
  if (!aside) return '';
  const blocks = [...aside.querySelectorAll('p, li')];
  if (blocks.length === 0) return collapse(aside.textContent ?? '');
  return blocks.map((block) => collapse(block.textContent ?? '')).filter(Boolean).join('\n\n');
}

function snapshotSlide(slide: Element, lang: string): SlideSnapshot {
  const copy = slide.cloneNode(true) as Element;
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
    slides: host.slides.map((slide) => snapshotSlide(slide, lang)),
    editions: [...doc.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')].map((link) => ({
      lang: link.hreflang,
      href: link.href,
    })),
  };
}
