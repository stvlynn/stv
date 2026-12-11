/**
 * Mobile onboarding and tap navigation for /talks decks.
 *
 * Usage (ES module):
 *
 *   import { mountMobileGuide } from '/talks/_shared/mobile-guide.js';
 *   const touchHandled = mountMobileGuide({ step: (delta) => go(delta), locale: 'en' });
 *   if (!touchHandled) document.addEventListener('click', legacyMouseHandler);
 *
 * Returns `true` on a mobile touch device: the guide owns tap navigation there
 * (left half → step(-1), right half → step(+1)) and the caller must skip its own
 * click handler so a tap does not move twice. Returns `false` elsewhere.
 *
 * On the first entry per tab it opens a modal dialog: a rotating phone while the
 * page is portrait, then the left/right tap instructions once the viewport turns
 * landscape or the motion sensor reports a stable landscape grip. Every step can
 * be skipped.
 *
 * Motion access is requested proactively, with no dedicated control. Where the
 * browser gates it behind `DeviceMotionEvent.requestPermission()` (iOS WebKit),
 * the request runs as the rotate step opens; if it is refused for lack of a user
 * gesture, it is retried once on the next ordinary tap inside the guide. Motion
 * access only adds sensor detection: viewport rotation always works without it.
 */

/** All user-facing copy, per supported locale. */
const STRINGS = {
  en: {
    rotateTitle: 'Turn your phone sideways',
    rotateBody: 'Slides are easier to read in landscape.',
    tapTitle: 'Tap to change slides',
    tapBody: 'Tap the right half for the next slide and the left half for the previous one.',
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
const COARSE_QUERY = '(pointer: coarse)';
const NO_HOVER_QUERY = '(hover: none)';
const HANDHELD_QUERY = '(max-width: 1024px), (max-height: 600px)';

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
  const strings = STRINGS[resolveLocale(locale)];

  if (!isMobileTouch()) return false;
  if (mounted) return true;
  mounted = true;

  const guide = { open: false };
  installTapNavigation(step, () => guide.open);

  if (!hasSeenGuide()) {
    loadStyles().then(
      () => openGuide(strings, resolveLocale(locale), guide),
      (error) => console.error('mobile-guide: stylesheet failed to load', error),
    );
  }
  return true;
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

function isMobileTouch() {
  const hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  if (!hasTouch) return false;
  const coarse = matchMedia(COARSE_QUERY).matches;
  const noHover = matchMedia(NO_HOVER_QUERY).matches;
  const handheld = matchMedia(HANDHELD_QUERY).matches;
  return coarse && (noHover || handheld);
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
 * Proactive motion permission for the rotate step: one immediate request, plus
 * at most one automatic retry on the first ordinary trusted tap when the first
 * call was refused for lack of user activation. Taps on buttons (Skip) never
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
      if (isButtonTarget(event)) return; // dismissing the guide, not an ordinary tap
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

/* ------------------------------------------------------------------------ */
/* Dialog                                                                   */
/* ------------------------------------------------------------------------ */

function openGuide(strings, locale, guide) {
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const portrait = matchMedia(PORTRAIT_QUERY);
  let phase = null;

  const visual = el('div', { class: 'mg-visual', 'aria-hidden': 'true' });
  const title = el('h2', { id: TITLE_ID, class: 'mg-title' });
  const body = el('p', { id: BODY_ID, class: 'mg-body' });
  const actions = el('div', { class: 'mg-actions' });
  const text = el('div', { class: 'mg-text' }, [title, body, actions]);

  const dialog = el(
    'dialog',
    {
      class: 'mg-dialog',
      lang: locale,
      'data-mobile-guide': '',
      'aria-labelledby': TITLE_ID,
      'aria-describedby': BODY_ID,
    },
    [el('div', { class: 'mg-content' }, [visual, text])],
  );

  const skipButton = button(strings.skip, 'mg-button mg-button--quiet', close);
  const doneButton = button(strings.done, 'mg-button mg-button--primary', close);
  doneButton.setAttribute('aria-describedby', BODY_ID);

  const support = motionSupport();
  const detector = createRotationDetector(() => showTap());
  const motionPermission = createMotionPermission(() => detector.start());

  function showRotate() {
    phase = 'rotate';
    dialog.dataset.phase = phase;
    title.textContent = strings.rotateTitle;
    body.textContent = strings.rotateBody;
    visual.replaceChildren(rotateVisual());
    actions.replaceChildren(skipButton);
    if (support === 'available') detector.start();
    else if (support === 'permission') motionPermission.start();
  }

  function showTap() {
    if (phase === 'tap') return;
    phase = 'tap';
    dialog.dataset.phase = phase;
    motionPermission.cancel();
    detector.stop();
    title.textContent = strings.tapTitle;
    body.textContent = strings.tapBody;
    visual.replaceChildren(tapVisual(strings));
    actions.replaceChildren(skipButton, doneButton);
    if (dialog.open) doneButton.focus();
  }

  function onOrientationChange(event) {
    if (!event.matches) showTap();
  }

  function cleanup() {
    if (!guide.open) return;
    guide.open = false;
    motionPermission.cancel();
    detector.stop();
    portrait.removeEventListener('change', onOrientationChange);
    dialog.remove();
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  }

  function close() {
    if (dialog.open) dialog.close();
    cleanup();
  }

  // Escape and the Android back gesture skip the guide.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', cleanup);

  if (portrait.matches) showRotate();
  else showTap();
  portrait.addEventListener('change', onOrientationChange);

  document.body.append(dialog);
  guide.open = true;
  markGuideSeen();
  dialog.showModal();
  (phase === 'tap' ? doneButton : skipButton).focus();
}

function rotateVisual() {
  const wrap = el('div', { class: 'mg-rotate' });
  wrap.innerHTML =
    '<div class="mg-phone"><span class="mg-phone__speaker"></span></div>' +
    '<svg class="mg-arrow" viewBox="0 0 48 48" fill="none" stroke="currentColor" ' +
    'stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 30a14 14 0 0 1 22-16"/><path d="M35 6v9h-9"/></svg>';
  return wrap;
}

function tapVisual(strings) {
  const zone = (modifier, label) =>
    el('div', { class: `mg-zone mg-zone--${modifier}` }, [
      el('span', { class: 'mg-ripple' }),
      el('span', { class: 'mg-zone__label' }, [label]),
    ]);
  return el('div', { class: 'mg-device' }, [
    zone('prev', strings.previous),
    zone('next', strings.next),
  ]);
}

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
