import { h, icon, appWindow, toggle, appear, vanish, ease, lerp } from "../stage.js";
import { scene, A, pick } from "./util.js";

/* Slide 20 · a profiler view of one dictation: the foreground never waits. */
export const latency = scene({ w: 1100, h: 900, frame: false }, async (st) => {
  const T = pick(
    {
      you: "你",
      local: "Arion · 本机",
      steps: [
        { y: 90, x: 30, t: "按住说话", s: "本机识别" },
        { y: 90, x: 300, t: "松手上屏", s: "写进当前输入框" },
        { y: 300, x: 30, t: "生成记录", s: "来源 · 应用 · SourceID" },
        { y: 300, x: 300, t: "脱敏", s: "密钥换成标记" },
        { y: 300, x: 570, t: "加密保存", s: "SQLCipher · 本机" },
        { y: 300, x: 840, t: "发送队列", s: "按批发送 · 可重试" },
        { y: 806, x: 840, t: "收到记录", s: "提炼 · 合并 · 召回" },
      ],
      bgRun: "后台记忆任务 · 运行中",
      bgCut: "后台记忆任务 · 开始录音即取消",
      bgResume: "后台记忆任务 · 上屏后继续",
      n1Title: "听写优先",
      n1Text: "开始录音时，后台记忆任务让路",
      recText: "投递失败按指数退避重试，上限一小时",
      recApp: "备忘录",
      recId: "sha256(文本 + 应用 + 当天)",
      n2Title: "同一句只记一条",
      n2Text: "当天重复采集，SourceID 相同",
      recRedact: "无命中 · 只记次数",
      recStored: "已加密 · 不等网络",
      recQueued: "待发送 → PowerContext",
      recSent: "已送达 · 不会重复",
      n3Title: "一句话进了 PowerContext",
      n3Text: "采集全在本机，发送失败会退避重试",
    },
    {
      you: "You",
      local: "Arion · Local",
      steps: [
        { y: 90, x: 30, t: "Hold & speak", s: "On-device ASR" },
        { y: 90, x: 300, t: "Release", s: "Commits to input box" },
        { y: 300, x: 30, t: "Build record", s: "Source · App · ID" },
        { y: 300, x: 300, t: "Redact", s: "Replace secrets" },
        { y: 300, x: 570, t: "Encrypt", s: "SQLCipher · Local" },
        { y: 300, x: 840, t: "Outbox queue", s: "Batched · Retriable" },
        { y: 806, x: 840, t: "Ingested", s: "Extract · Merge · Recall" },
      ],
      bgRun: "Background memory · running",
      bgCut: "Background memory · cancelled on record",
      bgResume: "Background memory · resumed after commit",
      n1Title: "Dictation first",
      n1Text: "Background memory yields the moment you press record",
      recText: "Retry failed deliveries with exponential backoff, max 1h",
      recApp: "Notes",
      recId: "sha256(text + app + date)",
      n2Title: "Deduplicated",
      n2Text: "Same sentence on the same day shares one SourceID",
      recRedact: "0 hits · count only",
      recStored: "Encrypted · offline-first",
      recQueued: "Queued → PowerContext",
      recSent: "Delivered · idempotent",
      n3Title: "Landed in PowerContext",
      n3Text: "Captured on device; failed sends back off and retry",
    },
  );
  /* One dictated sentence through Arion's memory portal, in the order spec 012 defines (MPT-02/03/06/07/10). */
  const root = h("div.vs");
  const band = (cls, label, top, height) => h(`div.vs-band.${cls}`, { style: { top: `${top}px`, height: `${height}px` } }, h("span.vs-lane", null, label));
  root.append(
    band("you", T.you, 0, 180),
    band("dev", T.local, 196, 500),
    band("pc", [h("img", { src: A("pc-mark.png"), alt: "" }), "PowerContext"], 712, 188),
  );
  const NW = 230, NH = 92;
  const STEPS = T.steps;
  const nodes = STEPS.map((p, i) => h(`div.vs-node${i === STEPS.length - 1 ? ".result" : ""}`, { style: { left: `${p.x}px`, top: `${p.y - NH / 2}px` } }, h("b", null, h("i", { text: String(i + 1) }), p.t), h("span", { text: p.s })));
  let d = "";
  for (let i = 0; i < STEPS.length - 1; i++) {
    const p = STEPS[i], q = STEPS[i + 1];
    const path = p.y === q.y
      ? `M${p.x + NW} ${p.y} H${q.x}`
      : `M${p.x + NW / 2} ${p.y + NH / 2} V${(p.y + NH / 2 + q.y - NH / 2) / 2} H${q.x + NW / 2} V${q.y - NH / 2}`;
    d += `<path class="w" d="${path}" pathLength="1"/>`;
  }
  const svg = h("div.vs-wires", { html: `<svg viewBox="0 0 1100 900" width="1100" height="900">${d}</svg>` });
  const field = (k) => h("div.vs-f", null, h("span.k", { text: k }), h("span.v"));
  const F = ["text", "source", "app", "source_id", "redactions", "stored", "delivery"].map(field);
  const card = h("div.vs-card", null, h("div.vs-ch", { text: "evidence record" }), F);
  const bg = h("div.vs-bg", null, h("span.dot"), h("span", { text: T.bgRun }));
  root.append(svg, ...nodes, card, bg);
  st.mount(root);
  const wires = [...svg.querySelectorAll(".w")];
  const set = (i, v, cls = "") => {
    const el = F[i].lastChild;
    el.className = `v ${cls}`;
    el.textContent = v;
    appear(F[i], 300);
  };
  const lit = async (i) => {
    nodes[i].classList.add("on");
    appear(nodes[i], 380, "scale(0.96)");
    await st.wait(450);
  };
  const flow = async (i) => {
    wires[i].classList.add("on");
    await st.wait(520);
  };
  await st.wait(500);
  await lit(0);
  bg.classList.add("cut");
  bg.lastChild.textContent = T.bgCut;
  appear(bg, 300);
  st.note(T.n1Title, T.n1Text, "bottom");
  await st.wait(1700);
  st.noteHide();
  await flow(0);
  await lit(1);
  set(0, T.recText);
  await flow(1);
  await lit(2);
  set(1, "dictation");
  set(2, T.recApp);
  set(3, T.recId, "mono");
  st.note(T.n2Title, T.n2Text, "bottom");
  await st.wait(1600);
  st.noteHide();
  await flow(2);
  await lit(3);
  set(4, T.recRedact, "mono");
  await flow(3);
  await lit(4);
  set(5, T.recStored, "ok");
  await flow(4);
  await lit(5);
  set(6, T.recQueued, "mono");
  await st.wait(400);
  await flow(5);
  await lit(6);
  set(6, T.recSent, "ok");
  bg.classList.remove("cut");
  bg.lastChild.textContent = T.bgResume;
  appear(bg, 300);
  st.note(T.n3Title, T.n3Text, "bottom");
});

export const boundary = scene({ w: 1100, h: 900, wall: A("gladiolus.jpg"), radius: 26 }, async (st) => {
  const T = pick(
    {
      nav: [["chart", "概览"], ["gear", "通用"], ["lines", "听写"], ["kbd", "键盘"], ["mic", "麦克风"], ["cpu", "识别与润色"], ["book", "词汇"], ["brain", "记忆"], ["clip", "剪贴板"], ["info", "关于"]],
      acct: "账号",
      title: "记忆",
      src: ["听写", "选中文字", "剪贴板", "Agent 会话", "屏幕文字"],
      clipSub: "需先打开剪贴板历史",
      gw: "记忆网关",
      notConn: "未连接",
      sources: "来源",
      portal: "记忆门户",
      n1Title: "默认全关",
      n1Text: "五个来源出厂都是关的",
      remoteConsent: "允许发送到本机以外的这个地址",
      connect: "连接",
      addr: "地址",
      apiKey: "API 密钥（可选）",
      n2Title: "地址在本机以外",
      n2Text: "先勾选允许，才能点连接",
      checking: "正在检查…",
      chooseSend: "选择要发送的内容。",
      connected: "已连接",
      offDevice: "本机以外",
      disconnect: "断开",
      send: "发送",
      n3Title: "选择发送内容",
      n3Text: "连上后默认不发送，按来源勾选",
      n4Title: "保存前自动脱敏",
      n4Text: "密钥、令牌、JWT 换成 [redacted:…]，只记次数",
    },
    {
      nav: [["chart", "Overview"], ["gear", "General"], ["lines", "Dictation"], ["kbd", "Keyboard"], ["mic", "Microphone"], ["cpu", "ASR & Polish"], ["book", "Vocabulary"], ["brain", "Memory"], ["clip", "Clipboard"], ["info", "About"]],
      acct: "Account",
      title: "Memory",
      src: ["Dictation", "Selected text", "Clipboard", "Agent sessions", "Screen text"],
      clipSub: "Requires clipboard history enabled",
      gw: "Memory Gateway",
      notConn: "Not connected",
      sources: "Sources",
      portal: "Memory Portal",
      n1Title: "All off by default",
      n1Text: "All five sources ship disabled",
      remoteConsent: "Allow sending data to this non-local address",
      connect: "Connect",
      addr: "Endpoint",
      apiKey: "API key (optional)",
      n2Title: "Non-local address",
      n2Text: "Confirm consent before Connect unlocks",
      checking: "Checking…",
      chooseSend: "Choose which sources to forward.",
      connected: "Connected",
      offDevice: "Off-device",
      disconnect: "Disconnect",
      send: "Send",
      n3Title: "Choose what to send",
      n3Text: "Nothing forwards until you opt in per source",
      n4Title: "Redacted before save",
      n4Text: "Keys, tokens & JWTs become [redacted:…], count only",
    },
  );
  /* Settings › Memory as Arion really draws it (apps/desktop/ui/features/memory). */
  const L = {
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    lines: '<path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3"/>',
    kbd: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10a7 7 0 0 1-14 0M12 17v5"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    brain: '<path d="M12 5a3 3 0 1 0-6 .13 4 4 0 0 0-2.52 5.77 4 4 0 0 0 .55 6.59A4 4 0 1 0 12 18z"/><path d="M12 5a3 3 0 1 1 6 .13 4 4 0 0 1 2.52 5.77 4 4 0 0 1-.55 6.59A4 4 0 1 1 12 18z"/><path d="M12 5v13"/>',
    clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    user: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.66V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.66"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
    ok: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    tick: '<path d="M20 6 9 17l-5-5"/>',
  };
  const ic = (k, cls = "") => h(`span.ai${cls}`, { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${L[k]}</svg>` });
  const nav = h("div.ar-nav", null, T.nav.map(([k, t]) => h(`div.ar-ni${k === "brain" ? ".on" : ""}`, null, ic(k), t)), h("div.ar-acct", null, ic("user"), T.acct));
  const title = h("div.ar-title", null, h("span", { text: T.title }));
  const body = h("div.ar-body");
  const main = h("div.ar-main", null, title, body);
  const win = appWindow("", { cls: "arion" }, h("div.ar", null, nav, main));
  Object.assign(win.style, { left: "30px", top: "30px", width: "1040px", height: "840px" });
  st.mount(win);

  const card = (...rows) => h("div.ar-card", null, rows);
  const tipTitle = (t, sub) => h("div.ar-tt", null, h("div", null, h("b", { text: t }), ic("info", ".tip")), sub ? h("span.ar-sub", { text: sub }) : null);
  const row = (left, right) => h("div.ar-row", null, left, right);
  const portal = toggle(false);
  const SRC = T.src;
  const sw = SRC.map(() => toggle(false));
  sw[2].classList.add("dis");
  const srcCard = card(...SRC.map((t, i) => row(tipTitle(t, i === 2 ? T.clipSub : null), sw[i])));
  const gwLink = h("div.ar-link", null, h("b", { text: T.gw }), h("span.ar-muted", { text: T.notConn }), ic("next", ".chev"));
  const details = h("div.ar-details", null, h("div.ar-glabel", { text: T.sources }), srcCard, card(gwLink));
  body.append(card(row(tipTitle(T.portal), portal)), details);

  await st.tilt({ rx: 14, ry: -18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1500);
  await st.wait(700);
  st.showCursor(st.at(main, 0.5, 0.8).x, 600);
  const press = async (el, settle = 220) => {
    await st.move(st.at(el, 0.5, 0.5), 650);
    await st.click();
    await st.wait(settle);
  };
  await st.zoom({ ...st.at(main, 0.6, 0.2), s: 1.2 }, 900);
  await press(portal);
  portal.classList.add("on");
  details.classList.add("open");
  await st.wait(500);
  await st.zoom({ ...st.at(srcCard, 0.6, 0.45), s: 1.2 }, 800);
  st.note(T.n1Title, T.n1Text, "top");
  await st.wait(1300);
  st.noteHide();
  for (const i of [0, 1]) {
    await press(sw[i]);
    sw[i].classList.add("on");
  }
  await st.wait(600);

  /* Memory Gateway › PowerContext */
  await press(gwLink, 120);
  const page = (name, ...content) => {
    title.replaceChildren(ic("back", ".back"), h("span", { text: name }));
    body.replaceChildren(...content);
    content.forEach((c) => appear(c, 320, "translateX(16px)"));
  };
  const pcMark = () => h("img.ar-mark", { src: A("pc-mark.png"), alt: "" });
  const pcRow = h("div.ar-link", null, pcMark(), h("b", { text: "PowerContext" }), h("span.ar-muted", { text: T.notConn }), ic("next", ".chev"));
  page(T.gw, card(pcRow, h("div.ar-link", null, h("span.ar-mark.nw"), h("b", { text: "Nowledge Mem" }), h("span.ar-muted", { text: T.notConn }), ic("next", ".chev"))));
  await st.zoom({ ...st.at(main, 0.5, 0.25), s: 1.15 }, 700);
  await press(pcRow, 120);

  const url = h("div.ar-input.mono", null, h("span.ph", { text: "http://127.0.0.1:8000" }));
  const key = h("div.ar-input");
  const remoteBox = h("span.ar-check");
  const remote = h("label.ar-remote.hidden", null, remoteBox, T.remoteConsent);
  const connect = h("span.ar-btn.primary.dis", { text: T.connect });
  const head = h("div.ar-head", null, h("img.ar-mark.lg", { src: A("pc-mark.png"), alt: "" }), h("div.ar-hcol", null, h("span.ar-muted.sm", { text: T.notConn })));
  const form = h("div.ar-form", null, h("span.ar-flabel", { text: T.addr }), url, h("span.ar-flabel", { text: T.apiKey }), key, remote, h("div.ar-actions", null, connect));
  const gcard = card(head, form);
  page("PowerContext", gcard);
  await st.zoom({ ...st.at(form, 0.5, 0.35), s: 1.25 }, 800);
  await press(url, 100);
  url.classList.add("focus");
  url.replaceChildren();
  const car = await st.type(url, "https://memory.example.com", { cps: 30 });
  car?.remove();
  remote.classList.remove("hidden");
  appear(remote, 300);
  await st.wait(500);
  st.note(T.n2Title, T.n2Text, "top");
  await st.wait(1500);
  st.noteHide();
  await press(remoteBox);
  remoteBox.classList.add("on");
  connect.classList.remove("dis");
  await st.wait(300);
  await press(connect, 100);
  connect.replaceChildren(h("span.ar-spin"));
  head.querySelector(".ar-hcol").replaceChildren(h("span.ar-muted.sm", { text: T.checking }));
  await st.wait(1200);

  /* connected: nothing is sent until sources are picked */
  const chips = SRC.map((t) => h("span.ar-chip", null, t));
  const none = h("span.ar-muted.sm", { text: T.chooseSend });
  head.replaceChildren(h("img.ar-mark.lg", { src: A("pc-mark.png"), alt: "" }), h("div.ar-hcol", null, h("b.mono", { text: "https://memory.example.com" }), h("div.ar-status", null, h("span.ok", null, ic("ok"), T.connected), h("span.warn", null, ic("warn"), T.offDevice))), h("span.ar-btn", { text: T.disconnect }));
  form.replaceWith(h("div.ar-allow", null, h("b.ar-flabel", { text: T.send }), h("div.ar-chips", null, chips), none));
  appear(gcard, 300);
  await st.zoom({ ...st.at(gcard, 0.45, 0.6), s: 1.25 }, 800);
  st.note(T.n3Title, T.n3Text, "top");
  await st.wait(1500);
  st.noteHide();
  for (const i of [0, 1]) {
    await press(chips[i]);
    chips[i].classList.add("on");
    chips[i].prepend(ic("tick", ".t"));
    none.remove();
  }
  await st.wait(500);
  st.idle();
  st.note(T.n4Title, T.n4Text, "top");
  await st.wait(2600);
  st.noteHide();
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 22 · contribution practice as a pull request page. */
export const pr = scene({ w: 1100, h: 900, wall: A("brand-hero.jpg"), radius: 26 }, async (st) => {
  const T = pick(
    {
      tabs: ["对话", "提交", "检查", "文件变更"],
      title: "docs(minimax): 同步中英文接入说明",
      sampleChip: "示例",
      sub: "stvlynn 想把 1 个提交合入 oceanbase/powercontext:master",
      items: ["关联 issue 或 RFC", "说明理由与行为变化", "列出验证命令：make check · make test", "真实宿主验收与模拟结果分开写", "AI 使用声明"],
      cardTitle: "提交前自查",
      readFirst: "先读",
      noteTitle: "双语同步",
      noteText: "docs/en 与 docs/zh 一起改，字句对应",
      running: "运行中",
      sumRunning: "正在运行检查",
      passed: "通过",
      sumPassed: "全部检查通过",
      readyReview: "可以请求评审",
    },
    {
      tabs: ["Conversation", "Commits", "Checks", "Files changed"],
      title: "docs(minimax): sync EN/ZH integration guide",
      sampleChip: "Example",
      sub: "stvlynn wants to merge 1 commit into oceanbase/powercontext:master",
      items: ["Link related issue or RFC", "Explain rationale and behavior changes", "List verification commands: make check · make test", "Separate real-host acceptance from mocked results", "AI assistance disclosure"],
      cardTitle: "Pre-submit checklist",
      readFirst: "read first",
      noteTitle: "Bilingual sync",
      noteText: "docs/en and docs/zh change together, sentence for sentence",
      running: "Running",
      sumRunning: "Running checks",
      passed: "Passed",
      sumPassed: "All checks passed",
      readyReview: "Ready for review",
    },
  );
  const tabs = T.tabs.map((t, i) => h(`span${i === 0 ? ".on" : ""}`, { text: t }));
  const head = h("div.gh-head", null, h("div.gh-title", null, h("b", { text: T.title }), h("span.chip", { text: T.sampleChip })), h("div.gh-sub", null, h("span.gh-open", null, icon("pr", 16), "Open"), h("span", { text: T.sub })), h("div.gh-tabs", null, tabs));
  const body = h("div.gh-body");
  const page = h("div.gh", null, head, body);
  const win = appWindow("", { cls: "browser" }, page);
  win.querySelector(".mw-bar").append(h("div.url", null, icon("lock", 13), "github.com/oceanbase/powercontext/pull/…"));
  Object.assign(win.style, { left: "30px", top: "30px", width: "1040px", height: "840px" });
  st.mount(win);
  await st.tilt({ rx: 14, ry: 18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1500);
  /* the PR template checklist, ticked */
  const boxes = T.items.map((t) => h("div.gh-item", null, h("span.box"), h("span", { text: t })));
  body.append(h("div.gh-card", null, h("b", { text: T.cardTitle }), boxes));
  await st.wait(700);
  await st.zoom({ ...st.at(body, 0.4, 0.3), s: 1.5 }, 900);
  st.showCursor(700, 650);
  for (const b of boxes) {
    await st.move(st.at(b.firstChild, 0.5, 0.5), 420);
    await st.click();
    b.classList.add("on");
  }
  st.idle();
  await st.zoom({ s: 1 }, 800);
  /* files: the two locales change together, tests guard the behavior */
  await st.move(st.at(tabs[3], 0.5, 0.5), 800);
  await st.click();
  tabs.forEach((t) => t.classList.toggle("on", t === tabs[3]));
  const F = [
    ["AGENTS.md", T.readFirst, ""],
    ["docs/en/docs/integrations/minimax.md", "+12 −3", "pair"],
    ["docs/zh/docs/integrations/minimax.md", "+12 −3", "pair"],
    ["tests/integrations/test_minimax_setup.py", "+38", "test"],
  ];
  const files = F.map(([p, d, c]) => h(`div.gh-file${c ? "." + c : ""}`, null, icon("doc", 16), h("span.mono", { text: p }), h("span.d", { text: d })));
  const diff = h("div.gh-diff", null,
    h("div.col", null, h("div.hd", { text: "en" }), h("div.add.mono", { text: "+ Keep the private MCP entry enabled on 0.7.2." }), h("div.add.mono", { text: "+ See the acceptance record for real-host runs." })),
    h("div.col", null, h("div.hd", { text: "zh" }), h("div.add.mono", { text: "+ 在 0.7.2 上保留已启用的私有 MCP 条目。" }), h("div.add.mono", { text: "+ 真实宿主运行见验收记录。" })),
  );
  body.replaceChildren(h("div.gh-files", null, files), diff);
  st.idle();
  await st.zoom({ ...st.at(body, 0.5, 0.25), s: 1.45 }, 900);
  files[1].classList.add("hl");
  files[2].classList.add("hl");
  st.note(T.noteTitle, T.noteText, "top");
  await st.wait(1400);
  await st.zoom({ ...st.at(diff, 0.5, 0.5), s: 1.5 }, 900);
  await st.wait(1300);
  st.noteHide();
  await st.zoom({ s: 1 }, 800);
  /* checks */
  tabs.forEach((t) => t.classList.toggle("on", t === tabs[2]));
  const C = ["lint · prek", "tests · Python 3.11–3.14", "contract-test", "docs-test"];
  const checks = C.map((c) => h("div.gh-check", null, h("span.sp"), h("span", { text: c }), h("span.r", { text: T.running })));
  const sum = h("div.gh-sum", null, h("b", { text: T.sumRunning }));
  body.replaceChildren(sum, ...checks);
  await st.zoom({ ...st.at(body, 0.4, 0.3), s: 1.4 }, 800);
  for (const c of checks) {
    await st.wait(520);
    c.classList.add("ok");
    c.querySelector(".r").textContent = T.passed;
  }
  sum.replaceChildren(h("b", { text: T.sumPassed }), h("span.chip.green", { text: T.readyReview }));
  appear(sum, 400);
  await st.wait(1800);
  await st.zoom({ s: 1 }, 1000);
});
