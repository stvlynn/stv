import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { randomBase64Url } from '@shared/lib';
import type { InkEvent, InkTool } from '@entities/talk-remote';
import { LASER_RADIUS, PEN_WIDTH, pathData } from '../lib/path';

interface LocalStroke {
  id: string;
  color: string;
  /** In stage pixels. */
  points: number[];
}

interface Props {
  /** The pen or laser; with none the surface lets touches through. */
  tool: InkTool | null;
  color: string;
  slide: number;
  size: { width: number; height: number };
  /** Pen strokes kept per slide, owned by the caller so `clear` can reach them. */
  strokes: Map<number, LocalStroke[]>;
  onStrokes: (slide: number, strokes: LocalStroke[]) => void;
  onInk: (event: InkEvent) => void;
}

export type { LocalStroke };

/**
 * Draws over a slide preview with a finger or pen: each stroke goes to the
 * presenting screen as it is drawn, in fractions of the slide, and pen
 * strokes stay on the preview too. Moves are sent once per frame.
 */
export function InkSurface({ tool, color, slide, size, strokes, onStrokes, onInk }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const active = useRef<{ id: string; tool: InkTool; pending: number[]; frame: number } | null>(null);
  const [live, setLive] = useState<LocalStroke | null>(null);
  const [laser, setLaser] = useState<[number, number] | null>(null);
  const { width, height } = size;

  useEffect(() => () => cancelAnimationFrame(active.current?.frame ?? 0), []);

  const locate = (event: PointerEvent<HTMLDivElement>): [number, number] => {
    const box = surface.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    return [x, y];
  };

  const flush = () => {
    const stroke = active.current;
    if (!stroke || stroke.pending.length === 0) return;
    onInk({ op: 'move', id: stroke.id, points: stroke.pending });
    stroke.pending = [];
    stroke.frame = 0;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!tool || active.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const [x, y] = locate(event);
    const id = randomBase64Url(6);
    active.current = { id, tool, pending: [], frame: 0 };
    onInk({ op: 'begin', id, slide, tool, color, x, y });
    if (tool === 'pen') setLive({ id, color, points: [x * width, y * height] });
    else setLaser([x * width, y * height]);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const stroke = active.current;
    if (!stroke) return;
    const [x, y] = locate(event);
    stroke.pending.push(x, y);
    if (!stroke.frame) stroke.frame = requestAnimationFrame(flush);
    if (stroke.tool === 'pen') setLive((current) => current && { ...current, points: [...current.points, x * width, y * height] });
    else setLaser([x * width, y * height]);
  };

  const onPointerEnd = () => {
    const stroke = active.current;
    if (!stroke) return;
    cancelAnimationFrame(stroke.frame);
    flush();
    onInk({ op: 'end', id: stroke.id });
    active.current = null;
    if (live) onStrokes(slide, [...(strokes.get(slide) ?? []), live]);
    setLive(null);
    setLaser(null);
  };

  const shown = [...(strokes.get(slide) ?? []), ...(live ? [live] : [])];

  return (
    <div
      ref={surface}
      className={tool ? 'absolute inset-0 touch-none' : 'pointer-events-none absolute inset-0'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full" aria-hidden>
        {shown.map((stroke) => (
          <path
            key={stroke.id}
            d={pathData(stroke.points)}
            fill="none"
            stroke={stroke.color}
            strokeWidth={PEN_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {laser ? <circle cx={laser[0]} cy={laser[1]} r={LASER_RADIUS * 1.6} fill={color} /> : null}
      </svg>
    </div>
  );
}
