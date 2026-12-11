import { h, icon, appWindow, toggle, appear, vanish, ease, lerp } from "../stage.js";
import { scene, A } from "./util.js";

/* Slide 20 · a profiler view of one dictation: the foreground never waits. */
export const latency = scene({ w: 1200, h: 760, wall: A("ember-leaves.jpg"), radius: 26 }, async (st) => {
  st.desk.style.background = "radial-gradient(120% 90% at 30% 0%, #23201e, #0f0e0d)";
  const TR = [
    ["前台 · 听写", "fg"],
    ["后台 · 记忆任务", "bg"],
    ["检索", "rc"],
    ["场景词表", "cache"],
  ];
  const tracks = {};
  const lanes = h("div.pf-lanes");
  for (const [name, id] of TR) {
    const lane = h("div.pf-lane", null, h("span.pf-name", { text: name }), h("div.pf-track"));
    lanes.append(lane);
    tracks[id] = lane.lastChild;
  }
  const ruler = h("div.pf-ruler", null, [0, 1, 2, 3, 4].map((s) => h("span", { text: `${s}s`, style: { left: `${s * 25}%` } })));
  const head = h("div.pf-head");
  const area = h("div.pf-area", null, ruler, lanes, head);
  const win = appWindow("Arion · 调试 · 时间线", { dark: true }, h("div.pf", null, area));
  Object.assign(win.style, { left: "30px", top: "40px", width: "1140px", height: "680px" });
  st.mount(win);
  await st.tilt({ rx: 16, ry: 16, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1500);
  const bar = (track, cls, from, to, text) => {
    const b = h(`div.pf-bar.${cls}`, { style: { left: `${from}%`, width: `${Math.max(0.1, to - from)}%` } }, h("span", { text }));
    track.append(b);
    return b;
  };
  /* before the key: a memory task runs and the scene terms sit cached */
  bar(tracks.cache, "cache", 0, 100, "切换焦点时算好 · 内存缓存 10 分钟");
  const job = bar(tracks.bg, "bg", 0, 4, "整理证据");
  await st.wait(900);
  const W = tracks.fg.offsetWidth;
  const X0 = tracks.fg.offsetLeft;
  const kk = 1;
  head.style.left = `${X0}px`;
  ruler.style.left = `${X0}px`;
  ruler.style.width = `${W}px`;
  let t = 0;
  const T = 4.0;
  const pct = (s) => (s / T) * 100;
  const play = async (until, onTick) => {
    const from = t;
    await st.run((until - from) * 1000, (p) => {
      t = lerp(from, until, p);
      head.style.transform = `translateX(${(pct(t) / 100) * W}px)`;
      onTick?.(t);
    });
  };
  await play(0.35, (s) => (job.style.width = `${pct(s) + 4}%`));
  /* key down: the memory task is cancelled at once */
  const [key] = st.hudShow(["右 ⌥"], "开始录音");
  key.classList.add("down");
  job.classList.add("cut");
  job.lastChild.textContent = "已取消";
  const rec = bar(tracks.fg, "fg", pct(0.35), pct(0.36), "录音");
  const rc = bar(tracks.rc, "rc", pct(0.6), pct(0.61), "检索请求");
  await st.zoom({ ...st.at(job, 1, 0.5), s: 1.6 }, 700);
  await play(1.6, (s) => {
    rec.style.width = `${pct(s - 0.35)}%`;
    if (s > 0.6) rc.style.width = `${pct(Math.min(s, 1.4) - 0.6)}%`;
  });
  /* the recall deadline passes: nothing comes back, nothing is retried */
  const dl = h("div.pf-deadline", { style: { left: `${X0 / kk + (W * pct(1.4)) / 100}px` } }, h("span", { text: "截止" }));
  area.append(appear(dl, 300));
  rc.classList.add("cut");
  rc.lastChild.textContent = "超时 · 跳过";
  await st.zoom({ ...st.at(dl, 0.5, 0.55), s: 1.7 }, 800);
  await play(2.6, (s) => (rec.style.width = `${pct(s - 0.35)}%`));
  key.classList.remove("down");
  st.hudShow(["右 ⌥"], "松开写入");
  bar(tracks.fg, "ok", pct(2.62), pct(3.0), "写入");
  await st.wait(300);
  st.hudHide();
  await st.zoom({ s: 1 }, 800);
  await play(3.1);
  bar(tracks.bg, "bg", pct(3.1), pct(3.15), "排队续跑");
  const resume = tracks.bg.lastChild;
  await play(4.0, (s) => (resume.style.width = `${pct(s - 3.1)}%`));
  st.note("前台优先", "录音零等待，检索超时就跳过", "top");
});

/* Slide 21 · consent, per source, per gateway; secrets are redacted before storage. */
export const boundary = scene({ w: 1200, h: 820, wall: A("gladiolus.jpg"), radius: 26 }, async (st) => {
  const nav = ["概览", "通用", "听写", "键盘", "词汇", "剪贴板", "记忆"].map((t, i) => h(`span${i === 6 ? ".on" : ""}`, { text: t }));
  const master = toggle(false);
  const S = [
    ["mic", "听写结果"],
    ["cursorText", "选中文本"],
    ["clip", "剪贴板文本"],
    ["bot", "本机 Agent 会话"],
    ["screen", "屏幕文字"],
  ];
  const sws = S.map(() => toggle(false));
  const srcGroup = h("div.group.off", null, S.map(([ic, t], i) => h("div.srow", null, h("span.lbl", null, icon(ic, 18), t), sws[i])));
  const add = h("span.btn", { text: "添加网关" });
  const gwGroup = h("div.group", null, h("div.srow", null, h("span.lbl", null, h("span.sub", { text: "还没有连接网关" })), add));
  const redact = h("div.redact", null, h("span.rl", { text: "脱敏预览" }), h("span.rt.mono"));
  const pageEl = h("div.page", null, h("div.ptitle", { text: "记忆" }), h("div.group", null, h("div.srow", null, h("span.lbl", null, h("b", { text: "记忆中心" }), h("span.sub", { text: "默认关闭" })), master)), h("div.glabel", { text: "来源" }), srcGroup, h("div.glabel", { text: "记忆网关" }), gwGroup, redact);
  const win = appWindow("Arion 设置", { cls: "settings" }, h("div.set", null, h("div.nav", null, nav), pageEl));
  Object.assign(win.style, { left: "40px", top: "30px", width: "1120px", height: "760px" });
  st.mount(win);
  await st.tilt({ rx: 14, ry: -18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1500);
  await st.wait(700);
  await st.zoom({ ...st.at(pageEl, 0.55, 0.32), s: 1.45 }, 1000);
  st.showCursor(st.at(pageEl, 0.9, 0.9).x, 600);
  const flip = async (sw) => {
    await st.move(st.at(sw, 0.5, 0.5), 700);
    await st.click();
    sw.classList.add("on");
    await st.wait(240);
  };
  await flip(master);
  srcGroup.classList.remove("off");
  await flip(sws[0]);
  await flip(sws[1]);
  st.note("逐源授权", "只打开需要的两项", "top");
  await st.wait(1200);
  st.noteHide();
  /* a remote gateway needs consent, then a per-gateway source list */
  await st.zoom({ ...st.at(gwGroup, 0.6, 0.5), s: 1.5 }, 800);
  await st.move(st.at(add, 0.5, 0.5), 700);
  await st.click();
  st.idle();
  await st.zoom({ s: 1 }, 700);
  const addr = h("div.field.mono");
  const allow = [toggle(true), toggle(true)];
  const confirm = h("span.btn.ink", { text: "确认连接" });
  const dlg = h("div.dlg", { style: { left: "370px", top: "190px" } }, h("b", { text: "连接 PowerContext" }), addr, h("p", { text: "这个地址在本机以外。确认后，证据会离开这台设备，只发送下面勾选的来源。" }), h("div.allow", null, h("div", null, "听写结果", allow[0]), h("div", null, "选中文本", allow[1])), h("div.btns", null, h("span.btn", { text: "取消" }), confirm));
  st.lay(appear(dlg, 500, "translateY(20px) scale(0.96)"));
  await st.zoom({ ...st.at(dlg, 0.5, 0.45), s: 1.55 }, 900);
  const car = await st.type(addr, "https://memory.example.com", { cps: 34 });
  car?.remove();
  addr.classList.add("remote");
  await st.wait(600);
  await st.move(st.at(confirm, 0.5, 0.5), 800);
  await st.click();
  vanish(dlg, 300);
  gwGroup.replaceChildren(h("div.srow", null, h("span.lbl", null, h("img", { src: A("pc-mark.png"), alt: "", style: { width: "22px" } }), h("b", { text: "PowerContext" }), h("span.chip", { text: "远程" })), h("span.chip.green", { text: "已允许 2 个来源" })));
  appear(gwGroup.firstChild, 500);
  st.idle();
  await st.zoom({ ...st.at(redact, 0.5, 0.5), s: 1.7 }, 1000);
  /* redaction before storage */
  const rt = redact.querySelector(".rt");
  await st.type(rt, "curl -H \"Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.e30\"", { cps: 46, caret: false });
  await st.wait(300);
  const full = rt.textContent;
  const cut = full.indexOf("eyJ");
  rt.replaceChildren(full.slice(0, cut), h("span.scan", { text: full.slice(cut, -1) }), '"');
  await st.wait(900);
  const chip = h("span.chip.blue.mono", { text: "[redacted:bearer]" });
  rt.querySelector(".scan").replaceWith(chip);
  appear(chip, 400, "scale(0.8)");
  redact.append(appear(h("span.chip.green", { text: "脱敏 1 项 · 只留计数" })));
  st.note("先脱敏，再存", "密钥在入库前替换成标记", "top");
  await st.wait(2400);
  st.noteHide();
  await st.zoom({ s: 1 }, 1100);
});

/* Slide 22 · contribution practice as a pull request page. */
export const pr = scene({ w: 1240, h: 820, wall: A("brand-hero.jpg"), radius: 26 }, async (st) => {
  const tabs = ["对话", "提交", "检查", "文件变更"].map((t, i) => h(`span${i === 0 ? ".on" : ""}`, { text: t }));
  const head = h("div.gh-head", null, h("div.gh-title", null, h("b", { text: "docs(minimax): 同步中英文接入说明" }), h("span.chip", { text: "示例" })), h("div.gh-sub", null, h("span.gh-open", null, icon("pr", 16), "Open"), h("span", { text: "stvlynn 想把 1 个提交合入 oceanbase/powercontext:master" })), h("div.gh-tabs", null, tabs));
  const body = h("div.gh-body");
  const page = h("div.gh", null, head, body);
  const win = appWindow("", { cls: "browser" }, page);
  win.querySelector(".mw-bar").append(h("div.url", null, icon("lock", 13), "github.com/oceanbase/powercontext/pull/…"));
  Object.assign(win.style, { left: "30px", top: "30px", width: "1180px", height: "760px" });
  st.mount(win);
  await st.tilt({ rx: 14, ry: 18, s: 0.86, z: -60 }, 0);
  st.tilt({}, 1500);
  /* the PR template checklist, ticked */
  const ITEMS = ["关联 issue 或 RFC", "说明理由与行为变化", "列出验证命令：make check · make test", "真实宿主验收与模拟结果分开写", "AI 使用声明"];
  const boxes = ITEMS.map((t) => h("div.gh-item", null, h("span.box"), h("span", { text: t })));
  body.append(h("div.gh-card", null, h("b", { text: "提交前自查" }), boxes));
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
    ["AGENTS.md", "先读", ""],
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
  st.note("双语同步", "docs/en 与 docs/zh 一起改，字句对应", "top");
  await st.wait(1400);
  await st.zoom({ ...st.at(diff, 0.5, 0.5), s: 1.5 }, 900);
  await st.wait(1300);
  st.noteHide();
  await st.zoom({ s: 1 }, 800);
  /* checks */
  tabs.forEach((t) => t.classList.toggle("on", t === tabs[2]));
  const C = ["lint · prek", "tests · Python 3.11–3.14", "contract-test", "docs-test"];
  const checks = C.map((c) => h("div.gh-check", null, h("span.sp"), h("span", { text: c }), h("span.r", { text: "运行中" })));
  const sum = h("div.gh-sum", null, h("b", { text: "正在运行检查" }));
  body.replaceChildren(sum, ...checks);
  await st.zoom({ ...st.at(body, 0.4, 0.3), s: 1.4 }, 800);
  for (const c of checks) {
    await st.wait(520);
    c.classList.add("ok");
    c.querySelector(".r").textContent = "通过";
  }
  sum.replaceChildren(h("b", { text: "全部检查通过" }), h("span.chip.green", { text: "可以请求评审" }));
  appear(sum, 400);
  await st.wait(1800);
  await st.zoom({ s: 1 }, 1000);
});
