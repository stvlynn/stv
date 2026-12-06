/** What a request adds to a plain GET: a JSON body to POST, extra headers. */
export interface JsonRequest {
  json?: unknown;
  headers?: Record<string, string>;
}

/**
 * Port: a JSON document from the web, or null for anything else (a failed
 * request, an error status, a body that is not JSON or is too large). The
 * lookups treat every source as optional, so a failure is never thrown.
 */
export type FetchJson = <T>(url: string, request?: JsonRequest) => Promise<T | null>;

export interface FetchJsonOptions {
  timeoutMs: number;
  /** Bodies larger than this many bytes count as failures. */
  limit: number;
  userAgent?: string;
}

/** `FetchJson` over the platform's `fetch`, the same in Node and in a Worker. */
export function createFetchJson({ timeoutMs, limit, userAgent }: FetchJsonOptions): FetchJson {
  return async <T>(url: string, { json, headers }: JsonRequest = {}): Promise<T | null> => {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          accept: 'application/json',
          ...(userAgent ? { 'user-agent': userAgent } : {}),
          ...(json === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
        ...(json === undefined ? {} : { method: 'POST', body: JSON.stringify(json) }),
      });
      if (!response.ok) return null;
      const text = await readCapped(response, limit);
      return text === null ? null : (JSON.parse(text) as T);
    } catch {
      return null;
    }
  };
}

async function readCapped(response: Response, limit: number): Promise<string | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let total = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
