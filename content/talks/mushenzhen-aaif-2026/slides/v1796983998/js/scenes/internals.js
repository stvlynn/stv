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

/*
 * The book each step handles, opened in front of the camera once its move has played: `from` is the
 * part it zooms out of and back into, `pages` the left and right page. A page holds any of a kicker,
 * a title, a subtitle, a definition, a labelled example and a note.
 */
const BOOKS_ZH = {
  2: {
    from: "slip",
    cover: "Source",
    pages: [
      { kicker: "Scope · 原始证据", title: "Source", sub: "原始对话、日志、文档、任务证据", body: "Agent Hooks、MCP、HTTP 和 SDK 收到的内容，先原样写进 Source。每个 Scope 各有一条，只管留存证据，记忆交给后面几步提炼。" },
      { label: "周一上午的一条听写", eg: ["10:24 · Arion 听写", "投递失败按指数退避重试，上限一小时。"], note: "captured · 来自 Agent Hooks" },
    ],
  },
  3: {
    from: "card-new",
    cover: "Atomic Memory",
    pages: [
      { kicker: "atomic-memory", title: "Atomic Memory", sub: "事实与约束", body: "一条记录只放一件事：一个决定、一条约束、一个事实或下一步。可以显式写入，配好生成模型后也能从 Source 自动抽取。每次修改都会留下新的 Revision。" },
      { label: "Codex 周三读到的那一条", eg: ["约束", "outbox 投递失败按指数退避重试，上限一小时。"], note: "active · revision 1" },
    ],
  },
  4: {
    from: "pick-1",
    cover: "Topic · Experience",
    pages: [
      { kicker: "topic-memory", title: "Topic Memory", sub: "主题与摘要", body: "围绕一个主题整理标题、摘要和细节，附上证据来源。后台处理找到匹配的新证据，就更新这份摘要。", label: "主题", eg: ["Arion 记忆门户：采集和存储分开，投递走 outbox。"] },
      { kicker: "experience", title: "Experience", sub: "经验与教训", body: "记下一次任务的情境、做法、结果和教训。生成的提案先进审核，批准后的版本才参与召回。", label: "教训", eg: ["重试测试要覆盖一小时上限的边界。"] },
    ],
  },
  5: {
    from: "dream-1",
    cover: "Profile · Dream",
    pages: [
      { kicker: "profile", title: "Profile", sub: "稳定背景", body: "保存这个 Scope 的长期背景和协作偏好，内容很少变动。组装上下文时点名 profile 才会读取。", label: "偏好", eg: ["提交信息用 Conventional Commits。"] },
      { kicker: "dream", title: "Dream", sub: "生成修订提案", body: "Dream 依据证据为 Prompt、标签、Profile 和 Atomic Memory 起草修订，放进审核队列。有人批准之前，现有记录保持原样。", label: "待审提案", eg: ["合并两条重复的重试约束。"] },
    ],
  },
  6: {
    from: "budget",
    cover: "Context Preparation",
    pages: [
      { kicker: "PreparedContext", title: "Context Preparation", sub: "Recall · Ranking · Assembly", body: "每次请求现场组装一份上下文：按查询召回 active 记忆和已批准的经验，加上点名的 Profile 和 Topic，排好序后按字节预算裁剪。默认预算 8,000 bytes，结果只用于这一轮，长期记录保持原样。" },
      { label: "这一轮装进书篮的三条", eg: ["约束 · 指数退避重试，上限一小时", "主题 · Arion 记忆门户", "经验 · 重试测试覆盖上限边界"], note: "随后交给 Agent、Gateway 或 LLM" },
    ],
  },
};
const BOOKS_EN = {
  2: {
    from: "slip",
    cover: "Source",
    pages: [
      { kicker: "Scope · raw evidence", title: "Source", sub: "Chats, logs, documents, task evidence", body: "Whatever Agent Hooks, MCP, HTTP and the SDK receive is written into Source as it is. Each Scope has its own stream. It only keeps the evidence; the next steps distill memory from it." },
      { label: "A dictation from Monday morning", eg: ["10:24 · Arion dictation", "Retry failed deliveries with exponential backoff, capped at one hour."], note: "captured · via Agent Hooks" },
    ],
  },
  3: {
    from: "card-new",
    cover: "Atomic Memory",
    pages: [
      { kicker: "atomic-memory", title: "Atomic Memory", sub: "Facts and constraints", body: "One record holds one thing: a decision, a constraint, a fact or a next step. Write it explicitly, or let a configured generation model extract it from Source. Every change leaves a new revision." },
      { label: "The one Codex reads on Wednesday", eg: ["Constraint", "Retry failed outbox deliveries with exponential backoff, capped at one hour."], note: "active · revision 1" },
    ],
  },
  4: {
    from: "pick-1",
    cover: "Topic · Experience",
    pages: [
      { kicker: "topic-memory", title: "Topic Memory", sub: "Topics and summaries", body: "A title, summary and details for one topic, with the evidence behind them. Background processing updates it as matching evidence arrives.", label: "Topic", eg: ["Arion memory portal: capture apart from storage, delivery through the outbox."] },
      { kicker: "experience", title: "Experience", sub: "Lessons learned", body: "Records the situation, action, outcome and lesson of a finished task. Proposals go to review first; only approved versions are recalled.", label: "Lesson", eg: ["Retry tests must cover the one-hour cap."] },
    ],
  },
  5: {
    from: "dream-1",
    cover: "Profile · Dream",
    pages: [
      { kicker: "profile", title: "Profile", sub: "Stable background", body: "Keeps the Scope's long-lived background and working preferences, which rarely change. Context assembly reads it only when profile is named.", label: "Preference", eg: ["Commit messages follow Conventional Commits."] },
      { kicker: "dream", title: "Dream", sub: "Revision proposals", body: "Drafts evidence-backed revisions to prompts, tags, the Profile and Atomic Memory, and queues them for review. Until someone approves, existing records stay as they are.", label: "Pending proposal", eg: ["Merge two duplicate retry constraints."] },
    ],
  },
  6: {
    from: "budget",
    cover: "Context Preparation",
    pages: [
      { kicker: "PreparedContext", title: "Context Preparation", sub: "Recall · Ranking · Assembly", body: "Packed fresh for each request: active memories and approved experiences that match the query, plus any named Profile or Topic, ranked and trimmed to a byte budget, 8,000 bytes by default. It serves one turn; stored records stay unchanged." },
      { label: "Three items in this turn's basket", eg: ["Constraint · exponential backoff, one-hour cap", "Topic · Arion memory portal", "Experience · retry tests cover the cap"], note: "Then handed to the agent, gateway or LLM" },
    ],
  },
};

export const internals = (host) => {
  const STEPS = pick(STEPS_ZH, STEPS_EN);
  const BOOKS = pick(BOOKS_ZH, BOOKS_EN);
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

  /*
   * The book a step handles: it zooms out of its part to the front of the camera, tilted like a book
   * held over a desk, opens on its spine, then lies flat facing us. The cover's back is the left page.
   */
  const PW = 470;
  const PH = 540;
  const CX = 580 + (host.offsetWidth - 580) / 2;
  const CY = host.offsetHeight / 2;
  const TILT = 24;
  const dim = h("div.ix-dim");
  const right = h("div.bk-page");
  const front = h("div.bk-front");
  const back = h("div.bk-back");
  const cover = h("div.bk-cover", null, front, back);
  const bk = h("div.bk", null, right, cover);
  host.append(h("div.ix-book", null, dim, bk));
  const leaf = (p) =>
    h(`div.bk-in${p.title ? "" : ".ex"}`, null,
      p.kicker && h("p.bk-k", { text: p.kicker }),
      p.title && h("p.bk-t", { text: p.title }),
      p.sub && h("p.bk-s", { text: p.sub }),
      p.body && h("p.bk-b", { text: p.body }),
      p.eg && h("div.bk-eg", null, p.label && h("span", { text: p.label }), p.eg.map((t) => h("p", { text: t }))),
      p.note && h("p.bk-n", { text: p.note }));
  /* x, y: spine centre in host pixels; s: scale; tilt: degrees back; o: how far the cover has opened; a: opacity. */
  let bs = { x: CX, y: CY, s: 1, tilt: 0, o: 0, a: 0 };
  const draw = (b) => {
    bs = b;
    bk.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) scale(${b.s.toFixed(4)}) rotateX(${b.tilt.toFixed(2)}deg) translateX(${((-PW / 2) * (1 - b.o)).toFixed(1)}px)`;
    bk.style.opacity = String(b.a);
    cover.style.transform = `rotateY(${(-180 * b.o).toFixed(2)}deg)`;
    dim.style.opacity = String(Math.min(1, b.a * 1.2));
  };
  const mix = (from, to, p) => Object.fromEntries(Object.keys(to).map((key) => [key, lerp(from[key], to[key], p)]));
  /* Where the book sits inside its part, as seen through the current camera. */
  const origin = (name) => {
    const hr = host.getBoundingClientRect();
    const k = hr.width / host.offsetWidth;
    const r = get(name).getBoundingClientRect();
    return { x: (r.left + r.width / 2 - hr.left) / k, y: (r.top + r.height / 2 - hr.top) / k, s: Math.max(0.04, r.width / k / PW), tilt: 0, o: 0, a: 0 };
  };
  const HELD = { x: CX, y: CY, s: 0.9, tilt: TILT, o: 0, a: 1 };
  const FLAT = { x: CX, y: CY, s: 1, tilt: 0, o: 1, a: 1 };
  let shown = 0;
  draw(bs);

  async function openBook(k, animate) {
    const b = BOOKS[k];
    if (!b) return;
    right.replaceChildren(leaf(b.pages[1]));
    back.replaceChildren(leaf(b.pages[0]));
    front.replaceChildren(h("p.bk-ct", { text: b.cover }), h("p.bk-cs", { text: "PowerContext · Scope" }));
    shown = k;
    if (!animate || window.STAGE_FAST) return draw(FLAT);
    const from = origin(b.from);
    if (!(await tween(850, (p) => draw({ ...mix(from, HELD, p), a: Math.min(1, p * 5) }), ease.camera))) return;
    if (!(await tween(950, (p) => draw({ ...HELD, o: p })))) return;
    await tween(650, (p) => draw(mix({ ...HELD, o: 1 }, FLAT, p)), ease.out);
  }

  /* Back into its part; resolves false if a newer step took over first. */
  async function closeBook(animate) {
    if (!shown) return true;
    const b = BOOKS[shown];
    if (!animate || window.STAGE_FAST) {
      shown = 0;
      draw({ ...bs, a: 0 });
      return true;
    }
    const start = { ...bs };
    if (!(await tween(380, (p) => draw(mix(start, { ...start, s: HELD.s, tilt: TILT }, p))))) return false;
    if (!(await tween(560, (p) => draw({ ...bs, o: start.o * (1 - p) })))) return false;
    const held = { ...bs };
    const to = origin(b.from);
    if (!(await tween(650, (p) => draw({ ...mix(held, to, p), a: 1 - Math.max(0, p - 0.7) / 0.3 }), ease.camera))) return false;
    shown = 0;
    return true;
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
      closeBook(false);
      pose(k);
      camTo(k ? REST[k - 1] : overview, 900).then((done) => done && mine === token && openBook(k, false));
      return;
    }
    closeBook(true)
      .then((closed) => {
        if (!closed || mine !== token) return false;
        pose(k - 1);
        camTo(FOCUS[k - 1]);
        return wait(550).then(() => mine === token && PLAY[k]());
      })
      .then(async (done) => {
        if (mine !== token || done === false) return;
        pose(k);
        if (REST[k - 1] !== FOCUS[k - 1]) {
          await wait(k === STEPS.length ? 300 : 200);
          if (mine !== token || !(await camTo(REST[k - 1], k === STEPS.length ? 1600 : 1100))) return;
        }
        await wait(350);
        if (mine === token) openBook(k, true);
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
