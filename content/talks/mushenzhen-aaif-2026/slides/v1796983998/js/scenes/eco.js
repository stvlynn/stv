import { h, icon, appWindow, menubar, toggle, appear, vanish, ease, lerp } from "../stage.js";
import { scene, A, isEn, pick, cps } from "./util.js";

const row = (ps, text = "", cls = "") => h(`div.row${cls ? "." + cls : ""}`, null, h(`span.ps${ps === "⏺" ? ".dim" : ""}`, { text: ps }), h("span", text ? { text } : null));

/* Slide 14 · one memory, three entrances: a tilted 3D board with live packets. */
export const hub = scene({ w: 1664, h: 620, frame: false }, async (st) => {
  const T = pick(
    {
      src: [
        ["mic", "听写"],
        ["cursorText", "选中文字"],
        ["clip", "剪贴板"],
        ["bot", "Agent 会话"],
        ["screen", "屏幕文字"],
      ],
      arionSub: "端侧采集，脱敏后转发",
      pcSub: "整理、隔离、按需检索",
      mmSub: "Skill + MCP，主动读写",
      mgSub: "网关自动补充上下文",
    },
    {
      src: [
        ["mic", "Dictation"],
        ["cursorText", "Selection"],
        ["clip", "Clipboard"],
        ["bot", "Agent chats"],
        ["screen", "Screen text"],
      ],
      arionSub: "On-device capture, redact & forward",
      pcSub: "Organize, isolate, recall on demand",
      mmSub: "Skill + MCP, active read/write",
      mgSub: "Gateway auto-injects context",
    },
  );
  const board = h("div.hb-board");
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 1500 600");
  svg.setAttribute("width", "1500");
  svg.setAttribute("height", "600");
  svg.classList.add("hb-links");
  const SRC = T.src;
  const node = (cls, x, y, ...kids) => {
    const el = h(`div.hb-node.${cls}`, { style: { left: `${x}px`, top: `${y}px` } }, kids);
    board.append(el);
    return el;
  };
  SRC.forEach(([ic, t], i) => node("src", 20, 70 + i * 96, icon(ic, 20), h("span", { text: t })));
  node("arion", 330, 210, h("img", { src: A("arion-256.png"), alt: "" }), h("b", { text: "Arion" }), h("span", { text: T.arionSub }));
  node("pc", 650, 160, h("img", { src: A("pc-mark.png"), alt: "" }), h("b", { text: "PowerContext" }), h("span", { text: T.pcSub }), h("div.scopes", null, h("i", { text: "Scope · Arion" })));
  node("use", 1060, 80, h("img", { src: A("minimax.svg"), alt: "" }), h("b", { text: "MiniMax Code" }), h("span", { text: T.mmSub }));
  node("use", 1060, 340, h("img", { src: A("magpie-white.png"), alt: "", style: { width: "52px", height: "40px" } }), h("b", { text: "Magpie" }), h("span", { text: T.mgSub }));
  ["Claude Code", "Codex", "Gemini CLI"].forEach((t, i) => node("cli", 1370, 300 + i * 70, h("span", { text: t })));
  const paths = [];
  const P = (d, cls = "") => {
    const p = document.createElementNS(svgNS, "path");
    p.setAttribute("d", d);
    if (cls) p.setAttribute("class", cls);
    svg.append(p);
    paths.push(p);
    return p;
  };
  SRC.forEach((_, i) => P(`M230 ${100 + i * 96} C 290 ${100 + i * 96} 280 290 330 290`, "src"));
  const aToPc = P("M650 290 L 650 290 M 690 290 L 650 290", "");
  aToPc.setAttribute("d", "M590 290 C 620 290 620 290 650 290");
  const pcToMm = P("M1010 250 C 1040 250 1030 160 1060 160");
  const pcToMg = P("M1010 330 C 1040 330 1030 420 1060 420");
  const mgToCli = [0, 1, 2].map((i) => P(`M1320 420 C 1345 420 1345 ${330 + i * 70} 1370 ${330 + i * 70}`, "cli"));
  board.prepend(svg);
  const dots = h("div.hb-dots");
  board.append(dots);
  st.mount(h("div.hb-cam", null, board));
  const cam = board.parentElement;
  paths.forEach((p) => {
    const L = p.getTotalLength();
    p.style.strokeDasharray = `${L}`;
    p.style.strokeDashoffset = `${L}`;
  });
  const nodes = [...board.querySelectorAll(".hb-node")];
  nodes.forEach((n) => (n.style.opacity = 0));
  /* the board swings up from flat to a gentle 3D tilt */
  await st.run(1600, (p) => {
    const e = ease.outQuint(p);
    cam.style.transform = `rotateX(${lerp(64, 24, e)}deg) rotateZ(${lerp(-14, 0, e)}deg) translateY(${lerp(120, 0, e)}px) scale(${lerp(0.85, 1, e)})`;
    nodes.forEach((n, i) => {
      const q = Math.min(1, Math.max(0, (p - (i / nodes.length) * 0.5) / 0.4));
      n.style.opacity = q;
      n.style.transform = `translateZ(${lerp(-60, 0, ease.out(q))}px)`;
    });
  });
  const draw = (p, dur = 600) => {
    const L = p.getTotalLength();
    return st.run(dur, (q) => (p.style.strokeDashoffset = `${L * (1 - ease.inOut(q))}`));
  };
  const travel = (p, cls, dur = 800) => {
    const d = h(`i.${cls}`);
    dots.append(d);
    const L = p.getTotalLength();
    return st.run(dur, (q) => {
      const pt = p.getPointAtLength(L * ease.inOut(q));
      d.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
      if (q >= 1) d.remove();
    });
  };
  await Promise.all(paths.slice(0, 5).map((p) => draw(p)));
  await Promise.all(paths.slice(0, 5).map((p) => travel(p, "y", 900)));
  await draw(aToPc, 400);
  await travel(aToPc, "b", 600);
  board.querySelector(".hb-node.pc").animate([{ boxShadow: "0 0 0 4px #59a0ff, 0 0 90px rgba(89,160,255,0.7)" }, { boxShadow: "0 0 0 1px rgba(255,255,255,0.12)" }], { duration: 900 });
  await Promise.all([draw(pcToMm), draw(pcToMg)]);
  await Promise.all([travel(pcToMm, "b"), travel(pcToMg, "b")]);
  await Promise.all(mgToCli.map((p) => draw(p, 400)));
  await Promise.all(mgToCli.map((p) => travel(p, "b", 600)));
});

/* Slide 15 · MiniMax Code: @PowerContext, save, new session, find it. */
export const minimax = scene({ w: 1100, h: 860, wall: A("telo.jpg"), radius: 26 }, async (st) => {
  /* A replica of the real MiniMax Code TUI (dark theme, labels and layout from MiniMax-AI/minimax-code). */
  st.desk.style.background = "radial-gradient(120% 90% at 30% 0%, #23201e, #0f0e0d)";
  const S = (cls, text) => h(`span.${cls}`, { text });
  const welcome = h("div.mc-box", null, h("span.mc-legend", { text: "v0.7.2" }),
    h("div.mc-h", { text: "Tips for getting started" }),
    h("div", null, S("mc-chev", "› "), "Use /mcp to manage MCP servers."),
    h("div", null, S("mc-chev", "› "), "Use /context to check the current Session context budget."));
  const log = h("div.mc-log", null, welcome);
  const hint = h("div.mc-hint", null, S("mc-brand b", "Message"), S("mc-dim", " · "), S("b", "Enter"), " send", S("mc-dim", " · "), S("b", "Ctrl+J"), " newline");
  const text = h("span.mc-text");
  const ph = h("span.mc-ph", null, S("mc-cur", "A"), "sk Mcode to do anything");
  const composer = h("div.mc-comp", null, S("mc-brand", "›"), h("div.mc-field", null, ph, text));
  const status = h("div.mc-status", null, "arion", S("mc-sep", "│"), S("mc-err b", "Full access"), S("mc-sep", "│"), S("mc-brand", "✦ MiniMax-M3"), S("mc-dim", " · "), "Thinking On");
  const tui = h("div.mc", null, log, hint, composer, status);
  const win = appWindow("MiniMax Code · ~/arion", { dark: true }, tui);
  win.classList.add("mc-win");
  Object.assign(win.style, { left: "40px", top: "40px", width: "1020px", height: "780px" });
  st.mount(win);
  await st.tilt({ rx: 14, ry: 20, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1600);
  await st.wait(900);

  const say = async (msg, cps) => {
    await st.zoom({ ...st.at(composer, 0, 0.5), s: 1.25 }, 800);
    ph.remove();
    const car = await st.type(text, msg, { cps });
    await st.press(["↩"], null, 140);
    car?.remove();
    st.hudHide();
    text.replaceChildren();
    composer.querySelector(".mc-field").prepend(ph);
    log.append(appear(h("div.mc-user", null, S("mc-brand", "› "), msg), 380));
  };
  const thought = (t) => h("div.mc-tree", null, S("mc-line", "└ "), S("mc-brand", "• "), S("b", `Thought for ${t}`));
  const called = (tool, result) => {
    const sub = h("div.mc-sub", null, S("mc-line", "  └ "), S("mc-dim", "running…"));
    const el = h("div.mc-call", null, h("div", null, S("mc-line", "└ "), S("mc-ok", "• "), S("b", "Called "), S("mc-brand", tool)), sub);
    return { el, done: () => sub.replaceChildren(S("mc-line", "  └ "), S("mc-ok", "✔ "), result) };
  };
  const answer = (parts) => h("div.mc-ans", null, S("mc-white", "● "), ...parts);

  const T = pick(
    {
      saveMsg: "用 PowerContext 记住：outbox 只负责投递，提炼和召回交给网关",
      savedPrefix: "已存进项目记忆 ",
      savedSuffix: "，之后任何会话都能查到。",
      askMsg: "outbox 具体负责什么？",
      recallText: "outbox 只负责投递，提炼和召回交给网关。",
      recallCitePrefix: "  (周一的约定 · ",
      noteTitle: "找回",
      noteText: "新会话，同一条记录，带引用",
    },
    {
      saveMsg: "Remember in PowerContext: outbox only delivers; extraction and recall belong to the gateway",
      savedPrefix: "Saved to project memory ",
      savedSuffix: " — available in any future session.",
      askMsg: "What does the outbox own?",
      recallText: "The outbox only delivers; extraction and recall belong to the gateway.",
      recallCitePrefix: "  (Mon rule · ",
      noteTitle: "Recalled",
      noteText: "Fresh session, same record, with citation",
    },
  );
  /* Monday: save the convention */
  await say(T.saveMsg, cps(26));
  welcome.classList.add("gone");
  await st.zoom({ ...st.at(log, 0, 0.85), s: 1.25 }, 700);
  log.append(appear(thought("0.6s"), 300));
  await st.wait(500);
  const c1 = called("powercontext.remember_memory", "saved mem_9a07 · rev 1");
  log.append(appear(c1.el, 300));
  await st.wait(1100);
  c1.done();
  await st.wait(400);
  const a1 = answer([]);
  log.append(appear(a1, 300));
  await st.type(a1, T.savedPrefix, { cps: cps(40), caret: false });
  a1.append(S("mc-code", "mem_9a07"), T.savedSuffix);
  await st.wait(1200);

  /* Friday: a fresh session */
  await st.zoom({ ...st.at(composer, 0, 0.5), s: 1.25 }, 700);
  ph.remove();
  const car = await st.type(text, "/new", { cps: 14 });
  await st.press(["↩"], null, 140);
  car?.remove();
  st.hudHide();
  text.replaceChildren();
  composer.querySelector(".mc-field").prepend(ph);
  log.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-24px)" }], { duration: 420, fill: "forwards" });
  await st.wait(430);
  log.replaceChildren(h("div.mc-new", null, S("mc-dim", "New Session · Fri")));
  log.getAnimations().forEach((x) => x.cancel());
  await st.wait(500);

  await say(T.askMsg, cps(20));
  await st.zoom({ ...st.at(log, 0, 0.85), s: 1.25 }, 700);
  log.append(appear(thought("0.4s"), 300));
  await st.wait(400);
  const c2 = called("powercontext.search_memory", "1 match · mem_9a07");
  log.append(appear(c2.el, 300));
  await st.wait(1000);
  c2.done();
  await st.wait(400);
  const a2 = answer([]);
  a2.classList.add("hl");
  log.append(appear(a2, 400));
  await st.type(a2, T.recallText, { cps: cps(34), caret: false });
  a2.append(S("mc-dim", T.recallCitePrefix), S("mc-code", "mem_9a07"), S("mc-dim", ")"));
  st.note(T.noteTitle, T.noteText, "top");
  await st.wait(2600);
  st.noteHide();
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 16 · Magpie: switch the plugin on, then open a request and read its hooks. */
export const magpie = scene({ w: 1240, h: 820, wall: A("pink-motion.jpg"), radius: 26 }, async (st) => {
  const T = pick(
    {
      writeBackLabel: "存回对话",
      writeBackVal: "可选 · 已开启",
      plugSub: "@magpie-community · 请求前补充记忆，回复后按需保存",
      ghostSub: "示例插件",
      cols: ["时间", "客户端", "模型", "记忆", "状态"],
      rows: [
        ["21:05:12", "Codex", "openai", "注入 2 条", "200"],
        ["21:05:31", "Claude Code", "anthropic", "注入 1 条", "200"],
        ["21:06:02", "Gemini CLI", "google", "注入 2 条", "200"],
      ],
      wfUp: "上游模型",
      wfResp: "onResponse · 存回",
      injTitle: "注入的上下文",
      ruleTag: "约束",
      ruleText: " outbox 只负责投递，提炼和召回交给网关",
      decTag: "决定",
      decText: " 记忆门户只做采集端",
      drawerTitle: "请求详情",
      noteTitle: "自动补充",
      noteText: "客户端没装任何记忆工具",
    },
    {
      writeBackLabel: "Write-back",
      writeBackVal: "Optional · On",
      plugSub: "@magpie-community · Inject memory before request, optionally save replies",
      ghostSub: "Example plugin",
      cols: ["Time", "Client", "Provider", "Memory", "Status"],
      rows: [
        ["21:05:12", "Codex", "openai", "2 injected", "200"],
        ["21:05:31", "Claude Code", "anthropic", "1 injected", "200"],
        ["21:06:02", "Gemini CLI", "google", "2 injected", "200"],
      ],
      wfUp: "Upstream model",
      wfResp: "onResponse · save",
      injTitle: "Injected context",
      ruleTag: "Rule",
      ruleText: " Outbox only delivers; extraction and recall belong to the gateway",
      decTag: "Decision",
      decText: " Memory portal is capture-only",
      drawerTitle: "Request details",
      noteTitle: "Auto-injected",
      noteText: "Zero memory plugins installed on the client",
    },
  );
  const nav = ["Agents", "Routing", "Plugins", "Logs"].map((t, i) => h(`span${i === 2 ? ".on" : ""}`, null, icon(["bot", "branch", "layers", "doc"][i], 16), t));
  const page = h("div.mg-page");
  const app = appWindow("Magpie", { cls: "mg", icon: h("img.wico", { src: A("magpie-ink.png"), alt: "" }) }, h("div.mg-wrap", null, h("div.mg-nav", null, nav), page));
  Object.assign(app.style, { left: "30px", top: "30px", width: "1180px", height: "760px" });
  st.mount(app);
  await st.tilt({ rx: 16, ry: -18, s: 0.84, z: -60 }, 0);
  st.tilt({}, 1600);

  /* Plugins */
  const sw = toggle(false);
  const fields = h("div.mg-fields", null, h("div", null, h("span", { text: "Server" }), h("b.mono", { text: "http://127.0.0.1:17429" })), h("div", null, h("span", { text: "Scope" }), h("b", { text: "Arion" })), h("div", null, h("span", { text: T.writeBackLabel }), h("b", { text: T.writeBackVal })));
  fields.style.display = "none";
  const plug = h("div.mg-plugin", null, h("div.ph", null, h("img", { src: A("pc-mark.png"), alt: "" }), h("div", null, h("b", { text: "gateway-powercontext" }), h("span", { text: T.plugSub })), sw), fields);
  page.append(h("div.mg-title", { text: "Plugins" }), plug, h("div.mg-plugin.ghost", null, h("div.ph", null, icon("layers", 22), h("div", null, h("b", { text: "rate-limit-guard" }), h("span", { text: T.ghostSub })), toggle(true))));
  await st.wait(800);
  await st.zoom({ ...st.at(plug, 0.6, 0.5), s: 1.6 }, 1000);
  st.showCursor(st.at(plug, 0.4, 2.2).x, st.at(plug, 0.4, 2.2).y);
  await st.move(st.at(sw, 0.5, 0.5), 900);
  await st.click();
  sw.classList.add("on");
  fields.style.display = "";
  appear(fields, 500);
  await st.wait(1000);
  await st.zoom({ s: 1 }, 800);

  /* Logs */
  const logsNav = nav[3];
  await st.move(st.at(logsNav, 0.5, 0.5), 800);
  await st.click();
  nav.forEach((n) => n.classList.toggle("on", n === logsNav));
  const table = h("div.mg-table", null, h("div.mg-tr.head", null, T.cols.map((t) => h("span", { text: t }))));
  page.replaceChildren(h("div.mg-title", { text: "Logs" }), table);
  st.idle();
  const trs = [];
  for (const r of T.rows) {
    const tr = h("div.mg-tr", null, r.map((t, i) => h(i === 3 ? "span.mem" : "span", { text: t })));
    table.append(appear(tr, 420, "translateY(-14px)"));
    trs.unshift(tr);
    await st.wait(450);
  }
  await st.zoom({ ...st.at(table, 0.5, 0.35), s: 1.4 }, 900);
  const target = table.querySelectorAll(".mg-tr")[1];
  await st.move(st.at(target, 0.3, 0.5), 800);
  await st.click();
  target.classList.add("sel");
  st.idle();
  /* detail drawer with a hook waterfall */
  const W = [
    ["onRequest", "hook", 0, 6],
    ["context/prepare", "pc", 6, 18],
    [T.wfUp, "up", 24, 64],
    [T.wfResp, "hook", 88, 8],
  ];
  const bars = W.map(([n, cls, x, w]) => h("div.wf-row", null, h("span", { text: n }), h("div.wf-track", null, h(`i.${cls}`, { style: { left: `${x}%`, width: `${w}%` } }))));
  const inj = h("div.mg-inject", null, h("b", { text: T.injTitle }), h("div", null, h("span.chip.blue", { text: T.ruleTag }), T.ruleText), h("div", null, h("span.chip.blue", { text: T.decTag }), T.decText));
  const drawer = h("div.mg-drawer", null, h("div.mg-dh", null, h("b", { text: T.drawerTitle }), h("span.chip", { text: "Claude Code · anthropic" })), h("div.wf", null, bars), inj);
  page.append(drawer);
  drawer.animate([{ transform: "translateX(110%)" }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)" });
  await st.zoom({ ...st.at(drawer, 0.5, 0.42), s: 1.5 }, 1000);
  for (const b of bars) {
    const i = b.querySelector("i");
    i.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 520, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)", fill: "backwards" });
    await st.wait(380);
  }
  await st.zoom({ ...st.at(inj, 0.5, 0.5), s: 1.85 }, 900);
  inj.classList.add("hl");
  st.note(T.noteTitle, T.noteText, "top");
  await st.wait(2400);
  st.noteHide();
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 17 · Arion: hold the key, speak, release; the note lands in the editor and in memory. */
export const arion = scene({ w: 1200, h: 820, wall: A("field.jpg"), radius: 26 }, async (st) => {
  const en = isEn();
  const T = pick(
    {
      docTitle: "记忆门户 · 周三",
      li1: "outbox 重试测试已补",
      li2: "Nowledge 适配器排在下周",
      appTitle: "备忘录",
      menuItems: ["文件", "编辑", "格式", "窗口"],
      clock: "周三 10:24",
      hotkey: "右 ⌥",
      holdNote: "按住说话",
      say: ["记住一条约束", "记住一条约束，录音", "记住一条约束，录音永远先开麦", "记住一条约束，录音永远先开麦，网关和推理都排在后面"],
      polishing: "整理中…",
      inserted: "已插入",
      finalLine: "录音永远先开麦，网关和推理都排在后面。",
      toastTitle: "已存入记忆",
      toastSub: "脱敏后转发到 PowerContext",
      mbHead: "记忆门户",
      mbConn: "已连接 PowerContext",
      mbMic: "听写",
      mbSel: "选中文字",
      mbClip: "剪贴板",
      mbSet: "打开设置…",
    },
    {
      docTitle: "Memory Portal · Wed",
      li1: "Outbox retry tests added",
      li2: "Nowledge adapter scheduled next week",
      appTitle: "Notes",
      menuItems: ["File", "Edit", "Format", "Window"],
      clock: "Wed 10:24",
      hotkey: "Right ⌥",
      holdNote: "Hold to speak",
      say: ["Remember a rule", "Remember a rule, recording", "Remember a rule, recording always starts first", "Remember a rule, recording always starts first — gateway and inference wait"],
      polishing: "Polishing…",
      inserted: "Inserted",
      finalLine: "Recording always starts first; gateway and inference wait.",
      toastTitle: "Saved to memory",
      toastSub: "Redacted and forwarded to PowerContext",
      mbHead: "Memory Portal",
      mbConn: "Connected to PowerContext",
      mbMic: "Dictation",
      mbSel: "Selected text",
      mbClip: "Clipboard",
      mbSet: "Open Settings…",
    },
  );
  const doc = h("div.editor", null, h("h4", { text: T.docTitle }), h("div.li", { text: T.li1 }), h("div.li", { text: T.li2 }));
  const ins = h("div.li.ins");
  doc.append(ins);
  const notes = appWindow(T.appTitle, { cls: "notes" }, doc);
  Object.assign(notes.style, { left: "150px", top: "90px", width: "900px", height: "520px" });
  const arionIcon = h("span.mb-arion", { html: '<i></i><i></i><i></i><i></i>' });
  const mb = menubar(T.appTitle, T.menuItems, T.clock);
  mb.insertBefore(arionIcon, mb.lastChild);
  const bars = h("span.bars", null, [6, 12, 18, 10, 22, 14, 8, 16, 11, 7].map((v, i) => h("i", { style: { "--h": `${v}px`, animationDelay: `${i * 55}ms` } })));
  const draft = h("span.draft", null, h("bdi"));
  const pill = h("div.pill", { style: { left: "50%", top: "690px", width: "150px", transform: "translateX(-50%) translateY(30px)", opacity: "0" } }, h("span.rec"), bars, draft);
  st.mount(mb, notes, pill);
  await st.tilt({ rx: 14, ry: -18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1600);
  await st.wait(600);
  st.showCursor(900, 700);
  await st.move(st.at(ins, 0.05, 0.5), 900);
  await st.click();
  ins.append(h("span.stg-caret.blink"));
  st.idle();
  await st.zoom({ x: 600, y: 520, s: 1.35 }, 900);
  const [key] = st.hudShow([T.hotkey], T.holdNote);
  key.classList.add("down");
  pill.style.opacity = "1";
  pill.style.transform = "translateX(-50%)";
  for (const t of T.say) {
    draft.firstChild.textContent = t;
    pill.style.width = `${Math.min(150 + t.length * (en ? 10.5 : 18), en ? 780 : 720)}px`;
    await st.wait(720);
  }
  key.classList.remove("down");
  st.hudHide();
  pill.classList.add("done");
  draft.firstChild.textContent = T.polishing;
  pill.style.width = "170px";
  await st.wait(800);
  ins.querySelector(".stg-caret")?.remove();
  ins.textContent = T.finalLine;
  ins.classList.add("fresh");
  appear(ins, 500, "translateY(6px)");
  draft.firstChild.textContent = T.inserted;
  pill.style.width = "140px";
  await st.zoom({ ...st.at(ins, 0.45, 0.5), s: 1.8 }, 900);
  await st.wait(700);
  pill.style.opacity = "0";
  const toast = h("div.toast", { style: { right: "26px", top: "48px" } }, h("img", { src: A("arion-256.png"), alt: "" }), h("div", null, h("b", { text: T.toastTitle }), h("span", { text: T.toastSub })));
  st.lay(appear(toast, 600, "translateX(40px)"));
  await st.zoom({ s: 1 }, 1000);
  await st.wait(400);
  vanish(toast, 300);
  await st.zoom({ ...st.at(arionIcon, 0.2, 2.5), s: 1.7 }, 900);
  st.showCursor(st.at(arionIcon, 0, 6).x, st.at(arionIcon, 0, 6).y);
  await st.move(st.at(arionIcon, 0.5, 0.5), 700);
  await st.click();
  const menu = h("div.mb-menu", null,
    h("div.mi.head", null, h("b", { text: T.mbHead }), h("span.chip.green", { text: T.mbConn })),
    h("div.mi", null, icon("mic", 16), T.mbMic, toggle(true)),
    h("div.mi", null, icon("cursorText", 16), T.mbSel, toggle(true)),
    h("div.mi", null, icon("clip", 16), T.mbClip, toggle(false)),
    h("div.mi.sep"),
    h("div.mi", null, icon("gear", 16), T.mbSet),
  );
  const ia = st.at(arionIcon, 0.5, 1);
  Object.assign(menu.style, { left: `${ia.x - 250}px`, top: `${ia.y + 10}px` });
  st.lay(appear(menu, 420, "translateY(-8px) scale(0.97)"));
  st.idle();
  await st.wait(2600);
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 18 · one long take: morning dictation, memory, evening recall through Magpie. */
export const relay = scene({ w: 1840, h: 900, wall: A("dark-bloom.jpg"), radius: 28 }, async (st) => {
  const T = pick(
    {
      docTitle: "记忆门户",
      li1: "outbox 重试已补",
      notesTitle: "备忘录",
      existingMem: "记忆门户只做采集端",
      decTag: "决定",
      codexTitle: "codex · ~/arion · 经 Magpie",
      hotkey: "右 ⌥",
      say: ["投递失败", "投递失败按指数退避重试", "投递失败按指数退避重试，上限一小时"],
      finalLine: "投递失败按指数退避重试，上限一小时。",
      freshTitle: "投递失败按指数退避重试，上限一小时",
      ruleTag: "约束",
      srcChip: "来源 · Arion 听写",
      codexPrompt: "给 outbox 的投递加上重试。",
      magpieBadge: "Magpie · 已注入 2 条记忆",
      codexAnswer: "按已有约束：指数退避，上限一小时；outbox 只投递。",
      noteTitle: "跨工具延续",
      noteText: "早上说的一句话，晚上的 Agent 已经知道",
    },
    {
      docTitle: "Memory Portal",
      li1: "Outbox retry tests added",
      notesTitle: "Notes",
      existingMem: "Memory portal is capture-only",
      decTag: "Decision",
      codexTitle: "codex · ~/arion · via Magpie",
      hotkey: "Right ⌥",
      say: ["Retry failed deliveries", "Retry failed deliveries with exponential backoff", "Retry failed deliveries with exponential backoff, max 1h"],
      finalLine: "Retry failed deliveries with exponential backoff, max 1h.",
      freshTitle: "Retry failed deliveries with exponential backoff, max 1h",
      ruleTag: "Rule",
      srcChip: "Source · Arion dictation",
      codexPrompt: "Add retries to outbox delivery.",
      magpieBadge: "Magpie · 2 memories injected",
      codexAnswer: "Per existing rules: exponential backoff, capped at 1h; outbox handles delivery only.",
      noteTitle: "Cross-tool continuity",
      noteText: "What you said in the morning is already known to your agent tonight",
    },
  );
  st.desk.style.background = "radial-gradient(130% 100% at 20% 0%, #f6f4ef, #dedad1)";
  const clock = h("div.relay-clock", null, icon("clock", 20), h("b", { text: "10:24" }));
  /* zone 1: notes + pill */
  const n1 = h("div.editor", null, h("h4", { text: T.docTitle }), h("div.li", { text: T.li1 }), h("div.li.ins"));
  const notes = appWindow(T.notesTitle, {}, n1);
  Object.assign(notes.style, { left: "40px", top: "120px", width: "560px", height: "420px" });
  const pill = h("div.pill", { style: { left: "60px", top: "590px", width: "520px" } }, h("span.rec"), h("span.bars", null, [8, 14, 20, 12, 18, 9].map((v, i) => h("i", { style: { "--h": `${v}px`, animationDelay: `${i * 70}ms` } }))), h("span.draft", null, h("bdi", { text: "" })));
  pill.style.opacity = "0";
  /* zone 2: dashboard */
  const list = h("div.memlist");
  const dash = appWindow("", { cls: "browser" }, h("div.dash", null, h("div.side", null, h("div.brand", null, h("img", { src: A("pc-mark.png"), alt: "", style: { width: "22px" } }), "PowerContext"), h("span.on", null, icon("layers", 16), "Memory"), h("span", null, icon("doc", 16), "Source")), h("div.main", null, h("div.scopebar", null, h("span.chip.dark", { text: "Scope · Arion" })), list)));
  dash.querySelector(".mw-bar").append(h("div.url", null, icon("lock", 13), "127.0.0.1:17429/memory"));
  Object.assign(dash.style, { left: "650px", top: "140px", width: "560px", height: "460px" });
  list.append(h("div.mem", null, h("div.t", { text: T.existingMem }), h("div.meta", null, h("span.chip", { text: T.decTag }), h("span.chip", { text: "rev 1" }))));
  /* zone 3: codex through magpie */
  const tb = h("div.term.flow");
  const codex = appWindow(T.codexTitle, { dark: true }, tb);
  Object.assign(codex.style, { left: "1260px", top: "120px", width: "540px", height: "520px" });
  st.mount(notes, dash, codex, pill, clock);
  await st.tilt({ rx: 18, ry: -14, s: 0.86, z: -80 }, 0);
  st.tilt({}, 1600);
  await st.wait(700);
  /* morning */
  await st.zoom({ x: 330, y: 420, s: 1.7 }, 1100);
  const [key] = st.hudShow([T.hotkey]);
  key.classList.add("down");
  pill.style.opacity = "1";
  const bdi = pill.querySelector("bdi");
  for (const t of T.say) {
    bdi.textContent = t;
    await st.wait(700);
  }
  key.classList.remove("down");
  st.hudHide();
  pill.style.opacity = "0";
  const ins = n1.querySelector(".ins");
  ins.textContent = T.finalLine;
  ins.classList.add("fresh");
  appear(ins, 500);
  await st.wait(700);
  /* into memory */
  await st.zoom({ x: 930, y: 380, s: 1.6 }, 1300);
  const fresh = h("div.mem.hl", null, h("div.t", { text: T.freshTitle }), h("div.meta", null, h("span.chip.blue", { text: T.ruleTag }), h("span.chip", { text: T.srcChip }), h("span.chip", { text: "rev 1" })));
  list.prepend(appear(fresh, 700, "translateY(-20px)"));
  await st.wait(1600);
  /* evening */
  const b = clock.querySelector("b");
  await st.run(900, (p) => {
    const m = Math.round(lerp(10 * 60 + 24, 21 * 60 + 5, ease.inOut(p)));
    b.textContent = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  });
  await st.zoom({ x: 1530, y: 380, s: 1.65 }, 1300);
  const r = row(">");
  tb.append(r);
  const car = await st.type(r.lastChild, T.codexPrompt, { cps: cps(24) });
  await st.press(["↩"]);
  car?.remove();
  st.hudHide();
  const badge = h("div.tool.done", null, h("span.ld"), h("span", { text: T.magpieBadge }));
  tb.append(appear(badge));
  await st.wait(800);
  const ans = row("⏺", "", "hl");
  tb.append(appear(ans, 600));
  await st.type(ans.lastChild, T.codexAnswer, { cps: cps(34), caret: false });
  st.note(T.noteTitle, T.noteText, "top");
  await st.wait(2400);
  st.noteHide();
  await st.zoom({ s: 1 }, 1200);
});
