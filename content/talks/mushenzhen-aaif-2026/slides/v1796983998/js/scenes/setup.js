import { h, icon, appWindow, appear, vanish, ease, lerp } from "../stage.js";
import { scene, A, pick, cps } from "./util.js";

const line = (ps, text, cls = "") => h(`div.row${cls ? "." + cls : ""}`, null, h(`span.ps${ps === "$" ? ".y" : ""}`, { text: ps }), h("span", text ? { text } : null));
const out = (text, cls = "") => h(`div.out${cls ? "." + cls : ""}`, { text });

/** A dark terminal window that keeps its newest line in view. */
function terminal(title, box) {
  const body = h("div.term.flow");
  const win = appWindow(title, { dark: true }, body);
  Object.assign(win.style, box);
  return { win, body };
}

async function typeCmd(st, body, cmd, { cps = 30 } = {}) {
  const r = line("$", "");
  body.append(r);
  const car = await st.type(r.lastChild, cmd, { cps });
  await st.press(["↩"]);
  car?.remove();
  st.wait(240).then(() => st.hudHide());
  return r;
}

/* Slide 7 · the case: one week, three agents, one decision. */
export const caseWeek = scene({ w: 1664, h: 660, frame: false }, async (st) => {
  const T = pick(
    {
      days: [
        { day: "周一 · Claude Code", tool: "claude-code.svg", me: "记忆门户只做采集端，长期记忆交给 PowerContext。", ai: "好，这条约束记下了。", ok: true },
        { day: "周三 · Codex", tool: "codex.svg", me: "给记忆门户加投递 outbox。", ai: "先在 Arion 里建一个长期记忆库吧。", fixed: "按周一的约束，outbox 只投递，提炼交给网关。" },
        { day: "周五 · MiniMax Code", tool: "minimax.svg", me: "补一下投递重试的测试。", ai: "我需要先了解这个项目的架构。", fixed: "按已有决定：Arion 采集，PowerContext 存储与检索。测试覆盖重试与幂等。" },
      ],
      noMemTitle: "没有记忆",
      noMemText: "每换一个 Agent，就要重新交代一遍",
      cite: "PowerContext · 周一的决定",
      withMemTitle: "有记忆",
      withMemText: "同一个 Scope，三个 Agent 接着干",
    },
    {
      days: [
        { day: "Mon · Claude Code", tool: "claude-code.svg", me: "The memory portal is capture-only. Long-term memory lives in PowerContext.", ai: "Got it. I'll remember that rule.", ok: true },
        { day: "Wed · Codex", tool: "codex.svg", me: "Add a delivery outbox to the memory portal.", ai: "Let's start by building a long-term memory store inside Arion.", fixed: "Per Monday's rule, the outbox only delivers; extraction belongs to the gateway." },
        { day: "Fri · MiniMax Code", tool: "minimax.svg", me: "Add tests for delivery retries.", ai: "I need to understand this project's architecture first.", fixed: "Per existing decision: Arion captures; PowerContext stores and recalls. Tests cover retries and idempotency." },
      ],
      noMemTitle: "No memory",
      noMemText: "Switch agents, and you have to explain everything all over again",
      cite: "PowerContext · Monday's decision",
      withMemTitle: "With memory",
      withMemText: "One Scope, three agents picking up right where the last left off",
    },
  );
  const space = h("div.flow3d");
  const rail = h("div.rail", {
    html: '<svg viewBox="0 0 1664 660" width="1664" height="660"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#59a0ff"/><stop offset="1" stop-color="#59a0ff"/></linearGradient></defs><path d="M327 452 C 327 560 690 600 752 600" fill="none" stroke="url(#rg)" stroke-width="4" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/><path d="M832 452 L 832 572" fill="none" stroke="#59a0ff" stroke-width="4" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/><path d="M1337 452 C 1337 560 974 600 912 600" fill="none" stroke="url(#rg)" stroke-width="4" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>',
  });
  const hub = h("div.railhub", null, h("img", { src: A("pc-mark.png"), alt: "" }), h("b", { text: "PowerContext" }), h("span", { text: "Scope · Arion" }));
  const DAYS = T.days;
  const wins = DAYS.map((d) => {
    const ai = h("div.ai", null, h("span", { text: d.ai }));
    const thread = h("div.thread", null, h("div.me", { text: d.me }), ai);
    const w = appWindow(d.day, { cls: "cf", icon: h("img.wico", { src: A(d.tool), alt: "" }) }, h("div.agent.small", null, thread));
    w._ai = ai;
    space.append(w);
    return w;
  });
  st.mount(rail, space, hub);
  st.card.style.top = "-64px";
  const cards = wins.map((el, i) => ({ el, a: i - 1, y: 500, o: 0 }));
  const place = () =>
    cards.forEach((c) => {
      const x = c.a * 560;
      const z = -Math.abs(c.a) * 260;
      const ry = -c.a * 32;
      c.el.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${c.y}px, ${z}px) rotateY(${ry}deg)`;
      c.el.style.opacity = c.o;
      c.el.style.zIndex = String(10 - Math.round(Math.abs(c.a) * 3));
    });
  /* windows rise into a coverflow */
  await st.run(1300, (p) => {
    cards.forEach((c, i) => {
      const q = Math.min(1, Math.max(0, (p - i * 0.12) / 0.7));
      c.y = lerp(500, 0, ease.outQuint(q));
      c.o = q;
    });
    place();
  });
  const focus = async (idx, dur = 900) => {
    const from = cards.map((c) => c.a);
    await st.run(dur, (p) => {
      const e = ease.inOut(p);
      cards.forEach((c, i) => (c.a = lerp(from[i], i - idx, e)));
      place();
    });
  };
  await focus(0);
  await st.wait(1300);
  await focus(1);
  wins[1]._ai.classList.add("bad");
  await st.wait(1300);
  await focus(2);
  wins[2]._ai.classList.add("dim");
  st.note(T.noMemTitle, T.noMemText, "top");
  await st.wait(1800);
  st.noteHide();
  /* the same week with PowerContext: one rail under every session */
  await focus(1, 1000);
  const from = cards.map((c) => c.a);
  await st.run(1100, (p) => {
    const e = ease.inOut(p);
    cards.forEach((c, i) => {
      c.a = lerp(from[i], (i - 1) * 0.98, e);
    });
    cards.forEach((c) => {
      const x = c.a * 560;
      c.el.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${-40 * e}px, 0px) rotateY(${-c.a * 32 * (1 - e)}deg) scale(${lerp(1, 0.92, e)})`;
    });
  });
  hub.classList.add("on");
  const railPaths = [...rail.querySelectorAll("path")];
  await st.run(1000, (p) => railPaths.forEach((path) => path.setAttribute("stroke-dashoffset", String(1 - ease.inOut(p)))));
  for (const i of [1, 2]) {
    const ai = wins[i]._ai;
    ai.classList.remove("bad", "dim");
    ai.replaceChildren(h("span.cite", null, icon("link", 14), T.cite), h("span", { text: DAYS[i].fixed }));
    appear(ai, 600);
    await st.wait(500);
  }
  st.note(T.withMemTitle, T.withMemText, "top");
});

/* Slide 8 · step 1: install, configure, start. */
export const setupInstall = scene({ w: 1080, h: 860, wall: A("bw-swirl.jpg"), radius: 26 }, async (st) => {
  const T = pick(
    {
      detect: "→ 检测环境 · macOS arm64",
      installCli: "→ 安装 powercontext CLI 与运行时",
      installed: "✓ powercontext 1.6.2 已安装",
      initCmd: "powercontext config init --language zh --output .env",
      wizTitle: "PowerContext 配置向导",
      qStorage: ["存储", ["SQLite（直接开始）", "seekdb（嵌入式）", "OceanBase"]],
      qDeploy: ["使用场景", ["只在当前机器", "跨机器部署"]],
      qMem: ["记忆能力", ["基础记忆模式", "完整记忆能力"]],
      qAgent: ["Agent", ["Codex", "Claude Code", "MiniMax Code"], "可继续添加"],
      saved: "✓ 已写入 .env 与 .env.next-steps.md",
      service: "✓ 个人后台服务已注册，关掉终端也在运行",
      noteTitle: "第 1 步",
      noteText: "Server 跑起来了，Dashboard 也能打开",
    },
    {
      detect: "→ Detecting platform · macOS arm64",
      installCli: "→ Installing powercontext CLI and runtime",
      installed: "✓ powercontext 1.6.2 installed",
      initCmd: "powercontext config init --language en --output .env",
      wizTitle: "PowerContext Setup Wizard",
      qStorage: ["Storage", ["SQLite (quick start)", "seekdb (embedded)", "OceanBase"]],
      qDeploy: ["Deployment", ["This machine only", "Multi-machine"]],
      qMem: ["Memory mode", ["Basic memory", "Full memory"]],
      qAgent: ["Agent", ["Codex", "Claude Code", "MiniMax Code"], "more can be added later"],
      saved: "✓ Wrote .env and .env.next-steps.md",
      service: "✓ Background service registered; keeps running after terminal closes",
      noteTitle: "Step 1",
      noteText: "Server is up and the Dashboard is ready",
    },
  );
  st.desk.style.background = "radial-gradient(120% 90% at 30% 0%, #2a2724, #121110)";
  const { win, body } = terminal("~/arion-memory · zsh", { left: "34px", top: "34px", width: "1012px", height: "792px" });
  st.mount(win);
  await st.tilt({ rx: 14, ry: -18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1600);
  await st.wait(600);

  await typeCmd(st, body, "curl -fsSL https://powercontext.oceanbase.io/install.sh | bash");
  await st.print(body, [out(T.detect, "dim"), out(T.installCli, "dim")], 360);
  const ok1 = out(T.installed, "ok");
  await st.print(body, [ok1], 300);

  await typeCmd(st, body, T.initCmd);
  const wiz = h("div.wiz", null, h("div.wh", null, icon("gear", 18), T.wizTitle));
  body.append(appear(wiz));
  await st.zoom({ ...st.at(wiz, 0.5, 0.2), s: 1.15 }, 800);

  const ask = async (q, options, pickIdx, hint) => {
    const opts = options.map((o, i) => h(`div.choice${i === 0 ? ".on" : ""}`, { text: o }));
    const block = h("div.q", null, h("div.qq", null, h("b", { text: q }), hint ? h("span.dim", { text: hint }) : null), opts);
    wiz.append(appear(block, 380));
    await st.zoom({ ...st.at(block, 0.5, 0.5), s: 1.2 }, 650);
    for (let i = 1; i <= pickIdx; i++) {
      await st.press(["↓"], null, 120);
      opts.forEach((o, j) => o.classList.toggle("on", j === i));
      await st.wait(220);
    }
    await st.press(["↩"], null, 140);
    st.hudHide();
    opts.forEach((o, j) => {
      if (j !== pickIdx) o.remove();
    });
    opts[pickIdx].classList.add("picked");
    block.classList.add("done");
    await st.wait(260);
  };
  await ask(T.qStorage[0], T.qStorage[1], 0);
  await ask(T.qDeploy[0], T.qDeploy[1], 0);
  await ask(T.qMem[0], T.qMem[1], 1, "Generation + Embedding");
  await ask(T.qAgent[0], T.qAgent[1], 0, T.qAgent[2]);
  const saved = out(T.saved, "ok");
  await st.print(body, [saved], 400);
  await st.zoom({ s: 1 }, 900);

  await typeCmd(st, body, "powercontext service install --env-file .env");
  await st.print(body, [out(T.service, "ok")], 500);
  await typeCmd(st, body, "powercontext ready");
  const ready = h("div.readyline", null, h("span.ok", { text: "● ready" }), h("span.dim", { text: "http://127.0.0.1:17429" }));
  body.append(appear(ready, 500));
  await st.zoom({ ...st.at(ready, 0.5, 0.5), s: 1.35 }, 1000);
  st.note(T.noteTitle, T.noteText, "top");
  await st.wait(2600);
  st.noteHide();
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 9 · step 2: a Scope for the project, plugins for the agents, trust the hooks. */
export const setupConnect = scene({ w: 1200, h: 860, wall: A("telo.jpg"), radius: 26 }, async (st) => {
  const T = pick(
    {
      plugin: "✓ 插件   powercontext-project-context",
      hooksOut: "✓ Hook   SessionStart · UserPromptSubmit · PreToolUse",
      mcpOut: "✓ MCP    powercontext",
      nativeOut: "✓ 原生插件   Skill + Streamable HTTP MCP",
      hooksList: [
        ["SessionStart", "解析会话 Scope"],
        ["UserPromptSubmit", "准备上下文，采集输入"],
        ["PreToolUse", "工具调用前检查"],
      ],
      pending: "待信任",
      trustBtn: "信任 PowerContext Hook",
      trusted: "已信任",
      trustHead: "PowerContext 插件请求信任",
      noteTitle: "第 2 步",
      noteText: "Scope 建好，Agent 接上，Hook 已信任",
    },
    {
      plugin: "✓ Plugin  powercontext-project-context",
      hooksOut: "✓ Hooks   SessionStart · UserPromptSubmit · PreToolUse",
      mcpOut: "✓ MCP     powercontext",
      nativeOut: "✓ Native plugin  Skill + Streamable HTTP MCP",
      hooksList: [
        ["SessionStart", "Resolve session Scope"],
        ["UserPromptSubmit", "Prepare context, capture input"],
        ["PreToolUse", "Check before tool calls"],
      ],
      pending: "Pending",
      trustBtn: "Trust PowerContext Hooks",
      trusted: "Trusted",
      trustHead: "PowerContext plugin requests trust",
      noteTitle: "Step 2",
      noteText: "Scope created, agents connected, hooks trusted",
    },
  );
  st.desk.style.background = "radial-gradient(120% 90% at 30% 0%, #2a2724, #121110)";
  st.desk.style.perspective = "1800px";
  const { win, body } = terminal("~/arion-memory · zsh", { left: "30px", top: "30px", width: "760px", height: "800px" });
  st.mount(win);
  await st.tilt({ rx: 12, ry: 18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1500);
  await st.wait(500);
  await st.zoom({ x: 410, y: 260, s: 1.35 }, 900);

  await typeCmd(st, body, 'powercontext scope create --title "Arion"');
  const sid = h("div.out", null, h("span.dim", { text: "scope_id  " }), h("span.blue", { text: "arion-2c8f…" }));
  await st.print(body, [sid], 400);
  await typeCmd(st, body, "powercontext setup codex --env-file .env");
  await st.print(body, [out(T.plugin, "ok"), out(T.hooksOut, "ok"), out(T.mcpOut, "ok")], 320);
  await st.zoom({ x: 410, y: 520, s: 1.3 }, 800);
  await typeCmd(st, body, "powercontext setup minimax");
  await st.print(body, [out(T.nativeOut, "ok")], 360);
  await typeCmd(st, body, "powercontext doctor codex");
  const docs = h("div.doctor", null, ["package", "native", "server_readiness", "server_access"].map((k) => h("span", null, h("i.okd"), k)));
  body.append(appear(docs, 500));
  await st.wait(900);
  await st.zoom({ s: 1 }, 900);

  /* Codex opens; the first session asks to trust the hooks */
  const hooks = h("div.hooks");
  const codex = appWindow("codex · ~/arion", { dark: true }, h("div.term", null, h("div.row", null, h("span.ps", { text: ">" }), h("span", { text: "/hooks" })), hooks));
  Object.assign(codex.style, { left: "560px", top: "200px", width: "610px", height: "560px" });
  st.lay(appear(codex, 800, "translateX(120px) rotateY(-24deg) scale(0.92)"));
  const rows = T.hooksList.map(([n, d]) => h("div.hk", null, h("div", null, h("b", { text: n }), h("span", { text: d })), h("span.st", { text: T.pending })));
  const trust = h("span.btn.blue", { text: T.trustBtn });
  hooks.append(h("div.hkh", { text: T.trustHead }), ...rows, h("div.hkb", null, trust));
  await st.wait(700);
  await st.zoom({ ...st.at(codex, 0.5, 0.55), s: 1.55 }, 1000);
  st.showCursor(st.at(codex, 0.9, 0.95).x, st.at(codex, 0.9, 0.95).y);
  await st.move(st.at(trust, 0.5, 0.5), 900);
  await st.wait(150);
  await st.click();
  trust.textContent = T.trusted;
  trust.classList.remove("blue");
  for (const r of rows) {
    const s = r.querySelector(".st");
    s.textContent = T.trusted;
    s.classList.add("on");
    appear(s, 360);
    await st.wait(180);
  }
  st.idle();
  st.note(T.noteTitle, T.noteText, "top");
  await st.wait(2400);
  st.noteHide();
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 10 · step 3: say it once in Codex, see it in the Dashboard, find it on Friday in MiniMax Code, hand off. */
export const setupUse = scene({ w: 1840, h: 1000, wall: A("reeded-wave.jpg"), radius: 28 }, async (st) => {
  const T = pick(
    {
      askPh: "向 Codex 提问",
      overview: "概览",
      mmTitle: "mcode · ~/arion · 周五",
      initQ: "看一下 ADR 051，记忆门户负责哪些事？",
      initA: "记忆门户负责采集、脱敏、加密保存和转发；整理、合并和检索都交给网关。PowerContext 是第一个适配器。",
      mmLoaded: "MiniMax Code · plugin powercontext 已加载",
      mem1: "投递失败按指数退避重试，上限一小时",
      mem2: "密钥类内容在入库前脱敏",
      ruleTag: "约束",
      savePrompt: "把这条决定保存到 PowerContext：Arion 的记忆门户只做采集端，长期记忆交给网关。返回引用。",
      savedReply: "已保存到 Scope · Arion。",
      freshTitle: "Arion 的记忆门户只做采集端，长期记忆交给网关",
      decisionTag: "决定",
      srcLine: "Source · Codex 会话 · 周一 23:41 · “把这条决定保存到 PowerContext…”",
      traceTitle: "可追溯",
      traceText: "每条记忆都指回原始对话和具体 revision",
      friTitle: "周五",
      friText: "换 MiniMax Code，新会话",
      searchPrompt: "从 PowerContext 找回记忆门户的架构决定，带上引用。",
      foundText: "Arion 的记忆门户只做采集端，长期记忆交给网关  [mem_4c1e · rev 1]",
      handoffPrompt: "交接当前工作",
      handoffDetail: "已验证：outbox 重试测试通过 · 下一步：接 Nowledge 适配器",
      stepTitle: "第 3 步",
      stepText: "说一句就记住，换工具也能接着干",
    },
    {
      askPh: "Ask Codex anything",
      overview: "Overview",
      mmTitle: "mcode · ~/arion · Fri",
      initQ: "Check ADR 051 — what does the memory portal own?",
      initA: "The memory portal owns capture, redaction, encrypted local storage, and forwarding. Extraction, merging, and search belong to the gateway. PowerContext is the first adapter.",
      mmLoaded: "MiniMax Code · plugin powercontext loaded",
      mem1: "Retry failed deliveries with exponential backoff, capped at 1 hour",
      mem2: "Redact secrets before writing to local storage",
      ruleTag: "Rule",
      savePrompt: "Save this decision to PowerContext: Arion's memory portal is capture-only; long-term memory lives in the gateway. Return the reference.",
      savedReply: "Saved to Scope · Arion.",
      freshTitle: "Arion's memory portal is capture-only; long-term memory lives in the gateway",
      decisionTag: "Decision",
      srcLine: 'Source · Codex session · Mon 23:41 · "Save this decision to PowerContext…"',
      traceTitle: "Traceable",
      traceText: "Every memory links back to the original session and revision",
      friTitle: "Friday",
      friText: "Switch to MiniMax Code, fresh session",
      searchPrompt: "Look up the memory portal architecture decision in PowerContext with its reference.",
      foundText: "Arion's memory portal is capture-only; long-term memory lives in the gateway  [mem_4c1e · rev 1]",
      handoffPrompt: "Hand off current work",
      handoffDetail: "Verified: outbox retry tests pass · Next: Nowledge adapter",
      stepTitle: "Step 3",
      stepText: "Say it once to save it; pick up cleanly in any tool",
    },
  );
  st.desk.style.background = "radial-gradient(130% 100% at 20% 0%, #f6f4ef, #dedad1)";
  /* Codex (light agent pane) */
  const thread = h("div.thread");
  const composer = h("div.composer", null, h("span.ph", { text: T.askPh }));
  const codex = appWindow("Codex · arion", { cls: "", icon: h("img.wico", { src: A("codex.svg"), alt: "" }) }, h("div.agent", null, h("span.badge", null, icon("layers", 14), "Scope · Arion"), thread, composer));
  Object.assign(codex.style, { left: "40px", top: "60px", width: "760px", height: "880px" });
  /* Dashboard */
  const memList = h("div.memlist");
  const dash = appWindow("", { cls: "browser" }, h("div.dash", null,
    h("div.side", null, h("div.brand", null, h("img", { src: A("pc-mark.png"), alt: "", style: { width: "22px" } }), "PowerContext"), h("span", null, icon("home", 16), T.overview), h("span", null, icon("doc", 16), "Source"), h("span.on", null, icon("layers", 16), "Memory"), h("span", null, icon("arrow", 16), "Handoff"), h("span", null, icon("spark", 16), "Topic Memory")),
    h("div.main", null, h("div.scopebar", null, h("span.chip.dark", { text: "Scope · Arion" }), h("span", { text: "Memory" })), memList),
  ));
  dash.querySelector(".mw-bar").append(h("div.url", null, icon("lock", 13), "127.0.0.1:17429/memory"));
  Object.assign(dash.style, { left: "840px", top: "60px", width: "960px", height: "520px" });
  /* MiniMax Code terminal */
  const mmBody = h("div.term.flow");
  const mm = appWindow(T.mmTitle, { dark: true, icon: h("img.wico", { src: A("minimax.svg"), alt: "" }) }, mmBody);
  Object.assign(mm.style, { left: "840px", top: "610px", width: "960px", height: "330px" });
  thread.append(
    h("div.me", { text: T.initQ }),
    h("div.ai", null, h("span", { text: T.initA })),
  );
  mmBody.append(
    h("div.out.dim", { text: T.mmLoaded }),
    h("div.out.dim", { text: "Skill · powercontext-project-context" }),
  );
  memList.append(
    h("div.mem", null, h("div.t", { text: T.mem1 }), h("div.meta", null, h("span.chip", { text: T.ruleTag }), h("span.chip", { text: "rev 2" }))),
    h("div.mem", null, h("div.t", { text: T.mem2 }), h("div.meta", null, h("span.chip", { text: T.ruleTag }), h("span.chip", { text: "rev 1" }))),
  );
  st.mount(codex, dash, mm);
  await st.tilt({ rx: 16, ry: -16, s: 0.84, z: -80 }, 0);
  st.tilt({}, 1700);
  await st.wait(700);

  /* Monday in Codex */
  await st.zoom({ ...st.at(codex, 0.5, 0.75), s: 1.6 }, 1100);
  st.showCursor(st.at(codex, 0.8, 0.5).x, st.at(codex, 0.8, 0.5).y);
  await st.move(st.at(composer, 0.3, 0.5), 800);
  await st.click();
  composer.classList.add("focus");
  composer.replaceChildren();
  st.idle();
  const car = await st.type(composer, T.savePrompt, { cps: cps(30) });
  await st.press(["↩"]);
  st.wait(200).then(() => st.hudHide());
  car?.remove();
  const sent = h("div.me", { text: composer.textContent });
  composer.replaceChildren(h("span.ph", { text: T.askPh }));
  composer.classList.remove("focus");
  thread.append(appear(sent, 500, "translateY(30px)"));
  const call = h("div.call", null, h("span.ld"), "powercontext · remember_memory");
  const ai = h("div.ai", null, call);
  thread.append(appear(ai));
  await st.wait(1200);
  call.classList.add("done");
  const reply = h("span");
  ai.append(reply);
  await st.type(reply, T.savedReply, { cps: cps(40), caret: false });
  const cite = h("span.cite", null, icon("link", 13), "mem_4c1e · rev 1");
  ai.append(appear(cite));
  await st.zoom({ ...st.at(ai, 0.4, 0.5), s: 2 }, 900);
  await st.wait(900);

  /* the Dashboard picks it up, with its Source */
  await st.zoom({ ...st.at(dash, 0.55, 0.5), s: 1.55 }, 1300);
  const fresh = h("div.mem.hl", null, h("div.t", { text: T.freshTitle }), h("div.meta", null, h("span.chip.blue", { text: T.decisionTag }), h("span.chip", { text: "rev 1" }), h("span.chip", { text: "mem_4c1e" })));
  memList.prepend(appear(fresh, 700, "translateY(-24px) scale(0.98)"));
  await st.wait(800);
  st.showCursor(st.at(dash, 0.95, 0.9).x, st.at(dash, 0.95, 0.9).y);
  await st.move(st.at(fresh, 0.35, 0.4), 800);
  await st.click();
  const src = h("div.src", null, icon("chat", 16), h("span", { text: T.srcLine }));
  fresh.append(appear(src, 500));
  st.idle();
  st.note(T.traceTitle, T.traceText, "top");
  await st.wait(2200);
  st.noteHide();

  /* Friday in MiniMax Code */
  await st.zoom({ ...st.at(mm, 0.5, 0.5), s: 1.7 }, 1300);
  st.note(T.friTitle, T.friText, "top");
  const r = line(">", "");
  mmBody.append(r);
  const car2 = await st.type(r.lastChild, T.searchPrompt, { cps: cps(30) });
  await st.press(["↩"]);
  car2?.remove();
  st.hudHide();
  st.noteHide();
  const tool = h("div.tool", null, h("span.ld"), h("span", { text: "powercontext · search_memory" }));
  mmBody.append(appear(tool));
  await st.wait(1000);
  tool.classList.add("done");
  const found = h("div.row.hl", null, h("span.ps", { text: "⏺" }), h("span", { text: T.foundText }));
  mmBody.append(appear(found, 600));
  await st.zoom({ ...st.at(found, 0.5, 0.5), s: 2.1 }, 900);
  await st.wait(1400);
  await st.zoom({ ...st.at(mm, 0.5, 0.6), s: 1.7 }, 700);
  const r2 = line(">", "");
  mmBody.append(r2);
  const car3 = await st.type(r2.lastChild, T.handoffPrompt, { cps: cps(18) });
  await st.press(["↩"]);
  car3?.remove();
  st.hudHide();
  const tool2 = h("div.tool", null, h("span.ld"), h("span", { text: "powercontext · handoff_current_work" }));
  mmBody.append(appear(tool2));
  await st.wait(900);
  tool2.classList.add("done");
  const ho = h("div.handoff", null, h("b", { text: "Prepared Handoff" }), h("span", { text: T.handoffDetail }));
  mmBody.append(appear(ho, 600));
  await st.wait(600);
  st.note(T.stepTitle, T.stepText, "top");
  await st.wait(1600);
  await st.zoom({ s: 1 }, 1300);
});
