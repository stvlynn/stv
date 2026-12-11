import { h, appear, ease, lerp } from "../stage.js";
import { scene, A, pick } from "./util.js";
import { FIGURE } from "./internals-figure.js";

/*
 * Slide 11 · PowerContext as a small library (figures/internals/build.mjs, Anatomy kit).
 * Each presenter step moves the camera to one part of the library and moves one thing there;
 * the books being handled carry PowerContext blue. → advances, ← goes back.
 */
const PICKS = ["card-new", "pick-1", "drawer"];
const BLOCKS = [0, 1, 2].map((i) => `block-${i}`);
const FLIGHTS = [0, 1, 2].map((i) => `fly-${i}`);
const STEPS_ZH = [
  { title: "还书口 · 采集", text: "Hook 和 MCP 把输入写进 Source", lit: ["intake"], accent: ["slip-in"] },
  { title: "还书车 · Source", text: "一条作用域流水，本身不生成记忆", lit: ["source"], accent: ["slip"] },
  { title: "上架 · 原子记忆", text: "有生成模型才抽取，或显式写入", lit: ["source"], accent: ["fly-new", "card-new"] },
  { title: "分架 · 话题与经验", text: "话题有标题摘要，经验是情境到教训", lit: ["topics", "catalog"], accent: ["pick-1", "drawer"] },
  { title: "架顶 · 画像与 Dream", text: "画像点名才读，Dream 只排队提案", lit: ["profile"], accent: ["dream-0", "dream-1"] },
  { title: "书篮 · PreparedContext", text: "每次 prepare 现拼，上限 8000 字节", lit: ["budget"], accent: [...PICKS, ...FLIGHTS, ...BLOCKS] },
  { title: "门禁 · Gateway 注入", text: "接到最后一条用户消息末尾，当轮即弃", lit: ["gate", "gate-far"], accent: BLOCKS },
];
const STEPS_EN = [
  { title: "Book drop · Capture", text: "Hooks & MCP write agent input into Source", lit: ["intake"], accent: ["slip-in"] },
  { title: "Returns cart · Source", text: "A scoped stream; creates no memories itself", lit: ["source"], accent: ["slip"] },
  { title: "Shelving · Atomic Memory", text: "Extracted by a model, or written explicitly", lit: ["source"], accent: ["fly-new", "card-new"] },
  { title: "Shelves · Topics & Experience", text: "Topics hold summaries; experiences hold lessons", lit: ["topics", "catalog"], accent: ["pick-1", "drawer"] },
  { title: "Top shelf · Profile & Dream", text: "Profile loads on request; Dream queues proposals", lit: ["profile"], accent: ["dream-0", "dream-1"] },
  { title: "Basket · PreparedContext", text: "Packed per prepare call, capped at 8,000 bytes", lit: ["budget"], accent: [...PICKS, ...FLIGHTS, ...BLOCKS] },
  { title: "Exit gate · Gateway injection", text: "Appended to the last user message, used once", lit: ["gate", "gate-far"], accent: BLOCKS },
];

export const internals = (host) => {
  const STEPS = pick(STEPS_ZH, STEPS_EN);
  host.classList.add("stg-host");
  host.replaceChildren();
  const rows = STEPS.map((s, i) => h("div.ix-row", null, h("span.n", { text: String(i + 1) }), h("div", null, h("b", { text: s.title }), h("span", { text: s.text }))));
  const art = h("div.ix-art", { html: FIGURE.svg });
  const fig = h("div.ix-fig.iso", null, art);
  host.append(h("div.ix-list", null, rows), fig);

  const svg = art.querySelector("svg");
  const named = new Map([...svg.querySelectorAll("[data-part]")].map((el) => [el.dataset.part, el]));
  const get = (name) => named.get(name);
  const { x: AX, y: AY, z: AZ } = FIGURE.axes;
  const screen = ([x, y, z]) => [AX[0] * x + AY[0] * y + AZ[0] * z, AX[1] * x + AY[1] * y + AZ[1] * z];
  const move = (name, at, opacity = 1) => {
    const el = get(name);
    const [sx, sy] = screen(at);
    el.setAttribute("transform", `translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
    el.style.opacity = String(opacity);
  };
  const show = (name, on) => move(name, [0, 0, 0], on ? 1 : 0);

  /* Camera: the viewBox, framed on the parts each step is about. */
  const VB = svg.viewBox.baseVal;
  const W0 = VB.width;
  const ASPECT = VB.width / VB.height;
  const box = (name, shift = [0, 0, 0]) => {
    const b = get(name).getBBox();
    const [dx, dy] = screen(shift);
    return { x0: b.x + dx, y0: b.y + dy, x1: b.x + b.width + dx, y1: b.y + b.height + dy };
  };
  const frame = (boxes, pad, minW = 0) => {
    const r = boxes.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
    let w = (r.x1 - r.x0) * (1 + 2 * pad);
    const hgt = (r.y1 - r.y0) * (1 + 2 * pad);
    w = Math.min(W0, Math.max(w, hgt * ASPECT, minW));
    return { cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2, w };
  };
  const overview = { cx: VB.x + VB.width / 2, cy: VB.y + VB.height / 2, w: W0 };
  const MIN_W = W0 * 0.42;
  const FOCUS = [
    frame([box("intake"), box("slip-in", [0, 0, FIGURE.slipIn])], 0.16, MIN_W),
    frame([box("intake"), box("source")], 0.12, MIN_W),
    frame([box("source"), box("source", [FIGURE.roll, 0, 0]), box("memory")], 0.05, MIN_W),
    frame([box("topics"), box("catalog"), box("drawer", [0, FIGURE.drawerPull, 0])], 0.14, MIN_W),
    frame([box("profile"), box("dream"), box("dream-1", [0, 0, FIGURE.dreamDrop])], 0.2, MIN_W),
    frame([box("memory"), box("budget"), box("gate")], 0.05, MIN_W),
    frame([box("budget"), box("budget", [FIGURE.slideOut, 0, 0]), box("gate"), box("gate-far")], 0.14, MIN_W),
  ];
  /* Where the camera rests once a step has played: the basket close up after packing, the whole library at the end. */
  const REST = [...FOCUS.slice(0, 5), frame([box("budget"), box("gate")], 0.2, MIN_W * 0.9), overview];
  let cam = { ...overview };
  const setCam = (c) => {
    cam = c;
    const hgt = c.w / ASPECT;
    svg.setAttribute("viewBox", `${(c.cx - c.w / 2).toFixed(2)} ${(c.cy - hgt / 2).toFixed(2)} ${c.w.toFixed(2)} ${hgt.toFixed(2)}`);
    /* Lines thicken less than the zoom, so a close-up stays a drawing. */
    fig.style.setProperty("--anatomy-weight", `${(0.75 * Math.pow(c.w / W0, 0.55)).toFixed(3)}px`);
  };

  const solids = [...svg.querySelectorAll(".iso-solid")];
  const mark = (k) => {
    const step = STEPS[k - 1];
    for (const [name, el] of named) el.toggleAttribute("data-accent", !!step && step.accent.includes(name));
    solids.forEach((el) => el.removeAttribute("data-lit"));
    for (const name of step?.lit ?? []) get(name).querySelectorAll(".iso-solid").forEach((el) => el.closest("[data-accent]") || el.setAttribute("data-lit", ""));
    rows.forEach((row, j) => {
      row.classList.toggle("on", j + 1 === k);
      row.classList.toggle("past", j + 1 < k);
    });
  };

  /* The resting pose after step k (0 = before the first step). */
  function pose(k) {
    show("slip-in", false);
    show("fly-new", false);
    FLIGHTS.forEach((n) => show(n, false));
    move("source", [0, 0, 0]);
    show("slip", k >= 2);
    show("card-new", k >= 3);
    show("drawer", true);
    show("dream-0", k >= 5);
    show("dream-1", k >= 5);
    BLOCKS.forEach((n) => show(n, k === 6));
    move("budget", [k >= 7 ? FIGURE.slideOut : 0, 0, 0]);
  }

  let token = 0;
  const tween = (ms, fn, curve = ease.inOut) =>
    new Promise((resolve) => {
      const mine = token;
      const t0 = performance.now();
      const frameFn = (now) => {
        if (mine !== token) return resolve(false);
        const p = Math.min(1, (now - t0) / ms);
        fn(curve(p));
        if (p < 1) requestAnimationFrame(frameFn);
        else resolve(true);
      };
      requestAnimationFrame(frameFn);
    });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* A carry along an arc: from `from` to `to`, lifted by `lift` in the middle. */
  const arc = (from, to, lift, p) => [lerp(from[0], to[0], p), lerp(from[1], to[1], p), lerp(from[2], to[2], p) + lift * Math.sin(Math.PI * p)];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  /* The cart rolls with a slight rock, as if pushed. */
  const roll = (from, to, ms) => tween(ms, (p) => move("source", [lerp(from, to, p), 0, 0.6 * Math.abs(Math.sin(p * Math.PI * 6))]));

  /* Glide the camera; a long move pulls back a little on the way, then pushes in. */
  function camTo(target, ms = 1200) {
    const from = { ...cam };
    const travel = Math.hypot(target.cx - from.cx, target.cy - from.cy) / Math.max(from.w, target.w);
    const bump = Math.min(0.3, travel * 0.55);
    return tween(ms, (p) => setCam({ cx: lerp(from.cx, target.cx, p), cy: lerp(from.cy, target.cy, p), w: Math.min(W0 * 1.04, lerp(from.w, target.w, p) * (1 + bump * Math.sin(Math.PI * p))) }), ease.camera);
  }

  /* What moves on the way into step k. */
  const PLAY = {
    1: async () => {
      await tween(900, (p) => move("slip-in", [0, 0, lerp(FIGURE.slipIn, 0, p)], Math.min(1, p * 3)), ease.out);
      await tween(600, (p) => move("slip-in", [0, 0, -FIGURE.slipIn * p], 1 - p));
    },
    2: () => tween(1300, (p) => move("slip", arc(FIGURE.slipFrom, [0, 0, 0], 22, p), Math.min(1, p * 4))),
    3: async () => {
      show("card-new", false);
      if (!(await roll(0, FIGURE.roll, 1500))) return;
      const front = [0, FIGURE.pull, 0];
      if (!(await tween(1100, (p) => move("fly-new", arc(FIGURE.newFrom, front, 24, p))))) return;
      show("fly-new", false);
      if (!(await tween(600, (p) => move("card-new", [0, FIGURE.pull * (1 - p), 0]), ease.out))) return;
      return roll(FIGURE.roll, 0, 1400);
    },
    4: async () => {
      const lift = (p) => Math.sin(Math.PI * p);
      await Promise.all([
        tween(1600, (p) => move("pick-1", [0, 10 * lift(p), 0])),
        tween(1600, (p) => move("drawer", [0, FIGURE.drawerPull * lift(p), 0])),
      ]);
    },
    5: async () => {
      for (const name of ["dream-0", "dream-1"]) {
        if (!(await tween(800, (p) => move(name, [0, 0, FIGURE.dreamDrop * (1 - p)], Math.min(1, p * 3)), ease.out))) return;
      }
    },
    6: async () => {
      await wait(400);
      await Promise.all(
        FLIGHTS.map(async (name, i) => {
          await wait(i * 360);
          const shelf = FIGURE.pickFrom[i];
          if (PICKS[i] === "drawer") await tween(350, (p) => move("drawer", [0, FIGURE.drawerPull * p, 0]), ease.out);
          const pulled = add(shelf, [0, FIGURE.pull, 0]);
          if (!(await tween(450, (p) => move(name, [shelf[0], lerp(shelf[1], pulled[1], p), shelf[2]]), ease.out))) return;
          if (PICKS[i] === "drawer") tween(400, (p) => move("drawer", [0, FIGURE.drawerPull * (1 - p), 0]));
          if (!(await tween(1200, (p) => move(name, arc(pulled, [0, 0, 0], 26, p))))) return;
          show(name, false);
          show(BLOCKS[i], true);
        }),
      );
    },
    7: async () => {
      if (!(await tween(1700, (p) => move("budget", [FIGURE.slideOut * p, 0, 0])))) return;
      await wait(300);
      await tween(700, (p) => BLOCKS.forEach((n) => move(n, [0, 0, 6 * p], 1 - p)));
    },
  };

  let cur = 0;
  function go(k, animate) {
    const mine = ++token;
    cur = k;
    mark(k);
    if (!animate) {
      pose(k);
      camTo(k ? REST[k - 1] : overview, 900);
      return;
    }
    pose(k - 1);
    camTo(FOCUS[k - 1]);
    wait(550)
      .then(() => mine === token && PLAY[k]())
      .then(async (done) => {
        if (mine !== token || done === false) return;
        pose(k);
        if (REST[k - 1] !== FOCUS[k - 1]) {
          await wait(k === STEPS.length ? 300 : 200);
          if (mine === token) camTo(REST[k - 1], k === STEPS.length ? 1600 : 1100);
        }
      });
  }

  setCam(overview);
  pose(0);
  mark(0);
  const t = setTimeout(() => go(1, true), 1200);
  return {
    stop() {
      token++;
      clearTimeout(t);
    },
    step(dir) {
      const next = cur + dir;
      if (next < 1 || next > STEPS.length) return false;
      clearTimeout(t);
      go(next, dir > 0);
      return true;
    },
  };
};

/* Slide 12 · the benchmark as extruded bars, counted up. */
export const bench = scene({ w: 1664, h: 700, frame: false }, async (st) => {
  const T = pick(
    {
      label: "少用的 token，算上记忆生成",
      off: "对照组",
      on: "PowerContext · 网关模式",
      seg: "记忆生成 2.04M",
      f1: "只看解题阶段",
      f2: "估算模型成本",
      f3: "主模型请求次数，另一轮对照",
    },
    {
      label: "fewer tokens, memory generation included",
      off: "Baseline",
      on: "PowerContext · Gateway",
      seg: "Memory gen 2.04M",
      f1: "Solve phase only",
      f2: "Est. model cost",
      f3: "Main model calls (separate run)",
    },
  );
  const num = h("div.bn-num", null, h("b", { text: "0.00" }), h("span", { text: "%" }));
  const label = h("div.bn-label", { text: T.label });
  const bars = h("div.bn-bars");
  const mk = (cls, name, val) => {
    const face = h("div.f");
    const bar = h(`div.bn-bar.${cls}`, null, face, h("div.t"), h("div.s"), h("div.bn-v", { text: val }));
    const col = h("div.bn-col", null, h("div.bn-well", null, bar), h("div.bn-n", { text: name }));
    bars.append(col);
    return bar;
  };
  const off = mk("off", T.off, "26.41M");
  const on = mk("on", T.on, "17.81M");
  on.append(h("div.bn-seg", null, h("span", { text: T.seg })), h("div.bn-seg-s"));
  const facts = h("div.bn-facts", null,
    h("div", null, h("b", { text: "−40.30%" }), h("span", { text: T.f1 })),
    h("div", null, h("b", { text: "−15.42%" }), h("span", { text: T.f2 })),
    h("div", null, h("b", { text: "708 → 539" }), h("span", { text: T.f3 })),
  );
  st.mount(h("div.bn-left", null, num, label, facts), h("div.bn-stage", null, bars));
  const H = 520;
  off.style.height = on.style.height = "0px";
  await st.wait(300);
  await st.run(1400, (p) => {
    const e = ease.outQuint(p);
    off.style.height = `${(H * e).toFixed(1)}px`;
    on.style.height = `${(H * (17.81 / 26.41) * e).toFixed(1)}px`;
    num.firstChild.textContent = (32.57 * e).toFixed(2);
  });
  on.classList.add("lit");
  [...facts.children].forEach((el, i) => setTimeout(() => appear(el, 600), i * 160));
});
