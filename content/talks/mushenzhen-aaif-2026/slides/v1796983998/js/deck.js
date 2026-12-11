/*
 * Deck runtime: 1920 × 1080 slides scaled to the window, keyboard and click
 * navigation, crossfade and magic-move transitions, scenes that start when a
 * slide arrives and stop when it leaves, sub-steps a scene can consume, a
 * notes overlay (N) and a presenter window (P) kept in sync over a
 * BroadcastChannel.
 */
import { SCENES } from "./scenes/index.js";
import { mountMobileGuide } from "/talks/_shared/mobile-guide.js";
import { mountDeckConsole } from "/talks/_shared/deck-console.js";

const deck = document.getElementById("deck");
const slides = [...deck.querySelectorAll(":scope > section")];
const presenter = new URLSearchParams(location.search).has("presenter");
const locale = document.documentElement.lang.split("-")[0];
const presenterCopy = {
  zh: { next: "下一页：", end: "结束" },
  en: { next: "Next: ", end: "End" },
}[locale];
/* reduced motion: every scene jumps straight to its finished frame */
if (matchMedia("(prefers-reduced-motion: reduce)").matches) window.STAGE_FAST = true;
slides.forEach((s, i) => s.querySelectorAll(".pg").forEach((el) => (el.textContent = String(i + 1))));
const channel = "BroadcastChannel" in window ? new BroadcastChannel("mushenzhen-deck") : null;
let index = -1;
let running = [];

function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  deck.style.transform = `translate(-50%, -50%) scale(${k})`;
}
addEventListener("resize", fit);
fit();

function restartSvg(slide) {
  slide.querySelectorAll("svg").forEach((svg) => {
    if (svg.setCurrentTime) {
      svg.setCurrentTime(0);
      svg.unpauseAnimations?.();
    }
  });
}

function stopScenes() {
  running.forEach((ctl) => ctl?.stop?.());
  running = [];
}

function startScenes(slide) {
  stopScenes();
  slide.querySelectorAll("[data-scene]").forEach((host) => {
    const make = SCENES[host.dataset.scene];
    if (!make) return;
    try {
      running.push(make(host, { slide }));
    } catch (err) {
      console.error(err);
    }
  });
}

function magicFrom(prev, next) {
  if (!prev || prev.dataset.transition !== "magic") return [];
  const pairs = [];
  next.querySelectorAll("[data-magic]").forEach((el) => {
    const twin = prev.querySelector(`[data-magic="${el.dataset.magic}"]`);
    if (twin) pairs.push([twin.getBoundingClientRect(), el]);
  });
  return pairs;
}

function go(n, { silent = false } = {}) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  if (n === index) return;
  const prev = slides[index];
  const next = slides[n];
  const pairs = prev ? magicFrom(prev, next) : [];
  const deckRect = deck.getBoundingClientRect();
  const k = deckRect.width / 1920;
  stopScenes();
  slides.forEach((s) => s.classList.remove("leaving"));
  if (prev) {
    prev.classList.remove("active");
    prev.classList.add("leaving");
    prev.addEventListener("animationend", () => prev.classList.remove("leaving"), { once: true });
  }
  next.classList.add("active");
  restartSvg(next);
  index = n;
  history.replaceState(null, "", `#${n + 1}`);
  for (const [from, el] of pairs) {
    const to = el.getBoundingClientRect();
    const dx = (from.left - to.left) / k;
    const dy = (from.top - to.top) / k;
    const sx = from.width / to.width;
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx})`, transformOrigin: "0 0" },
        { transform: "none", transformOrigin: "0 0" },
      ],
      { duration: 1100, easing: "cubic-bezier(0.65, 0, 0.2, 1)" },
    );
  }
  startScenes(next);
  updateChrome();
  if (!silent && channel) channel.postMessage({ type: "go", index: n });
}

function step(dir) {
  for (const ctl of running) {
    if (ctl && typeof ctl.step === "function" && ctl.step(dir)) return;
  }
  go(index + dir);
}

/* ---------- chrome: progress, notes ---------- */

const progress = document.getElementById("progress");
const notes = document.getElementById("notes");
function updateChrome() {
  progress.style.transform = `scaleX(${(index + 1) / slides.length})`;
  const aside = slides[index].querySelector("aside");
  notes.querySelector(".txt").textContent = aside ? aside.textContent.trim() : "";
  notes.querySelector(".pos").textContent = `${index + 1} / ${slides.length}`;
  if (presenter) renderPresenter();
  deckConsole?.changed();
}

const interactive = "a, button, input, select, textarea, [contenteditable], [role='button']";

addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest(interactive) || document.querySelector("dialog[open]")) return;
  const k = e.key;
  if (["ArrowRight", "PageDown", " ", "Enter"].includes(k)) {
    e.preventDefault();
    step(1);
  } else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) {
    e.preventDefault();
    step(-1);
  } else if (k === "Home") go(0);
  else if (k === "End") go(slides.length - 1);
  else if (k === "n" || k === "N") document.body.classList.toggle("show-notes");
  else if (k === "r" || k === "R") replay();
  else if (k === "f" || k === "F") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  else if ((k === "p" || k === "P") && !presenter) openPresenter();
});

function openPresenter() {
  window.open(`${location.pathname}?presenter#${index + 1}`, "presenter", "width=1280,height=800");
}

const mobileHandlesTaps = !presenter && mountMobileGuide({ step, locale });
let clickToAdvance = true;
deck.addEventListener("click", (e) => {
  if (!clickToAdvance || mobileHandlesTaps || e.defaultPrevented || e.target.closest(interactive)) return;
  const x = e.clientX / innerWidth;
  step(x < 0.25 ? -1 : 1);
});

function replay() {
  const n = index;
  index = -1;
  slides[n].classList.remove("active");
  void slides[n].offsetWidth;
  go(n, { silent: true });
}

if (channel) {
  channel.onmessage = ({ data }) => {
    if (data.type === "go" && data.index !== index) go(data.index, { silent: true });
  };
}

/* ---------- presenter window ---------- */

let started = Date.now();
function renderPresenter() {
  const box = document.getElementById("presenter");
  const nextSlide = slides[index + 1];
  const title = (s) => (s ? (s.querySelector("h1,h2")?.textContent || s.id).trim() : presenterCopy.end);
  box.querySelector(".now").textContent = `${index + 1} / ${slides.length} · ${title(slides[index])}`;
  box.querySelector(".next").textContent = `${presenterCopy.next}${title(nextSlide)}`;
  box.querySelector(".body").textContent = slides[index].querySelector("aside")?.textContent.trim() || "";
}
if (presenter) {
  document.body.classList.add("presenter-mode");
  setInterval(() => {
    const s = Math.floor((Date.now() - started) / 1000);
    document.querySelector("#presenter .clock").textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }, 500);
  document.querySelector("#presenter .clock").addEventListener("click", () => (started = Date.now()));
}

/* ---------- shared console: Esc overview, settings, phone remote ---------- */

/* How long a still's scenes get to settle; most finish in a few frames, the hand-timed ones keep their first beats. */
const STILL_MS = 1500;

/* A slide with scenes, played offscreen to its finished frame, for the console's previews. */
async function still(slide) {
  const hosts = slide.querySelectorAll("[data-scene]");
  if (hosts.length === 0) return null;
  const copy = slide.cloneNode(true);
  copy.removeAttribute("id");
  copy.classList.remove("leaving");
  copy.classList.add("active");
  copy.inert = true;
  Object.assign(copy.style, { visibility: "hidden", pointerEvents: "none", zIndex: "-1" });
  deck.append(copy);
  const controls = [...copy.querySelectorAll("[data-scene]")].map((host) => SCENES[host.dataset.scene]?.(host, { slide: copy, still: true }));
  await new Promise((resolve) => setTimeout(resolve, STILL_MS));
  controls.forEach((ctl) => ctl?.stop?.());
  copy.remove();
  copy.inert = false;
  for (const name of ["visibility", "pointer-events", "z-index"]) copy.style.removeProperty(name);
  return copy;
}

const deckConsole = presenter
  ? null
  : mountDeckConsole({
      locale,
      stage: deck,
      size: { width: 1920, height: 1080 },
      slides,
      index: () => index,
      go: (n) => go(n),
      step,
      options: {
        notes: { get: () => document.body.classList.contains("show-notes"), set: (on) => document.body.classList.toggle("show-notes", on) },
        progress: { get: () => !progress.hidden, set: (on) => (progress.hidden = !on) },
        clickToAdvance: { get: () => clickToAdvance, set: (on) => (clickToAdvance = on) },
        reducedMotion: { get: () => Boolean(window.STAGE_FAST), set: (on) => (window.STAGE_FAST = on) },
      },
      actions: { presenter: openPresenter, replay },
      still,
    });

window.deckGo = (n) => go(n - 1);
const start = parseInt(location.hash.slice(1), 10);
go(Number.isFinite(start) ? start - 1 : 0, { silent: true });
