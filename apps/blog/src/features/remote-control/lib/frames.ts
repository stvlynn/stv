/**
 * Splits a sealed message into frames small enough for every transport
 * (the relay's limit and a DataChannel's message size) and joins them back.
 * A frame is `<id>.<index>.<count>.<part>`; ids and parts are base64url,
 * so the dots are unambiguous.
 */
import { randomBase64Url } from '@shared/lib';

/** Characters of payload per frame: under DataChannel's 16 KiB interoperable message size. */
export const FRAME_PART = 15_000;
/** Partial messages older than this are dropped. */
const STALE_MS = 30_000;

export function splitFrames(payload: string, part = FRAME_PART): string[] {
  const id = randomBase64Url(6);
  const count = Math.max(1, Math.ceil(payload.length / part));
  return Array.from({ length: count }, (_, i) => `${id}.${i}.${count}.${payload.slice(i * part, (i + 1) * part)}`);
}

interface Partial {
  parts: string[];
  received: number;
  started: number;
}

export class FrameJoiner {
  private partials = new Map<string, Partial>();

  /** Returns the whole payload once its last frame arrives, otherwise null. */
  push(frame: string, now = Date.now()): string | null {
    const match = /^([A-Za-z0-9_-]+)\.(\d+)\.(\d+)\.([A-Za-z0-9_-]*)$/.exec(frame);
    if (!match) throw new TypeError('Malformed frame');
    const [, id, indexText, countText, part] = match;
    const index = Number(indexText);
    const count = Number(countText);
    if (count < 1 || index >= count) throw new TypeError('Malformed frame');
    if (count === 1) return part;

    for (const [key, partial] of this.partials) {
      if (now - partial.started > STALE_MS) this.partials.delete(key);
    }
    const partial = this.partials.get(id) ?? { parts: new Array<string>(count), received: 0, started: now };
    if (partial.parts.length !== count) throw new TypeError('Malformed frame');
    if (partial.parts[index] === undefined) partial.received += 1;
    partial.parts[index] = part;
    this.partials.set(id, partial);
    if (partial.received < count) return null;
    this.partials.delete(id);
    return partial.parts.join('');
  }
}
