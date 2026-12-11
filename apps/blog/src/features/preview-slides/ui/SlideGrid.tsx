import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@astrafoundry/design';
import { focusRing } from '@astrafoundry/design/ui';
import type { DeckSnapshot } from '@entities/talk-remote';
import { SlidePreview } from './SlidePreview';

interface Props {
  deck: DeckSnapshot;
  /** The slide on screen. */
  current: number;
  onChoose: (index: number) => void;
  /** Accessible name of a tile. */
  tileLabel: (number: number, title: string) => string;
  /** Names the grid. */
  label: string;
  /** Moves focus to the current slide when the grid mounts. */
  autoFocus?: boolean;
  className?: string;
}

/** How many tiles a row holds, read from the laid-out grid. */
const columnsOf = (grid: HTMLElement) =>
  getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;

/**
 * Every slide as a tile, in order; the one on screen is outlined in ink.
 * Arrow keys move between tiles by row and column, Home and End jump to
 * the ends, Enter or a click chooses.
 */
export function SlideGrid({ deck, current, onChoose, tileLabel, label, autoFocus = false, className }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const [focus, setFocus] = useState(current);

  useEffect(() => setFocus(current), [current]);

  useEffect(() => {
    const tile = tiles.current[current];
    tile?.scrollIntoView({ block: 'center' });
    if (autoFocus) tile?.focus({ preventScroll: true });
  }, [autoFocus, current]);

  const moveTo = (index: number) => {
    const next = Math.max(0, Math.min(deck.slides.length - 1, index));
    setFocus(next);
    const tile = tiles.current[next];
    tile?.focus({ preventScroll: true });
    tile?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const columns = grid.current ? columnsOf(grid.current) : 1;
    const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key];
    if (delta !== undefined) moveTo(index + delta);
    else if (event.key === 'Home') moveTo(0);
    else if (event.key === 'End') moveTo(deck.slides.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div ref={grid} role="group" aria-label={label} className={cn('grid gap-x-4 gap-y-5', className)}>
      {deck.slides.map((slide, index) => (
        <button
          key={slide.id || index}
          ref={(node) => {
            tiles.current[index] = node;
          }}
          type="button"
          aria-current={index === current ? 'true' : undefined}
          aria-label={tileLabel(index + 1, slide.title)}
          tabIndex={index === focus ? 0 : -1}
          onClick={() => onChoose(index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className={cn(
            'pressable group flex min-w-0 flex-col gap-2 rounded-2xl p-1.5 text-left transition-colors hover:bg-flat-face-hover',
            focusRing,
          )}
        >
          <SlidePreview
            deck={deck}
            index={index}
            lazy
            className={cn(
              'rounded-xl ring-1 ring-border',
              index === current && 'ring-2 ring-foreground ring-offset-2 ring-offset-background',
            )}
          />
          <span className="flex min-w-0 items-baseline gap-2 px-1 text-sm">
            <span className="text-muted-foreground tabular-nums">{index + 1}</span>
            <span className="truncate text-foreground">{slide.title}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
