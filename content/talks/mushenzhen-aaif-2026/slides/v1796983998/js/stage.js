/*
 * A small screen-recording engine for the talk's mock UI, after Arion's blog
 * stage.js: a rounded recording on a wallpaper, an eased camera that zooms to
 * the action with a little motion blur, a smoothed cursor that leans into its
 * moves, click ripples, a keystroke overlay, an annotation card, typing with
 * a human cadence and a 3D tilt of the whole recording. Scenes are async
 * functions; stop() freezes every pending step so a slide can be left at any
 * moment and replayed from the start.
 */

export function h(spec, props, ...kids) {
  const [tag, ...classes] = spec.split(".");
  const el = document.createElement(tag || "div");
  if (classes.length) el.className = classes.join(" ");
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === "text") el.textContent = value;
    else if (key === "html") el.innerHTML = value;
    else if (key === "style" && typeof value === "object") Object.assign(el.style, value);
    else el.setAttribute(key, value);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export const ICON = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M18.5 10.5a6.5 6.5 0 0 1-13 0M12 17v4.5"/>',
  terminal: '<path d="M4.5 17l6-5-6-5M12.5 19h7"/>',
  chat: '<path d="M20.5 14.5a2 2 0 0 1-2 2H8l-4.5 4v-15a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a15 15 0 0 1 0 19 15 15 0 0 1 0-19"/>',
  clip: '<rect x="8" y="2.5" width="8" height="4" rx="1"/><path d="M16 4.5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h2"/>',
  cursorText: '<path d="M17 21.5h-1a4 4 0 0 1-4-4v-11a4 4 0 0 1 4-4h1M7 21.5h1a4 4 0 0 0 4-4M7 2.5h1a4 4 0 0 1 4 4"/>',
  bot: '<rect x="3.5" y="10.5" width="17" height="10" rx="2.5"/><circle cx="12" cy="5" r="2"/><path d="M12 7v3.5M8.5 15.5h.01M15.5 15.5h.01"/>',
  screen: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 16.5v4"/>',
  lock: '<rect x="4" y="10.5" width="16" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20.5 2.5M16 7l3 3M18.5 4.5l2 2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20.5 20.5l-4.6-4.6"/>',
  doc: '<path d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-12z"/><path d="M14 2.5v5h5M9 13h6M9 17h4"/>',
  layers: '<path d="M12 2.5l9.5 5-9.5 5-9.5-5z"/><path d="M2.5 16.5l9.5 5 9.5-5M2.5 12l9.5 5 9.5-5"/>',
  link: '<path d="M10 13.5a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10.5a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
  cloud: '<path d="M17.5 19H8.5a6 6 0 1 1 5.7-8h1.3a4 4 0 1 1 2 8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  ret: '<path d="M20 5v6a3 3 0 0 1-3 3H5"/><path d="M9 10l-4 4 4 4"/>',
  branch: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8.5v7M18 10.5c0 4-6 3.5-9.5 6"/>',
  pr: '<circle cx="18" cy="18" r="2.5"/><circle cx="6" cy="6" r="2.5"/><path d="M13 6h3a2 2 0 0 1 2 2v7.5M6 8.5V21"/>',
  flask: '<path d="M9 2.5h6M10 2.5v7L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5v-7M7 15.5h10"/>',
  shield: '<path d="M12 21.5s8-4 8-10v-7l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/>',
  zap: '<path d="M13 2.5L3.5 14H12l-1 7.5 9.5-11.5H12z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 15H3.5a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.4 1.3z"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  home: '<path d="M3 11l9-7.5 9 7.5v9.5a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  star: '<path d="M12 2.5l3 6.1 6.6 1-4.8 4.7 1.1 6.6L12 17.8l-5.9 3.1 1.1-6.6-4.8-4.7 6.6-1z"/>',
};

export function icon(name, size = 18, extra = "") {
  const holder = document.createElement("span");
  holder.className = "ico" + (extra ? " " + extra : "");
  holder.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name] || ""}</svg>`;
  return holder;
}

/* ---------- One clock for every stage: jobs only advance while a stage plays ---------- */

const live = new Set();
let last = performance.now();
function tick(now) {
  const dt = Math.min(now - last, 120) * (window.STAGE_SPEED || 1);
  last = now;
  for (const stage of live) stage._advance(dt);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  camera: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
  spring: (t) => {
    const c4 = (2 * Math.PI) / 3.2;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
};
export const lerp = (a, b, t) => a + (b - a) * t;

export class Stage {
  /**
   * host: the element on the slide that holds the recording.
   * w, h: the recording's own pixel size, scaled to fit the host.
   * wall: optional wallpaper image behind the recording.
   */
  constructor(host, { w = 1280, h: hh = 800, wall = null, pad = null, radius = 22, frame = true } = {}) {
    this.host = host;
    this.W = w;
    this.H = hh;
    this.pad = pad ?? (wall ? 40 : 0);
    this.jobs = new Set();
    this.alive = true;
    host.replaceChildren();
    host.classList.add("stg-host");
    this.root = h("div.stg");
    this.wallEl = wall ? h("div.stg-wall", { style: { backgroundImage: `url(${wall})` } }) : null;
    this.frame = h(`div.stg-frame${frame ? "" : ".bare"}`, {
      style: { left: `${this.pad}px`, top: `${this.pad}px`, width: `${w}px`, height: `${hh}px`, borderRadius: `${radius}px` },
    });
    this.camera = h("div.stg-cam", { style: { width: `${w}px`, height: `${hh}px` } });
    this.desk = h("div.stg-desk");
    this.hud = h("div.stg-hud");
    this.card = h("div.stg-card");
    this.cursorEl = h("div.stg-cursor", {
      html: '<svg viewBox="0 0 26 26" width="30" height="30"><path d="M5 3.5v17.2l4.3-4.1 2.8 6.4 2.9-1.3-2.8-6.3 6-.1z" fill="#14110e" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    });
    this.camera.append(this.desk);
    this.frame.append(this.camera, this.hud, this.card);
    if (this.wallEl) this.root.append(this.wallEl);
    this.root.append(this.frame);
    host.append(this.root);
    this.cam = { x: w / 2, y: hh / 2, s: 1 };
    this.pos = { x: w * 0.8, y: hh * 0.85 };
    this.tiltState = { rx: 0, ry: 0, z: 0, s: 1 };
    this.fit();
    this.applyCam();
    this._ro = new ResizeObserver(() => this.fit());
    this._ro.observe(host);
    /* Keep overflowing .term.flow terminals scrolled to their newest line while starting from the top. */
    this._mo = new MutationObserver(() => {
      for (const el of this.desk.querySelectorAll(".term.flow")) {
        el.scrollTop = el.scrollHeight;
      }
    });
    this._mo.observe(this.desk, { childList: true, subtree: true, characterData: true });
    live.add(this);
  }

  fit() {
    const r = this.host.getBoundingClientRect();
    const hw = this.host.offsetWidth || r.width;
    const hh = this.host.offsetHeight || r.height;
    const RW = this.W + this.pad * 2;
    const RH = this.H + this.pad * 2;
    const k = Math.min(hw / RW, hh / RH);
    this.root.style.width = `${RW}px`;
    this.root.style.height = `${RH}px`;
    this.root.style.transform = `translate(-50%, -50%) scale(${k})`;
    /* overlays (annotation, keystrokes, cursor) stay legible however small the recording is drawn */
    this.root.style.setProperty("--uik", String(Math.min(1.9, Math.max(1, 0.92 / k)).toFixed(3)));
  }

  stop() {
    this.alive = false;
    this.jobs.clear();
    live.delete(this);
    this._ro.disconnect();
    this._mo.disconnect();
  }

  _advance(dt) {
    if (!this.alive) return;
    for (const job of [...this.jobs]) {
      job.t += dt;
      const p = job.dur > 0 ? Math.min(job.t / job.dur, 1) : 1;
      if (job.step) job.step(p, dt);
      if (p >= 1) {
        this.jobs.delete(job);
        job.resolve();
      }
    }
  }

  run(dur, step) {
    if (!this.alive) return new Promise(() => {});
    if (window.STAGE_FAST || this.fast) {
      step?.(1, 16);
      return Promise.resolve();
    }
    return new Promise((resolve) => this.jobs.add({ t: 0, dur, step, resolve }));
  }

  wait(ms) {
    return this.run(ms);
  }

  /* ---------- Camera ---------- */

  /* A zoom never crops the start of a line: it stays mild and keeps one side edge of the scene in frame. */
  clampCam({ x, y, s }) {
    s = Math.min(s, 1.25);
    if (s > 1) x = x > this.W * 0.62 ? this.W : 0;
    const hw = this.W / (2 * s);
    const hh = this.H / (2 * s);
    if (s <= 1) return { s, x: this.W / 2, y: this.H / 2 };
    return { s, x: Math.min(Math.max(x, hw), this.W - hw), y: Math.min(Math.max(y, hh), this.H - hh) };
  }

  applyCam(blur = 0) {
    const { x, y, s } = this.cam;
    this.camera.style.transform = `translate(${this.W / 2}px, ${this.H / 2}px) scale(${s}) translate(${-x}px, ${-y}px)`;
    this.camera.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : "";
  }

  zoom(target, dur = 1150) {
    const from = { ...this.cam };
    const to = this.clampCam({ x: target.x ?? this.W / 2, y: target.y ?? this.H / 2, s: target.s ?? 1 });
    let prev = { ...from };
    return this.run(dur, (p, dt) => {
      const e = ease.camera(p);
      const s = Math.exp(lerp(Math.log(from.s), Math.log(to.s), e));
      this.cam = { s, x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e) };
      const v = (Math.hypot(this.cam.x - prev.x, this.cam.y - prev.y) * s + Math.abs(s - prev.s) * 900) / Math.max(dt, 1);
      prev = { ...this.cam };
      this.applyCam(Math.min(v * 0.55, 2.4));
      if (p >= 1) this.applyCam(0);
    });
  }

  /** A point of an element in desk coordinates (fx, fy: fraction of its box). */
  at(el, fx = 0.5, fy = 0.5) {
    /* Layout offsets, so a 3D tilt or a running camera move never skews the point. */
    let x = 0;
    let y = 0;
    let n = el;
    while (n && n !== this.desk) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
      if (n && n !== this.desk) {
        x -= n.scrollLeft;
        y -= n.scrollTop;
      }
    }
    if (n === this.desk) return { x: x + el.offsetWidth * fx, y: y + el.offsetHeight * fy };
    const d = this.desk.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = d.width / this.W;
    return { x: (r.left - d.left + r.width * fx) / k, y: (r.top - d.top + r.height * fy) / k };
  }

  /** 3D attitude of the whole recording: rx/ry in degrees, z lift, s scale. */
  tilt(to, dur = 1400, fn = ease.camera) {
    const from = { ...this.tiltState };
    const target = { rx: 0, ry: 0, z: 0, s: 1, ...to };
    const apply = (t) => {
      const v = {
        rx: lerp(from.rx, target.rx, t),
        ry: lerp(from.ry, target.ry, t),
        z: lerp(from.z, target.z, t),
        s: lerp(from.s, target.s, t),
      };
      this.tiltState = v;
      this.frame.style.transform = `perspective(2600px) translateZ(${v.z}px) rotateX(${v.rx}deg) rotateY(${v.ry}deg) scale(${v.s})`;
    };
    if (dur <= 0) {
      apply(1);
      return Promise.resolve();
    }
    return this.run(dur, (p) => apply(fn(p)));
  }

  /* ---------- Cursor ---------- */

  showCursor(x, y) {
    if (!this.cursorEl.isConnected) this.desk.append(this.cursorEl);
    this.placeCursor(x ?? this.pos.x, y ?? this.pos.y, 0);
    this.cursorEl.classList.remove("idle");
  }

  placeCursor(x, y, lean = 0) {
    this.pos = { x, y };
    this.cursorEl.style.transform = `translate(${x - 6}px, ${y - 4}px) rotate(${lean}deg)`;
  }

  /** Eased move on a gentle arc; the pointer leans into the direction of travel. */
  move(point, dur = 900) {
    if (!this.cursorEl.isConnected) this.showCursor();
    this.cursorEl.classList.remove("idle");
    const from = { ...this.pos };
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    const cx = (from.x + point.x) / 2 - dy * 0.14;
    const cy = (from.y + point.y) / 2 + dx * 0.14;
    let prev = { ...from };
    return this.run(dur, (p, dt) => {
      const t = ease.inOut(p);
      const u = 1 - t;
      const x = u * u * from.x + 2 * u * t * cx + t * t * point.x;
      const y = u * u * from.y + 2 * u * t * cy + t * t * point.y;
      const vx = (x - prev.x) / Math.max(dt, 1);
      prev = { x, y };
      this.placeCursor(x, y, p >= 1 ? 0 : Math.max(-14, Math.min(14, vx * 6)));
    });
  }

  async click() {
    this.cursorEl.classList.add("down");
    const ripple = h("div.stg-ripple", { style: { left: `${this.pos.x}px`, top: `${this.pos.y}px` } });
    this.desk.insertBefore(ripple, this.cursorEl);
    await this.wait(130);
    this.cursorEl.classList.remove("down");
    this.wait(650).then(() => ripple.remove());
  }

  idle() {
    this.cursorEl.classList.add("idle");
  }

  /* ---------- Keystroke overlay and annotation card ---------- */

  hudShow(keys, note) {
    const caps = keys.map((key) => h("kbd", { text: key }));
    this.hud.replaceChildren(...caps, ...(note ? [h("span.note", { text: note })] : []));
    this.hud.classList.add("shown");
    return caps;
  }

  hudHide() {
    this.hud.classList.remove("shown");
  }

  async press(keys, note, ms = 160) {
    const caps = this.hudShow(keys, note);
    caps.forEach((c) => c.classList.add("down"));
    await this.wait(ms);
    caps.forEach((c) => c.classList.remove("down"));
    return caps;
  }

  note(title, text, where = "top") {
    this.card.className = `stg-card ${where}`;
    this.card.replaceChildren(h("b", { text: title }), text ? h("span", { text }) : null);
    void this.card.offsetWidth;
    this.card.classList.add("shown");
  }

  noteHide() {
    this.card.classList.remove("shown");
  }

  /* ---------- Content helpers ---------- */

  mount(...nodes) {
    this.desk.replaceChildren(...nodes);
    if (this.cursorEl.isConnected || this._cursorWanted) this.desk.append(this.cursorEl);
  }

  lay(node) {
    if (this.cursorEl.isConnected) this.desk.insertBefore(node, this.cursorEl);
    else this.desk.append(node);
    return node;
  }

  /** Types text into el with a human cadence; returns when done. */
  async type(el, text, { cps = 22, caret = true, jitter = 0.55 } = {}) {
    const node = document.createTextNode("");
    const car = caret ? h("span.stg-caret") : null;
    el.append(node);
    if (car) el.append(car);
    const chars = [...text];
    for (let i = 0; i < chars.length; i++) {
      node.data += chars[i];
      const base = 1000 / cps;
      const pause = /[，。、：；,.;:]/.test(chars[i]) ? base * 3 : base;
      await this.wait(pause * (1 - jitter / 2 + Math.random() * jitter));
    }
    if (car) car.classList.add("blink");
    return car;
  }

  /** Streams lines of output, the way a CLI prints. */
  async print(container, lines, gap = 120) {
    for (const line of lines) {
      const el = typeof line === "string" ? h("div.out", { text: line }) : line;
      container.append(el);
      appear(el, 260);
      await this.wait(gap);
    }
  }
}

/** Spring-ish entrance without the clock: used for UI that pops into place. */
export function appear(el, dur = 520, from = "translateY(10px) scale(0.98)") {
  el.animate(
    [
      { opacity: 0, transform: from, filter: "blur(4px)" },
      { opacity: 1, transform: "none", filter: "blur(0px)" },
    ],
    { duration: dur, easing: "cubic-bezier(0.2, 0.9, 0.25, 1.15)", fill: "backwards" },
  );
  return el;
}

export function vanish(el, dur = 260) {
  const a = el.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.97)" }], { duration: dur, fill: "forwards", easing: "ease-in" });
  a.finished.then(() => el.remove()).catch(() => {});
}

/* ---------- Shared mock components ---------- */

export function lights() {
  return h("span.lights", null, h("i"), h("i"), h("i"));
}

export function appWindow(title, { dark = false, cls = "", icon: ic = null } = {}, ...content) {
  return h(
    `div.mw${dark ? ".dark" : ""}${cls ? "." + cls : ""}`,
    null,
    h("div.mw-bar", null, lights(), h("span.mw-title", null, ic, title)),
    h("div.mw-body", null, content),
  );
}

export function menubar(app, items = ["文件", "编辑", "显示", "窗口"], clock = "周三 21:05") {
  return h("div.menubar", null, h("span.apple", { html: "&#xF8FF;" }), h("b", { text: app }), items.map((t) => h("span", { text: t })), h("span.sp"), h("span", { text: clock }));
}

export function toggle(on) {
  return h(`span.sw${on ? ".on" : ""}`, null, h("i"));
}
