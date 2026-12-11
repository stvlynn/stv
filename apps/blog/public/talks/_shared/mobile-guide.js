/**
 * First-entry onboarding and tap navigation for /talks decks.
 *
 * Usage (ES module):
 *
 *   import { mountMobileGuide } from '/talks/_shared/mobile-guide.js';
 *   const touchHandled = mountMobileGuide({ step: (delta) => go(delta), locale: 'en' });
 *   if (!touchHandled) document.addEventListener('click', legacyMouseHandler);
 *
 * Returns `true` on a mobile device (detected from the user agent): the guide
 * owns tap navigation there (left half → step(-1), right half → step(+1)) and
 * the caller must skip its own click handler so a tap does not move twice.
 * Returns `false` elsewhere.
 *
 * On the first entry per tab it covers the deck with a full-screen translucent
 * overlay:
 *
 * - Mobile: a rotating phone while the page is portrait (Skip / Next), then the
 *   left/right tap zones once the viewport turns landscape, the motion sensor
 *   reports a stable landscape grip, or the reader presses Next. Tapping a zone
 *   closes the guide and moves in that direction.
 * - Desktop: the arrow-key hint. An arrow key closes it and still moves.
 *
 * Motion access is requested as soon as a mobile user agent is detected, with no
 * dedicated control. Where the browser gates it behind a user gesture
 * (`DeviceMotionEvent.requestPermission()` on iOS WebKit) the first request is
 * refused and retried once on the next ordinary tap. Motion access only adds
 * sensor detection: viewport rotation always works without it.
 */

/** All user-facing copy, per supported locale. */
const STRINGS = {
  en: {
    rotateTitle: 'Turn your phone sideways',
    rotateBody: 'Slides are easier to read in landscape.',
    tapTitle: 'Tap to change slides',
    tapBody: 'Tap the right half for the next slide and the left half for the previous one.',
    keysTitle: 'Use the arrow keys to change slides',
    keysBody: 'Press → or click for the next slide, and ← for the previous one.',
    previous: 'Previous',
    next: 'Next',
    skip: 'Skip',
    done: 'Got it',
  },
  zh: {
    rotateTitle: '把手机横过来',
    rotateBody: '横屏看演讲更清楚。',
    tapTitle: '轻点翻页',
    tapBody: '轻点右半边到下一页，轻点左半边回到上一页。',
    keysTitle: '用方向键翻页',
    keysBody: '按 → 或单击到下一页，按 ← 回到上一页。',
    previous: '上一页',
    next: '下一页',
    skip: '跳过',
    done: '知道了',
  },
};

const SEEN_KEY = 'talks:mobile-guide:seen';
const STYLE_ID = 'talks-mobile-guide-style';
const TITLE_ID = 'talks-mobile-guide-title';
const BODY_ID = 'talks-mobile-guide-body';

const PORTRAIT_QUERY = '(orientation: portrait)';
const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|OpenHarmony/i;

/** Desktop keys that close the hint and then reach the deck as usual. */
const PASS_THROUGH_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown']);

/** Taps on these (or inside them) are never treated as slide navigation. */
const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'details',
  'video',
  'audio',
  'iframe',
  'object',
  'embed',
  'dialog',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="slider"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[tabindex]:not([tabindex="-1"])',
  '[data-mobile-guide]',
  '[data-no-tap-nav]',
].join(',');

/**
 * Thresholds for `accelerationIncludingGravity` (m/s²). A reading counts as a
 * landscape grip only when it looks like gravity (magnitude near 9.81), the
 * phone is upright rather than flat, gravity runs along the x axis, and the
 * readings stay steady for a while.
 */
const GRAVITY = {
  minMagnitude: 7.5,
  maxMagnitude: 12,
  maxFlatRatio: 0.6, // |z| / |g| above this means the phone lies flat
  minAxisRatio: 0.75, // |x| / |g| must dominate in landscape
  maxCrossRatio: 0.5, // |y| / |g| must stay small in landscape
  maxJitter: 1.5, // max spread per axis within the window
  windowMs: 450,
  minSamples: 6,
};

/** A touch that travels further than this (px) is a drag, not a tap. */
const TAP_SLOP = 10;

let mounted = false;
let seenInMemory = false;

/**
 * @param {{ step: (delta: -1 | 1) => void, locale: 'en' | 'zh' }} options
 * @returns {boolean} `true` when this module handles touch navigation.
 */
export function mountMobileGuide({ step, locale } = {}) {
  if (typeof step !== 'function') {
    throw new TypeError('mountMobileGuide: `step` must be a function');
  }
  const lang = resolveLocale(locale);
  const strings = STRINGS[lang];
  const mobile = isMobileDevice();

  if (mounted) return mobile;
  mounted = true;

  const guide = { open: false };
  if (mobile) installTapNavigation(step, () => guide.open);

  if (!hasSeenGuide()) {
    // Ask for motion right away; the rotate step only reads the result.
    const grip = mobile && matchMedia(PORTRAIT_QUERY).matches ? watchLandscapeGrip() : null;
    const open = mobile ? openMobileGuide : openDesktopGuide;
    loadStyles().then(
      () => open({ strings, locale: lang, guide, step, grip }),
      (error) => {
        grip?.stop();
        console.error('mobile-guide: stylesheet failed to load', error);
      },
    );
  }
  return mobile;
}

function resolveLocale(locale) {
  const base = String(locale ?? '').toLowerCase().split('-')[0];
  if (!Object.hasOwn(STRINGS, base)) {
    throw new RangeError(`mountMobileGuide: unsupported locale "${locale}" (expected en or zh)`);
  }
  return base;
}

/* ------------------------------------------------------------------------ */
/* Device detection                                                         */
/* ------------------------------------------------------------------------ */

function isMobileDevice() {
  if (navigator.userAgentData?.mobile) return true;
  const ua = navigator.userAgent;
  if (MOBILE_UA.test(ua)) return true;
  // iPadOS reports a desktop Safari user agent; multi-touch gives it away.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

/* ------------------------------------------------------------------------ */
/* Per-tab "seen" flag                                                      */
/* ------------------------------------------------------------------------ */

// sessionStorage throws when storage is blocked (e.g. some private modes);
// the flag then lives for the page only, which is the closest per-tab scope left.
function hasSeenGuide() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch (error) {
    console.warn('mobile-guide: sessionStorage unavailable', error);
    return seenInMemory;
  }
}

function markGuideSeen() {
  seenInMemory = true;
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch (error) {
    console.warn('mobile-guide: sessionStorage unavailable', error);
  }
}

/* ------------------------------------------------------------------------ */
/* Stylesheet                                                               */
/* ------------------------------------------------------------------------ */

function loadStyles() {
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    return existing.sheet ? Promise.resolve() : waitForLink(existing);
  }
  const link = document.createElement('link');
  link.id = STYLE_ID;
  link.rel = 'stylesheet';
  link.href = new URL('./mobile-guide.css', import.meta.url).href;
  const ready = waitForLink(link);
  document.head.append(link);
  return ready;
}

function waitForLink(link) {
  return new Promise((resolve, reject) => {
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', (event) => reject(event), { once: true });
  });
}

/* ------------------------------------------------------------------------ */
/* Tap navigation                                                           */
/* ------------------------------------------------------------------------ */

function installTapNavigation(step, isGuideOpen) {
  const seen = new WeakSet();

  window.addEventListener(
    'click',
    (event) => {
      // One navigation per event, however many times it is observed.
      if (seen.has(event)) return;
      seen.add(event);

      if (isGuideOpen()) return;
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // detail === 0: keyboard activation or a script-dispatched click, not a tap.
      if (event.detail === 0) return;
      if (isInteractiveTarget(event)) return;
      if (hasTextSelection()) return;

      event.preventDefault();
      step(event.clientX < window.innerWidth / 2 ? -1 : 1);
    },
    { capture: true },
  );
}

function isInteractiveTarget(event) {
  return event
    .composedPath()
    .some((node) => node instanceof Element && node.matches(INTERACTIVE_SELECTOR));
}

function hasTextSelection() {
  const selection = window.getSelection();
  return Boolean(selection && !selection.isCollapsed && selection.toString().trim());
}

/* ------------------------------------------------------------------------ */
/* Rotation detection (devicemotion)                                        */
/* ------------------------------------------------------------------------ */

function createRotationDetector(onLandscape) {
  let samples = [];
  let listening = false;

  function reset() {
    samples = [];
  }

  function onMotion(event) {
    const gravity = event.accelerationIncludingGravity;
    if (!gravity) return reset();

    const { x, y, z } = gravity;
    if (![x, y, z].every((value) => typeof value === 'number' && Number.isFinite(value))) {
      return reset();
    }

    const magnitude = Math.hypot(x, y, z);
    // Not gravity: missing sensor (zeros), shaking or a bogus source.
    if (magnitude < GRAVITY.minMagnitude || magnitude > GRAVITY.maxMagnitude) return reset();
    // Lying flat: orientation is meaningless.
    if (Math.abs(z) / magnitude > GRAVITY.maxFlatRatio) return reset();
    // Not a landscape grip.
    if (Math.abs(x) / magnitude < GRAVITY.minAxisRatio) return reset();
    if (Math.abs(y) / magnitude > GRAVITY.maxCrossRatio) return reset();

    const time = event.timeStamp || performance.now();
    samples.push({ time, x, y, z });

    // Noisy: restart the window from the newest reading.
    if (spread(samples) > GRAVITY.maxJitter) samples = samples.slice(-1);

    const duration = time - samples[0].time;
    if (samples.length >= GRAVITY.minSamples && duration >= GRAVITY.windowMs) {
      stop();
      onLandscape();
    }
  }

  function start() {
    if (listening) return;
    listening = true;
    reset();
    window.addEventListener('devicemotion', onMotion);
  }

  function stop() {
    if (!listening) return;
    listening = false;
    reset();
    window.removeEventListener('devicemotion', onMotion);
  }

  return { start, stop };
}

function spread(samples) {
  let max = 0;
  for (const axis of ['x', 'y', 'z']) {
    const values = samples.map((sample) => sample[axis]);
    max = Math.max(max, Math.max(...values) - Math.min(...values));
  }
  return max;
}

function motionSupport() {
  if (typeof window.DeviceMotionEvent !== 'function') return 'none';
  if (typeof window.DeviceMotionEvent.requestPermission === 'function') return 'permission';
  return 'available';
}

/**
 * Calls `DeviceMotionEvent.requestPermission()` synchronously (so a caller inside
 * a gesture handler keeps its transient activation) and settles to one of
 * 'granted' | 'denied' | 'needs-activation'. Never rejects.
 */
function requestMotionPermission() {
  let request;
  try {
    request = window.DeviceMotionEvent.requestPermission();
  } catch (error) {
    return Promise.resolve(classifyPermissionError(error));
  }
  return Promise.resolve(request).then(
    (state) => (state === 'granted' ? 'granted' : 'denied'),
    classifyPermissionError,
  );
}

// WebKit rejects with NotAllowedError when the call lacks a user gesture: an
// expected outcome, not a fault. Anything else is unexpected and worth a warning.
function classifyPermissionError(error) {
  if (error && error.name === 'NotAllowedError') return 'needs-activation';
  console.warn('mobile-guide: motion permission request failed', error);
  return 'denied';
}

/**
 * Proactive motion permission: one immediate request, plus at most one
 * automatic retry on the first ordinary trusted tap when the first call was
 * refused for lack of user activation. Taps on buttons (Skip, Next) never
 * trigger the retry. `cancel()` drops the pending retry and ignores any answer
 * still in flight.
 */
function createMotionPermission(onGranted) {
  let generation = 0;
  let disarmRetry = null;

  function request(ticket) {
    return requestMotionPermission().then((result) => {
      if (ticket === generation && result === 'granted') onGranted();
      return result;
    });
  }

  function start() {
    cancel();
    const ticket = generation;
    request(ticket).then((result) => {
      if (ticket === generation && result === 'needs-activation') armRetry(ticket);
    });
  }

  function armRetry(ticket) {
    // WebKit grants activation on touchend; pointerup covers touch input on
    // engines without touch events.
    const touch = 'ontouchend' in window;
    const startType = touch ? 'touchstart' : 'pointerdown';
    const endType = touch ? 'touchend' : 'pointerup';
    let origin = null;

    const point = (event) => (touch ? event.changedTouches[0] : event);
    const isTouchInput = (event) => touch || event.pointerType === 'touch';

    function onStart(event) {
      if (!event.isTrusted || !isTouchInput(event)) return;
      const { clientX, clientY } = point(event);
      origin = { x: clientX, y: clientY };
    }

    function onEnd(event) {
      if (!event.isTrusted || !isTouchInput(event)) return;
      const start = origin;
      origin = null;
      if (!start) return;
      if (touch && event.touches.length > 0) return; // still a multi-touch gesture
      const { clientX, clientY } = point(event);
      if (Math.hypot(clientX - start.x, clientY - start.y) > TAP_SLOP) return;
      if (isButtonTarget(event)) return; // leaving the rotate step, not an ordinary tap
      disarm();
      request(ticket);
    }

    const options = { capture: true, passive: true };
    window.addEventListener(startType, onStart, options);
    window.addEventListener(endType, onEnd, options);
    disarmRetry = () => {
      window.removeEventListener(startType, onStart, options);
      window.removeEventListener(endType, onEnd, options);
    };
  }

  function disarm() {
    if (!disarmRetry) return;
    disarmRetry();
    disarmRetry = null;
  }

  function cancel() {
    generation += 1;
    disarm();
  }

  return { start, cancel };
}

function isButtonTarget(event) {
  return event
    .composedPath()
    .some((node) => node instanceof Element && node.matches('button, [role="button"]'));
}

/**
 * Starts motion-based landscape detection now. `detected` turns true once the
 * phone is held sideways; `onDetected` registers the single listener for that.
 */
function watchLandscapeGrip() {
  let detected = false;
  let listener = null;
  const detector = createRotationDetector(() => {
    detected = true;
    listener?.();
  });
  const permission = createMotionPermission(() => detector.start());

  const support = motionSupport();
  if (support === 'available') detector.start();
  else if (support === 'permission') permission.start();

  return {
    get detected() {
      return detected;
    },
    onDetected(callback) {
      listener = callback;
    },
    stop() {
      listener = null;
      permission.cancel();
      detector.stop();
    },
  };
}

/* ------------------------------------------------------------------------ */
/* Overlay                                                                  */
/* ------------------------------------------------------------------------ */

/**
 * A full-screen modal overlay with one phase shown at a time. The overlay
 * itself takes focus on open, so no button shows a focus ring until the reader
 * moves focus with the keyboard.
 */
function createOverlay({ locale, guide, onCleanup }) {
  const stage = el('div', { class: 'mg-stage', 'aria-hidden': 'true' });
  const title = el('h2', { id: TITLE_ID, class: 'mg-title' });
  const body = el('p', { id: BODY_ID, class: 'mg-body' });
  const actions = el('div', { class: 'mg-actions' });

  const dialog = el(
    'dialog',
    {
      class: 'mg-overlay',
      lang: locale,
      tabindex: '-1',
      autofocus: '',
      'data-mobile-guide': '',
      'aria-labelledby': TITLE_ID,
      'aria-describedby': BODY_ID,
    },
    [stage, el('div', { class: 'mg-text' }, [title, body, actions])],
  );

  function show({ phase, heading, text, visual, interactive = false, buttons }) {
    const focusLost = dialog.open && dialog.contains(document.activeElement) && document.activeElement !== dialog;
    dialog.dataset.phase = phase;
    title.textContent = heading;
    body.textContent = text;
    stage.toggleAttribute('aria-hidden', !interactive);
    stage.replaceChildren(visual);
    actions.replaceChildren(...buttons);
    if (focusLost && !dialog.contains(document.activeElement)) {
      dialog.focus({ preventScroll: true });
    }
  }

  function cleanup() {
    if (!guide.open) return;
    guide.open = false;
    onCleanup();
    dialog.remove();
  }

  function close() {
    if (dialog.open) dialog.close();
    cleanup();
  }

  // Escape and the Android back gesture close the guide.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', cleanup);

  function open() {
    document.body.append(dialog);
    guide.open = true;
    markGuideSeen();
    dialog.showModal();
    dialog.focus({ preventScroll: true });
  }

  return { dialog, show, close, open };
}

/* ------------------------------------------------------------------------ */
/* Mobile guide                                                             */
/* ------------------------------------------------------------------------ */

function openMobileGuide({ strings, locale, guide, step, grip }) {
  const portrait = matchMedia(PORTRAIT_QUERY);
  let phase = null;

  const overlay = createOverlay({ locale, guide, onCleanup: stopWatching });
  const skipButton = button(strings.skip, 'mg-button mg-button--outline', overlay.close);
  const nextButton = button(strings.next, 'mg-button mg-button--solid', showTap);
  const doneButton = button(strings.done, 'mg-button mg-button--solid', overlay.close);

  function showRotate() {
    phase = 'rotate';
    overlay.show({
      phase,
      heading: strings.rotateTitle,
      text: strings.rotateBody,
      visual: rotateVisual(),
      buttons: [skipButton, nextButton],
    });
  }

  function showTap() {
    if (phase === 'tap') return;
    phase = 'tap';
    stopWatching();
    overlay.show({
      phase,
      heading: strings.tapTitle,
      text: strings.tapBody,
      visual: tapZones(strings, (delta) => {
        overlay.close();
        step(delta);
      }),
      interactive: true,
      buttons: [doneButton],
    });
  }

  function onOrientationChange(event) {
    if (!event.matches) showTap();
  }

  function stopWatching() {
    grip?.stop();
    portrait.removeEventListener('change', onOrientationChange);
  }

  if (portrait.matches && !grip?.detected) {
    showRotate();
    portrait.addEventListener('change', onOrientationChange);
    grip?.onDetected(showTap);
  } else {
    showTap();
  }
  overlay.open();
}

function rotateVisual() {
  // Phone turns 90° clockwise about (60, 60); the 90° arc runs clockwise over
  // the top with its arrowhead aligned to the incoming curve.
  const wrap = el('div', { class: 'mg-rotate' });
  wrap.innerHTML =
    '<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" ' +
    'stroke-linecap="round" stroke-linejoin="round">' +
    '<path class="mg-rotate__arrow" stroke-width="4" ' +
    'd="M26.06 26.06A48 48 0 0 1 93.94 26.06M91.64 16.84L93.94 26.06L84.46 25.4"/>' +
    '<g class="mg-rotate__phone">' +
    '<rect class="mg-rotate__body" x="42" y="28" width="36" height="64" rx="7" stroke-width="4"/>' +
    '<path d="M56 35h8" stroke-width="3"/>' +
    '</g></svg>';
  return wrap;
}

function tapZones(strings, onStep) {
  const zone = (modifier, label, delta) => {
    const node = el('button', { type: 'button', class: `mg-zone mg-zone--${modifier}` }, [
      el('span', { class: 'mg-ripple', 'aria-hidden': 'true' }),
      el('span', { class: 'mg-zone__label' }, [label]),
    ]);
    node.addEventListener('click', () => onStep(delta));
    return node;
  };
  return el('div', { class: 'mg-zones' }, [
    zone('prev', strings.previous, -1),
    zone('next', strings.next, 1),
  ]);
}

/* ------------------------------------------------------------------------ */
/* Desktop guide                                                            */
/* ------------------------------------------------------------------------ */

function openDesktopGuide({ strings, locale, guide }) {
  const overlay = createOverlay({ locale, guide, onCleanup });
  const doneButton = button(strings.done, 'mg-button mg-button--solid', overlay.close);

  overlay.show({
    phase: 'keys',
    heading: strings.keysTitle,
    text: strings.keysBody,
    visual: keysVisual(),
    buttons: [doneButton],
  });

  // Runs before the deck's own listener, which ignores keys while a dialog is
  // open: closing first lets the same arrow/page key change the slide.
  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (PASS_THROUGH_KEYS.has(event.key)) {
      overlay.close();
    } else if ((event.key === ' ' || event.key === 'Enter') && !isButtonTarget(event)) {
      event.preventDefault();
      overlay.close();
    }
  }

  function onClick(event) {
    if (!isButtonTarget(event)) overlay.close();
  }

  function onCleanup() {
    window.removeEventListener('keydown', onKeyDown, true);
  }

  window.addEventListener('keydown', onKeyDown, true);
  overlay.dialog.addEventListener('click', onClick);
  overlay.open();
}

function keysVisual() {
  const key = (modifier, path) => {
    const node = el('span', { class: `mg-key mg-key--${modifier}` });
    node.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" ' +
      `stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    return node;
  };
  return el('div', { class: 'mg-keys' }, [
    key('prev', 'M19 12H5M11 6l-6 6 6 6'),
    key('next', 'M5 12h14M13 6l6 6-6 6'),
  ]);
}

/* ------------------------------------------------------------------------ */
/* DOM helpers                                                              */
/* ------------------------------------------------------------------------ */

function button(label, className, onClick) {
  const node = el('button', { type: 'button', class: className }, [label]);
  node.addEventListener('click', onClick);
  return node;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
