/** Shared by the presenting screen's ink layer and the remote's drawing surface. */

/** Stroke sizes in stage pixels (for a 1920 × 1080 stage). */
export const PEN_WIDTH = 7;
export const LASER_RADIUS = 13;
export const LASER_TRAIL = 5;
/** The laser keeps this many of its latest points as a trail. */
export const LASER_TRAIL_POINTS = 14;

/** SVG path data through flat x, y pairs; a single point draws as a dot. */
export function pathData(points: number[]): string {
  const pairs = points.length === 2 ? [...points, ...points] : points;
  let d = '';
  for (let i = 0; i + 1 < pairs.length; i += 2) d += `${i === 0 ? 'M' : ' L'}${pairs[i].toFixed(1)} ${pairs[i + 1].toFixed(1)}`;
  return d;
}
