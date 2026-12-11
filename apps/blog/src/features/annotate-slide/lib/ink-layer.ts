/**
 * Ink on the presenting screen: an SVG laid over the deck's stage, in the
 * stage's own coordinates, so it scales with the slides. Pen strokes stay
 * with their slide and come back with it; the laser is a dot with a short
 * trail that fades when the finger lifts. It never takes the pointer.
 */
import type { DeckHost, InkEvent, InkTool } from '@entities/talk-remote';
import { LASER_RADIUS, LASER_TRAIL, LASER_TRAIL_POINTS, PEN_WIDTH, pathData } from './path';

const SVG = 'http://www.w3.org/2000/svg';
const FADE_MS = 500;

interface Stroke {
  tool: InkTool;
  slide: number;
  points: number[];
  path: SVGPathElement;
  dot?: SVGCircleElement;
}

export interface InkLayer {
  apply(event: InkEvent): void;
  destroy(): void;
}

export function mountInkLayer(host: DeckHost): InkLayer {
  const doc = host.stage.ownerDocument;
  const { width, height } = host.size;
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.dataset.talkInk = '';
  Object.assign(svg.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: `${width}px`,
    height: `${height}px`,
    pointerEvents: 'none',
    zIndex: '10',
    overflow: 'visible',
  });
  host.stage.append(svg);

  const groups = new Map<number, SVGGElement>();
  const strokes = new Map<string, Stroke>();

  const group = (slide: number) => {
    let g = groups.get(slide);
    if (!g) {
      g = doc.createElementNS(SVG, 'g');
      svg.append(g);
      groups.set(slide, g);
    }
    return g;
  };
  const show = (index: number) => groups.forEach((g, slide) => (g.style.display = slide === index ? '' : 'none'));
  const unsubscribe = host.on('slide', show);
  const scale = (x: number, y: number) => [x * width, y * height];

  const fade = (element: SVGElement) => {
    element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out' }).finished.then(
      () => element.remove(),
      () => element.remove(),
    );
  };

  function apply(event: InkEvent): void {
    if (event.op === 'clear') {
      groups.get(event.slide)?.replaceChildren();
      return;
    }
    if (event.op === 'begin') {
      const path = doc.createElementNS(SVG, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', event.color);
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('stroke-width', String(event.tool === 'pen' ? PEN_WIDTH : LASER_TRAIL));
      const stroke: Stroke = { tool: event.tool, slide: event.slide, points: scale(event.x, event.y), path };
      const g = group(event.slide);
      g.append(path);
      if (event.tool === 'laser') {
        path.setAttribute('stroke-opacity', '0.45');
        const dot = doc.createElementNS(SVG, 'circle');
        dot.setAttribute('r', String(LASER_RADIUS));
        dot.setAttribute('fill', event.color);
        dot.style.filter = `drop-shadow(0 0 ${LASER_RADIUS}px ${event.color})`;
        g.append(dot);
        stroke.dot = dot;
      }
      strokes.set(event.id, stroke);
      show(host.index());
      apply({ op: 'move', id: event.id, points: [] });
      return;
    }
    const stroke = strokes.get(event.id);
    // A stroke the remote began before this page loaded: its start is gone.
    if (!stroke) return;
    if (event.op === 'move') {
      for (let i = 0; i + 1 < event.points.length; i += 2) stroke.points.push(...scale(event.points[i], event.points[i + 1]));
      const n = stroke.points.length;
      if (stroke.tool === 'laser') {
        stroke.points.splice(0, Math.max(0, n - LASER_TRAIL_POINTS * 2));
        stroke.dot?.setAttribute('cx', String(stroke.points.at(-2)));
        stroke.dot?.setAttribute('cy', String(stroke.points.at(-1)));
      }
      stroke.path.setAttribute('d', pathData(stroke.points));
      return;
    }
    strokes.delete(event.id);
    if (stroke.tool === 'laser') {
      fade(stroke.path);
      if (stroke.dot) fade(stroke.dot);
    }
  }

  return {
    apply,
    destroy() {
      unsubscribe();
      svg.remove();
    },
  };
}
