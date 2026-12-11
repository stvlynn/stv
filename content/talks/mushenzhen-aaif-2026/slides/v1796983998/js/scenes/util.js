import { Stage } from "../stage.js";

/** Wraps an async scene in a Stage; the deck calls stop() when the slide leaves. */
export function scene(opts, fn) {
  return (host, ctx) => {
    const st = new Stage(host, opts);
    /* a still (the console's slide preview) plays straight to its last frame, whatever the deck's motion setting */
    if (ctx?.still) st.fast = true;
    const ctl = { stop: () => st.stop(), stage: st };
    Promise.resolve()
      .then(() => fn(st, ctx, ctl))
      .catch((err) => console.error(err));
    return ctl;
  };
}

export const A = (name) => new URL(`../../../assets/${name}`, import.meta.url).href;
export const isEn = () => document.documentElement.lang.toLowerCase().startsWith("en");
export const pick = (zh, en) => (isEn() ? en : zh);
export const cps = (n) => (isEn() ? Math.round(n * 2.1) : n);
