/** Build-time HTTP for the markdown pipeline: a few requests at a time, each with a deadline and a size cap. */
export const REQUEST_TIMEOUT_MS = 8_000;
const CONCURRENCY = 6;
export const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let active = 0;
const waiting: Array<() => void> = [];

export function queued<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const start = () => {
      active += 1;
      task().then(resolve, reject).finally(() => {
        active -= 1;
        waiting.shift()?.();
      });
    };
    if (active < CONCURRENCY) start();
    else waiting.push(start);
  });
}

export interface Fetched {
  bytes: Buffer;
  /** The URL after redirects. */
  url: string;
}

/** The body of a successful response, cut off at `limit` bytes; null for anything else. */
export async function fetchBytes(url: string, accept: string, limit: number): Promise<Fetched | null> {
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { 'user-agent': USER_AGENT, accept },
    });
    if (!response.ok) return null;
    const bytes = await readCapped(response, limit);
    return bytes ? { bytes, url: response.url } : null;
  } catch {
    return null;
  }
}

async function readCapped(response: Response, max: number): Promise<Buffer | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  return chunks.length ? Buffer.concat(chunks) : null;
}
