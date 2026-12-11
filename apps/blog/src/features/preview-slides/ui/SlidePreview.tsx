import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '@astrafoundry/design';
import type { DeckSnapshot } from '@entities/talk-remote';
import { previewDocument } from '../lib/preview-document';

interface Props {
  deck: DeckSnapshot;
  index: number;
  /** Loads the slide only once it nears the viewport (in long grids). */
  lazy?: boolean;
  className?: string;
  /** Drawn over the slide, in the slide's box (an ink layer). */
  children?: ReactNode;
}

/**
 * A slide drawn by the deck's own stylesheets in a script-free frame,
 * scaled to the width it is given. The frame is decorative: the slide's
 * name belongs to whatever labels the preview.
 */
export function SlidePreview({ deck, index, lazy = false, className, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [near, setNear] = useState(!lazy);
  const slide = deck.slides[index];
  const srcDoc = useMemo(() => (slide && near ? previewDocument(deck, slide) : undefined), [deck, slide, near]);
  const { width, height } = deck.size;

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const resize = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    resize.observe(element);
    if (near) return () => resize.disconnect();
    const visible = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        visible.disconnect();
      },
      { rootMargin: '50% 0px' },
    );
    visible.observe(element);
    return () => {
      resize.disconnect();
      visible.disconnect();
    };
  }, [near, width]);

  return (
    <div
      ref={box}
      className={cn('relative overflow-hidden bg-scrim', className)}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {srcDoc && scale > 0 ? (
        <iframe
          srcDoc={srcDoc}
          sandbox="allow-same-origin"
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
          style={{ width, height, transform: `scale(${scale})` }}
        />
      ) : null}
      {children}
    </div>
  );
}
