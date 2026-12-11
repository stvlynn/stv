/**
 * One slide of a snapshot as a standalone document for an iframe's
 * `srcdoc`: the deck's stylesheets, the slide inside a copy of the stage
 * element pinned to the top-left corner, and every animation at its end
 * frame. It runs no script.
 */
import type { DeckSnapshot, SlideSnapshot } from '@entities/talk-remote';

const escapeAttribute = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Shows the slide as its finished frame: no entrance motion, nothing waiting on a delay. */
const STILL = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}';

export function previewDocument(deck: DeckSnapshot, slide: SlideSnapshot): string {
  const { width, height } = deck.size;
  const { tag, id, className } = deck.stage;
  const links = deck.stylesheets.map((href) => `<link rel="stylesheet" href="${escapeAttribute(href)}">`).join('');
  const stageStyle = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;transform:none;margin:0`;
  const stageAttributes = [
    id ? `id="${escapeAttribute(id)}"` : '',
    className ? `class="${escapeAttribute(className)}"` : '',
    `style="${stageStyle}"`,
  ].join(' ');
  return [
    '<!doctype html>',
    `<html lang="${escapeAttribute(deck.lang)}"><head><meta charset="utf-8">`,
    `<base href="${escapeAttribute(deck.base)}">`,
    links,
    `<style>html,body{margin:0;overflow:hidden}${STILL}</style>`,
    `</head><body><${tag} ${stageAttributes}>`,
    slide.html,
    `</${tag}></body></html>`,
  ].join('');
}
