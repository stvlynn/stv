/**
 * Ink colors are design tokens. The remote reads each token's value from
 * its own stylesheet and sends the value with the stroke, so the
 * presenting screen draws it without knowing the tokens.
 */
export const INK_TOKENS = ['primary', 'danger', 'success', 'foreground'] as const;
export type InkToken = (typeof INK_TOKENS)[number];

/** The token's current value on this page, as a CSS color. */
export function inkColor(token: InkToken): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
}
