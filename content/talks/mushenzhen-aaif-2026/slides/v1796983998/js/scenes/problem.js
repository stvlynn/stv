import { h, icon, appWindow, appear, ease, lerp } from "../stage.js";
import { scene, A, pick, cps } from "./util.js";

const row = (ps, cls = "") => h(`div.row${cls ? "." + cls : ""}`, null, h(`span.ps${ps === "⏺" ? ".dim" : ""}`, { text: ps }), h("span"));

/* Slide 3 · Monday's agreement, Wednesday's new session forgets it. */
export const hook = scene({ w: 1120, h: 860, wall: A("amber-orbs.jpg"), radius: 26 }, async (st) => {
  const T = pick(
    {
      winA: "claude · ~/arion · 周一 23:40",
      a1: "Arion 的记忆门户只做采集端，长期记忆交给 PowerContext。记住这条。",
      a2: "好的，这条架构约束我记下了。",
      noteWedTitle: "周三 09:12",
      noteWedText: "换到 Codex，开一个新会话",
      winB: "codex · ~/arion · 新会话",
      b1: "给 Arion 加一个记忆模块。",
      tool: "读取仓库 · apps/desktop",
      b2: "我会在 Arion 里新建一个 SQLite 长期记忆库，负责提炼、合并和召回。",
      noteConflictTitle: "冲突",
      noteConflictText: "周一定下的约束，新会话里没带过来",
    },
    {
      winA: "claude · ~/arion · Mon 23:40",
      a1: "Arion's memory portal is capture-only. Long-term memory lives in PowerContext. Remember this.",
      a2: "Got it. I'll keep that architecture rule in mind.",
      noteWedTitle: "Wed 09:12",
      noteWedText: "Switch to Codex and open a new session",
      winB: "codex · ~/arion · New session",
      b1: "Add a memory module to Arion.",
      tool: "Read repo · apps/desktop",
      b2: "I'll build a SQLite long-term memory store inside Arion for extraction, merging, and recall.",
      noteConflictTitle: "Conflict",
      noteConflictText: "Monday's rule never made it into the new session",
    },
  );
  st.desk.style.background = "radial-gradient(120% 90% at 30% 0%, #2b2623, #121110)";
  st.desk.style.perspective = "1800px";
  const termA = h("div.term");
  const winA = appWindow(T.winA, { dark: true }, termA);
  Object.assign(winA.style, { left: "60px", top: "56px", width: "1000px", height: "330px" });
  st.mount(winA);
  await st.tilt({ rx: 18, ry: -22, s: 0.84, z: -80 }, 0);
  st.tilt({}, 1700);
  await st.wait(500);

  const a1 = row(">");
  termA.append(a1);
  await st.zoom({ ...st.at(winA, 0.42, 0.42), s: 1.32 }, 1100);
  const car = await st.type(a1.lastChild, T.a1, { cps: cps(24) });
  await st.press(["↩"]);
  car?.remove();
  await st.wait(260);
  st.hudHide();
  const a2 = row("⏺");
  termA.append(appear(a2));
  await st.type(a2.lastChild, T.a2, { cps: cps(38), caret: false });
  await st.wait(900);
  await st.zoom({ s: 1 }, 900);

  winA.animate(
    [
      { transform: "none", opacity: 1, filter: "none" },
      { transform: "translateZ(-300px) rotateX(8deg)", opacity: 0.38, filter: "blur(2px)" },
    ],
    { duration: 900, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
  );
  st.note(T.noteWedTitle, T.noteWedText, "top");
  await st.wait(500);

  const termB = h("div.term");
  const winB = appWindow(T.winB, { dark: true }, termB);
  Object.assign(winB.style, { left: "60px", top: "330px", width: "1000px", height: "470px" });
  st.lay(appear(winB, 700, "translateY(80px) scale(0.94)"));
  await st.wait(700);
  st.noteHide();
  await st.zoom({ ...st.at(winB, 0.45, 0.3), s: 1.3 }, 1000);
  const b1 = row(">");
  termB.append(b1);
  const car2 = await st.type(b1.lastChild, T.b1, { cps: cps(20) });
  await st.press(["↩"]);
  car2?.remove();
  st.hudHide();
  const tool = h("div.tool", null, h("span.ld"), h("span", { text: T.tool }));
  termB.append(appear(tool));
  await st.wait(1100);
  tool.classList.add("done");
  const b2 = row("⏺");
  termB.append(appear(b2));
  await st.type(b2.lastChild, T.b2, { cps: cps(34), caret: false });
  await st.wait(300);
  await st.zoom({ ...st.at(b2, 0.5, 0.5), s: 1.75 }, 1000);
  b2.classList.add("bad");
  st.note(T.noteConflictTitle, T.noteConflictText, "top");
  await st.wait(2600);
  st.noteHide();
  await st.zoom({ s: 1 }, 1200);
});

/* Slide 4 · the conversation recedes into a 3D tunnel; the one rule drowns. */
export const tunnel = scene({ w: 1664, h: 600, frame: false }, async (st) => {
  const T = pick(
    {
      meterLabel: "上下文窗口",
      meterWarn: "已满：最早的约束开始被挤出 · Full: the oldest context gets pushed out",
      spot: "关键约束还在，只是淹没在噪音里",
      oldHead: "旧方案",
      oldLines: ["改用本地向量库？", "（已否决）"],
      chatHead: "讨论",
      chatLines: ["先做 Nowledge 吗？", "先接 PowerContext 吧"],
      keyHead: "约束 · 周一",
      keyLine1: "Arion 只做采集端",
      keyLine2: "长期记忆交给 PowerContext",
    },
    {
      meterLabel: "Context window",
      meterWarn: "Full: the earliest rules start getting pushed out",
      spot: "The key rule is still there — just buried in noise",
      oldHead: "Discarded",
      oldLines: ["Switch to a local vector DB?", "(rejected)"],
      chatHead: "Discussion",
      chatLines: ["Integrate Nowledge first?", "Let's start with PowerContext"],
      keyHead: "Rule · Mon",
      keyLine1: "Arion is capture-only",
      keyLine2: "Long-term memory lives in PowerContext",
    },
  );
  const space = h("div.tunnel");
  const meterFill = h("i");
  const meterNum = h("b", { text: "8K" });
  const meter = h("div.tmeter", null, h("span", { text: T.meterLabel }), meterNum, h("div.bar", null, meterFill), h("span.cap", { text: "1M" }), h("span.warn", { text: T.meterWarn }));
  const spot = h("div.tspot", null, h("span", { text: T.spot }));
  st.mount(space, meter, spot);

  const KINDS = [
    { cls: "log", head: "terminal", lines: ["$ go test ./internal/portal/...", "--- FAIL: TestOutbox (0.21s)", "    outbox_test.go:88: want 3, got 2"] },
    { cls: "code", head: "diff", lines: ["- func Deliver(ctx, batch)", "+ func Deliver(ctx context.Context,", "+     batch []Record) error {"] },
    { cls: "old", head: T.oldHead, lines: T.oldLines },
    { cls: "log", head: "stack", lines: ["panic: nil map write", "goroutine 41 [running]:", "portal.(*Store).Put(...)"] },
    { cls: "chat", head: T.chatHead, lines: T.chatLines },
    { cls: "code", head: "diff", lines: ["+ retry := backoff.New()", "+ retry.Max = time.Hour"] },
  ];
  const cards = [];
  const make = (kind, key = false) => {
    const el = key
      ? h("div.tcard.key", null, h("div.th", null, icon("lock", 18), h("span", { text: T.keyHead })), h("div.tl", { text: T.keyLine1 }), h("div.tl", { text: T.keyLine2 }))
      : h(`div.tcard.${kind.cls}`, null, h("div.th", { text: kind.head }), kind.lines.map((l) => h("div.tl", { text: l })));
    space.append(el);
    return el;
  };
  const place = (c) => {
    const depth = Math.max(0, c.z);
    const blur = Math.min(depth / 900, 5);
    const op = c.z < -200 ? Math.max(0, 1 + (c.z + 200) / 700) : Math.max(c.key ? 0.55 : 0, 1 - depth / 6500);
    c.el.style.transform = `translate(-50%, -50%) translate3d(${c.x}px, ${c.y}px, ${-c.z}px) rotateY(${c.ry}deg)`;
    c.el.style.filter = c.key && depth > 0 ? `blur(${(blur * 0.8).toFixed(2)}px)` : `blur(${blur.toFixed(2)}px)`;
    c.el.style.opacity = op.toFixed(3);
  };

  const floor = h("div.tfloor");
  space.prepend(floor);
  const key = { el: make(null, true), x: 0, y: -10, z: -700, ry: 0, key: true };
  cards.push(key);
  place(key);
  await st.run(1000, (p) => {
    key.z = lerp(-700, 0, ease.outQuint(p));
    place(key);
  });
  await st.wait(1100);

  /* every new message flies in past the camera onto a wall and pushes the rest down the corridor */
  let tokens = 8;
  const N = 20;
  const STEP = 300;
  for (let i = 0; i < N; i++) {
    const kind = KINDS[i % KINDS.length];
    const side = i % 2 ? 1 : -1;
    const tier = Math.floor(i / 2) % 3;
    const c = { el: make(kind), x: side * 560, y: -150 + tier * 150, z: -900, ry: side * -56, key: false };
    cards.push(c);
    const starts = cards.map((k) => k.z);
    const t0 = tokens;
    const t1 = Math.min(990, tokens + 42 + i * 2.5);
    const dur = Math.max(300, 700 - i * 22);
    await st.run(dur, (p) => {
      const e = ease.out(p);
      cards.forEach((k, j) => {
        k.z = k === c ? lerp(-900, 0, e) : starts[j] + STEP * e * (k.key ? 1.2 : 1);
        place(k);
      });
      tokens = lerp(t0, t1, e);
      meterNum.textContent = `${Math.round(tokens)}K`;
      const r = tokens / 1000;
      meterFill.style.transform = `scaleX(${r})`;
      meterFill.style.background = `hsl(${Math.round(lerp(40, 4, Math.max(0, (r - 0.4) / 0.6)))}, ${Math.round(lerp(0, 95, Math.min(1, r / 0.4)))}%, ${Math.round(lerp(42, 58, r))}%)`;
    });
  }
  meterNum.textContent = "1M";
  meterFill.style.transform = "scaleX(1)";
  meterFill.style.background = "#ff4d3d";
  meter.classList.add("full");
  await st.wait(1400);
  key.el.classList.add("lit");
  spot.classList.add("on");
});

/* Slide 5 · five tools orbit the person who copies between them. */
export const islands = scene({ w: 1664, h: 620, frame: false }, async (st) => {
  const T = pick(
    {
      me: "你",
      voiceName: "语音备忘",
      voiceText: "“记忆门户只做采集端”",
      chatName: "飞书",
      chatQ: "网关先接哪家？",
      chatA: "先接 PowerContext",
      termName: "终端",
      browserName: "浏览器",
      browserText: "context/prepare 的字节预算",
      clipName: "剪贴板",
      copy: "复制",
    },
    {
      me: "You",
      voiceName: "Voice Memos",
      voiceText: '"Memory portal is capture-only"',
      chatName: "Feishu",
      chatQ: "Which gateway first?",
      chatA: "PowerContext first",
      termName: "Terminal",
      browserName: "Browser",
      browserText: "Byte budget in context/prepare",
      clipName: "Clipboard",
      copy: "Copy",
    },
  );
  const ring = h("div.orbit");
  const me = h("div.orb-me", null, icon("user", 44), h("b", { text: T.me }));
  const APPS = [
    { name: T.voiceName, ic: "mic", tint: "#ffcc00", body: [h("div.wave", null, Array.from({ length: 22 }, (_, i) => h("i", { style: { height: `${8 + ((i * 37) % 26)}px` } }))), h("p", { text: T.voiceText })] },
    { name: T.chatName, ic: "chat", tint: "#4ade80", body: [h("p.bub", { text: T.chatQ }), h("p.bub.me", { text: T.chatA })] },
    { name: T.termName, ic: "terminal", tint: "#f5f5f5", dark: true, body: [h("p.mono", { text: "$ go test ./..." }), h("p.mono.err", { text: "FAIL  portal  0.21s" })] },
    { name: T.browserName, ic: "globe", tint: "#59a0ff", body: [h("p.url", { text: "powercontext.oceanbase.io" }), h("p", { text: T.browserText })] },
    { name: T.clipName, ic: "clip", tint: "#f87171", body: [h("p.mono", { text: "outbox_test.go:88" }), h("p.mono", { text: "want 3, got 2" })] },
  ];
  const panels = APPS.map((app) =>
    h(`div.orb-app${app.dark ? ".dark" : ""}`, null, h("div.oh", null, h("span.ic", { style: { color: app.tint } }, icon(app.ic, 22)), h("b", { text: app.name })), h("div.ob", null, app.body)),
  );
  ring.append(me, ...panels);
  const links = h("div.orb-links", {
    html: `<svg viewBox="0 0 1664 620" width="1664" height="620">${APPS.map((_, i) => `<path id="ol${i}" d="" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-dasharray="6 10"/>`).join("")}</svg>`,
  });
  const packet = h("div.orb-packet", null, icon("clip", 18), h("span", { text: T.copy }));
  st.mount(links, ring, packet);

  const R = 640;
  const cx = 832;
  const cy = 280;
  let spin = Math.PI * 1.15;
  const pos = (i) => {
    const th = spin + (i / APPS.length) * Math.PI * 2;
    return { x: cx + Math.sin(th) * R, y: cy + Math.cos(th) * 120 + 40, z: Math.cos(th) };
  };
  const draw = () => {
    panels.forEach((el, i) => {
      const p = pos(i);
      const sc = 0.72 + (p.z + 1) * 0.18;
      el.style.transform = `translate(${p.x - 150}px, ${p.y - 95}px) scale(${sc.toFixed(3)})`;
      el.style.zIndex = String(Math.round((p.z + 1) * 50));
      el.style.filter = `blur(${((1 - p.z) * 0.9).toFixed(2)}px) brightness(${(0.65 + (p.z + 1) * 0.18).toFixed(3)})`;
      const path = links.querySelector(`#ol${i}`);
      path.setAttribute("d", `M${cx} ${cy - 80} Q${(cx + p.x) / 2} ${cy + 160} ${p.x} ${p.y}`);
    });
  };
  me.style.transform = `translate(${cx - 90}px, ${cy - 225}px)`;
  draw();
  await st.run(2600, (p) => {
    spin = lerp(Math.PI * 1.15, 0, ease.outQuint(p));
    draw();
  });
  const hop = async (a, b, keyA, keyB) => {
    const pa = pos(a);
    const pb = pos(b);
    packet.classList.add("on");
    st.press(["⌘", keyA]).then(() => st.wait(300)).then(() => st.hudHide());
    await st.run(700, (p) => {
      const e = ease.inOut(p);
      const x = lerp(pa.x, cx, e);
      const y = lerp(pa.y, cy - 150, e) - Math.sin(p * Math.PI) * 120;
      packet.style.transform = `translate(${x - 50}px, ${y - 20}px) scale(${1 + Math.sin(p * Math.PI) * 0.25})`;
    });
    await st.wait(160);
    st.press(["⌘", keyB]).then(() => st.wait(300)).then(() => st.hudHide());
    await st.run(700, (p) => {
      const e = ease.inOut(p);
      const x = lerp(cx, pb.x, e);
      const y = lerp(cy - 150, pb.y, e) - Math.sin(p * Math.PI) * 120;
      packet.style.transform = `translate(${x - 50}px, ${y - 20}px) scale(${1 + Math.sin(p * Math.PI) * 0.25})`;
    });
    packet.classList.remove("on");
    panels[b].animate([{ boxShadow: "0 0 0 3px #59a0ff" }, { boxShadow: "0 0 0 0 rgba(89,160,255,0)" }], { duration: 700 });
    await st.wait(260);
  };
  await hop(4, 2, "C", "V");
  await hop(0, 1, "C", "V");
  await hop(3, 2, "C", "V");
});
