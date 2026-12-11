/** The kind of device the remote runs on, by its proper name, or null when it is none of these. */
export function deviceName(userAgent: string, touchPoints: number): 'iPad' | 'iPhone' | 'Android' | null {
  // iPadOS reports a Mac; only the touch screen tells them apart.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'iPad';
  if (/iPhone|iPod/.test(userAgent)) return 'iPhone';
  if (/Android/.test(userAgent)) return 'Android';
  return null;
}

/** A pairing code: four digits, shown on both screens so the presenter knows whom they let in. */
export function pairingCode(): string {
  return String(crypto.getRandomValues(new Uint32Array(1))[0] % 10_000).padStart(4, '0');
}
