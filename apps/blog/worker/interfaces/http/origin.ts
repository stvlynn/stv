import { site } from '../../domain/highlight';

/** A request whose Origin names some other site. */
export const CROSS_SITE_MESSAGE = 'Cross-site requests are not accepted.';

/** Whether `origin` is this request's origin or the site's configured origin. */
export function isSiteOrigin(request: Request, origin: string): boolean {
  return origin === new URL(request.url).origin || origin === new URL(site.url).origin;
}

/**
 * Whether this request may act for the site.
 * A missing Origin is rejected unless `allowMissing` is set, for clients that are not browsers.
 */
export function sameSite(request: Request, allowMissing = false): boolean {
  const origin = request.headers.get('Origin');
  if (origin === null) return allowMissing;
  return isSiteOrigin(request, origin);
}
