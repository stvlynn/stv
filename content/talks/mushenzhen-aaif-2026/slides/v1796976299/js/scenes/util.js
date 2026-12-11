import { Stage } from "../stage.js";

/** Wraps an async scene in a Stage; the deck calls stop() when the slide leaves. */
export function scene(opts, fn) {
  return (host, ctx) => {
    const st = new Stage(host, opts);
    const ctl = { stop: () => st.stop(), stage: st };
    Promise.resolve()
      .then(() => fn(st, ctx, ctl))
      .catch((err) => console.error(err));
    return ctl;
  };
}

export const A = (name) => `assets/${name}`;
