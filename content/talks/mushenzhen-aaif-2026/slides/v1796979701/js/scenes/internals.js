import { h, icon, appear, ease, lerp } from "../stage.js";
import { scene, A } from "./util.js";

/*
 * Slide 11 · an exploded 3D view of PowerContext. Each presenter step maps a
 * user-facing setup step onto the layers that carry it, and a packet travels
 * through them. → advances a step; after the last one the deck moves on.
 */
const LAYERS = [
  { id: "store", title: "存储与模型", sub: "数据存在本地，按需调用模型", chips: ["SQLite", "seekDB", "OceanBase", "Generation", "Embedding"] },
  { id: "server", title: "Server · Scope", sub: "鉴权，按项目隔离", chips: ["HTTP API", "Scope · Arion", "访问控制", "后台 Worker"] },
  { id: "source", title: "Source 证据", sub: "原始输入先入库", chips: ["prompt 采集", "凭据脱敏", "会话元数据"] },
  { id: "artifact", title: "Artifact Revision", sub: "提交即生成版本", chips: ["Memory", "Topic Memory", "Handoff", "citation"] },
  { id: "host", title: "宿主集成", sub: "Agent 怎么接进来", chips: ["SessionStart", "UserPromptSubmit", "MCP 工具", "Skill"] },
  { id: "gateway", title: "Gateway", sub: "模型流量的必经之路", chips: ["发送前检查", "按字节注入", "放行前检查"] },
];

const STEPS = [
  { n: "0", title: "PowerContext", text: "一个独立于模型和客户端的上下文服务", lit: [], gap: 16, rot: [62, -40] },
  { n: "1", title: "装上并启动", text: "config init 选存储、模型和端口；service install 让 Server 常驻", lit: ["store", "server"], gap: 150, rot: [58, -36] },
  { n: "2", title: "接入 Agent", text: "scope create 隔离项目空间；setup 装好 Hook、MCP 与 Skill", lit: ["host", "server"], gap: 150, rot: [56, -30], flow: ["host", "server"] },
  { n: "3", title: "说一句就记住", text: "Hook 把输入采集成 Source；你要求保存时，才写入一条 Memory revision", lit: ["host", "source", "artifact"], gap: 150, rot: [60, -42], flow: ["host", "source", "artifact", "store"] },
  { n: "4", title: "换工具检索", text: "context/prepare 按查询筛选，按预算装进下一轮上下文，附带引用", lit: ["artifact", "server", "host"], gap: 150, rot: [56, -34], flow: ["artifact", "server", "host"], up: true },
  { n: "5", title: "网关模式", text: "模型请求先过 Gateway：发送前检查，上下文按字节追加在末尾", lit: ["gateway", "server", "artifact"], gap: 150, rot: [54, -28], flow: ["gateway", "server", "artifact", "server", "gateway"], gateway: true },
];

export const internals = (host) => {
  host.classList.add("stg-host");
  host.replaceChildren();
  const list = h("div.ix-list", null, STEPS.slice(1).map((s) => h("div.ix-row", null, h("span.n", { text: s.n }), h("div", null, h("b", { text: s.title }), h("span", { text: s.text })))));
  const stack = h("div.ix-stack");
  const iso = h("div.ix-iso", null, stack);
  const caption = h("div.ix-cap", null, h("img", { src: A("pc-mark.png"), alt: "" }), h("b", { text: "PowerContext" }));
  const layers = LAYERS.map((L, i) =>
    h(`div.ix-layer.l-${L.id}`, { "data-i": i }, h("div.lc", null, L.chips.map((c) => h("span", { text: c }))), h("div.lh", null, h("b", { text: L.title }), h("span", { text: L.sub }))),
  );
  stack.append(...layers);
  const packet = h("div.ix-packet");
  const budget = h("div.ix-budget", null, h("span", { text: "PreparedContext" }), h("div.b", null, h("i")), h("span.v", { text: "按字节预算装填" }));
  stack.append(packet, budget);
  host.append(iso, list, caption);

  let cur = -1;
  let anim = 0;
  const zOf = (i, gap) => (i === 5 ? 4 * gap + gap * 1.15 : i * gap);

  function render(k, instant = false) {
    const s = STEPS[k];
    stack.style.transition = instant ? "none" : "";
    stack.style.transform = `translateY(${s.gateway ? 70 : 30}px) scale(0.78) rotateX(${s.rot[0]}deg) rotateZ(${s.rot[1]}deg)`;
    layers.forEach((el, i) => {
      el.style.transition = instant ? "none" : "";
      const hidden = i === 5 && !s.gateway;
      el.style.transform = `translate(-50%, -50%) translateZ(${hidden ? zOf(i, s.gap) + 260 : zOf(i, s.gap)}px)`;
      el.style.opacity = hidden ? "0" : "1";
      el.classList.toggle("lit", s.lit.includes(LAYERS[i].id));
      el.classList.toggle("dim", s.lit.length > 0 && !s.lit.includes(LAYERS[i].id));
    });
    caption.classList.toggle("on", k === 0);
    list.querySelectorAll(".ix-row").forEach((row, j) => {
      row.classList.toggle("on", j + 1 === k);
      row.classList.toggle("past", j + 1 < k);
    });
    budget.classList.toggle("on", k === 4);
    if (s.flow) fly(s, ++anim);
    else packet.classList.remove("on");
  }

  async function fly(s, token) {
    await sleep(900);
    const idx = s.flow.map((id) => LAYERS.findIndex((L) => L.id === id));
    const pts = idx.map((i) => zOf(i, s.gap));
    packet.classList.add("on");
    packet.classList.toggle("up", !!s.up);
    for (let round = 0; round < 2 && token === anim; round++) {
      for (let j = 0; j < pts.length - 1 && token === anim; j++) {
        await tween(700, (p) => {
          const z = lerp(pts[j], pts[j + 1], ease.inOut(p));
          packet.style.transform = `translate(-50%, -50%) translateZ(${z + 30}px)`;
        }, () => token === anim);
        const L = layers[idx[j + 1]];
        L?.animate([{ boxShadow: "0 0 0 3px #59a0ff, 0 0 80px rgba(89,160,255,0.55)" }, { boxShadow: "0 0 0 1px rgba(89,160,255,0.6), 0 0 0 rgba(0,0,0,0)" }], { duration: 650 });
        await sleep(120);
      }
      await sleep(500);
    }
  }

  render(0, true);
  const t = setTimeout(() => {
    cur = 1;
    render(1);
  }, 1100);
  cur = 0;
  return {
    stop() {
      anim++;
      clearTimeout(t);
    },
    step(dir) {
      const next = cur + dir;
      if (next < 0 || next >= STEPS.length) return false;
      cur = next;
      render(cur);
      return true;
    },
  };
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function tween(ms, fn, alive) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (now) => {
      if (!alive()) return resolve();
      const p = Math.min(1, (now - t0) / ms);
      fn(p);
      if (p < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

/* Slide 12 · the benchmark as extruded bars, counted up. */
export const bench = scene({ w: 1664, h: 700, frame: false }, async (st) => {
  const num = h("div.bn-num", null, h("b", { text: "0.00" }), h("span", { text: "%" }));
  const label = h("div.bn-label", { text: "少用的 token，算上记忆生成" });
  const bars = h("div.bn-bars");
  const mk = (cls, name, val) => {
    const face = h("div.f");
    const bar = h(`div.bn-bar.${cls}`, null, face, h("div.t"), h("div.s"), h("div.bn-v", { text: val }));
    const col = h("div.bn-col", null, h("div.bn-well", null, bar), h("div.bn-n", { text: name }));
    bars.append(col);
    return bar;
  };
  const off = mk("off", "对照组", "26.41M");
  const on = mk("on", "PowerContext · 网关模式", "17.81M");
  on.append(h("div.bn-seg", null, h("span", { text: "记忆生成 2.04M" })), h("div.bn-seg-s"));
  const facts = h("div.bn-facts", null,
    h("div", null, h("b", { text: "−40.30%" }), h("span", { text: "只看解题阶段" })),
    h("div", null, h("b", { text: "−15.42%" }), h("span", { text: "估算模型成本" })),
    h("div", null, h("b", { text: "708 → 539" }), h("span", { text: "主模型请求次数，另一轮对照" })),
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
