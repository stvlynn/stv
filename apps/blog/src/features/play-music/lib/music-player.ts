import { activeLine, clock, showsTranslation } from '@entities/track';
import { prefersReducedMotion } from '@shared/lib';
import { PlayerState, YouTubeEmbed } from '@stv/music/youtube-embed';

/** How close the player may come to the window before its iframe loads. */
const PRELOAD_MARGIN = '400px';
/** Where the sung line sits in the lyrics, as a share of their height. */
const FOCUS = 0.38;

interface Line {
  time: number;
  element: HTMLElement;
}

/**
 * Wires the music player a post or page renders (`MusicPlayer.astro`): the
 * YouTube player loads as the card nears the window, the play buttons, the
 * position slider and the lyrics follow it, and a line of lyrics seeks there.
 * While the card is out of view after the song has started, the dock carries
 * the line being sung. Returns a cleanup for the client router.
 */
export function initMusicPlayer(): (() => void) | void {
  const root = document.querySelector<HTMLElement>('[data-music-player]');
  const dock = document.querySelector<HTMLElement>('[data-music-dock]');
  if (!root || !dock) return;

  const screen = root.querySelector<HTMLElement>('[data-screen]')!;
  const slider = root.querySelector<HTMLInputElement>('[data-seek]')!;
  const elapsed = root.querySelector<HTMLElement>('[data-elapsed]')!;
  const viewport = root.querySelector<HTMLElement>('[data-lyrics-viewport]');
  const lines: Line[] = [...root.querySelectorAll<HTMLElement>('[data-time]')].map((element) => ({ time: Number(element.dataset.time), element }));
  const dockText = dock.querySelector<HTMLElement>('[data-dock-text]')!;
  const dockTranslation = dock.querySelector<HTMLElement>('[data-dock-translation]');
  const playButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-music-play]')];
  const duration = Number(slider.max);

  const { lyricsLang, translationLang } = root.dataset;
  if (lyricsLang && translationLang) {
    const shown = showsTranslation(lyricsLang, translationLang, navigator.languages);
    root.toggleAttribute('data-show-translation', shown);
    dock.toggleAttribute('data-show-translation', shown);
  }

  let embed: YouTubeEmbed | null = null;
  let wantsPlay = false;
  let dragging = false;
  let active = -2;
  let frame = 0;
  let cardVisible = true;

  const setPlaying = (playing: boolean) => {
    root.toggleAttribute('data-playing', playing);
    dock.toggleAttribute('data-playing', playing);
    for (const button of playButtons) button.ariaLabel = (playing ? button.dataset.labelPause : button.dataset.labelPlay) ?? null;
  };

  const showDock = () => {
    const shown = root.hasAttribute('data-started') && !cardVisible;
    dock.toggleAttribute('data-shown', shown);
    dock.inert = !shown;
  };

  const placeLyrics = () => {
    if (!viewport) return;
    const line = lines[Math.max(active, 0)]?.element;
    if (!line) return;
    const offset = viewport.clientHeight * FOCUS - (line.offsetTop + line.offsetHeight / 2);
    viewport.style.setProperty('--offset', `${Math.min(offset, viewport.clientHeight * FOCUS)}px`);
  };

  const setActive = (index: number) => {
    if (index === active) return;
    lines[active]?.element.removeAttribute('aria-current');
    active = index;
    const line = lines[index]?.element;
    line?.setAttribute('aria-current', 'true');
    placeLyrics();
    const text = line?.querySelector('[data-line-text]')?.textContent ?? '';
    const translation = line?.querySelector('[data-line-translation]')?.textContent ?? '';
    if (!line || !text) {
      dock.removeAttribute('data-line');
      return;
    }
    dock.setAttribute('data-line', '');
    dockText.textContent = text;
    if (dockTranslation) dockTranslation.textContent = translation;
    if (!prefersReducedMotion() && dock.hasAttribute('data-shown')) {
      dockText.parentElement!.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
  };

  const render = (time: number) => {
    if (!dragging) {
      slider.value = String(time);
      slider.style.setProperty('--value', String(duration ? time / duration : 0));
      elapsed.textContent = clock(time);
    }
    if (lines.length) setActive(activeLine(lines, time));
  };

  const tick = () => {
    if (!embed) return;
    render(embed.currentTime);
    frame = embed.playing ? requestAnimationFrame(tick) : 0;
  };

  const load = () => {
    if (embed) return;
    embed = new YouTubeEmbed(root.dataset.video!, root.dataset.title!, {
      onState: (state) => {
        if (state === PlayerState.Playing) {
          root.setAttribute('data-started', '');
          showDock();
        }
        // A request to play is met by playing, and withdrawn by a pause or the end.
        if (state === PlayerState.Playing || state === PlayerState.Paused || state === PlayerState.Ended) wantsPlay = false;
        setPlaying(wantsPlay || embed!.playing);
        cancelAnimationFrame(frame);
        tick();
      },
      onError: () => {
        wantsPlay = false;
        setPlaying(false);
        root.setAttribute('data-error', '');
      },
    });
    screen.append(embed.frame);
  };

  /** Playing, or asked to play and waiting for the player: the buttons show the same. */
  const isOn = () => root.hasAttribute('data-playing');

  const toggle = () => {
    load();
    if (isOn()) {
      wantsPlay = false;
      embed!.pause();
      setPlaying(false);
      return;
    }
    wantsPlay = true;
    setPlaying(true);
    embed!.play();
  };

  const seek = (time: number) => {
    load();
    embed!.seek(time);
    render(time);
    if (!isOn()) toggle();
  };

  const onLyricClick = (event: Event) => {
    const line = (event.target as Element).closest<HTMLElement>('[data-time]');
    if (line) seek(Number(line.dataset.time));
  };
  const onSlide = () => {
    dragging = true;
    const time = Number(slider.value);
    slider.style.setProperty('--value', String(duration ? time / duration : 0));
    elapsed.textContent = clock(time);
  };
  const onSlideEnd = () => {
    dragging = false;
    seek(Number(slider.value));
  };
  const onReturn = () => {
    root.scrollIntoView({ behavior: prefersReducedMotion() ? 'instant' : 'smooth', block: 'center' });
    root.querySelector<HTMLButtonElement>('[data-music-play]')?.focus({ preventScroll: true });
  };

  const preload = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      load();
      preload.disconnect();
    }
  }, { rootMargin: PRELOAD_MARGIN });
  const visibility = new IntersectionObserver(([entry]) => {
    cardVisible = entry.isIntersecting;
    showDock();
  });
  const resize = new ResizeObserver(placeLyrics);

  preload.observe(root);
  visibility.observe(root);
  if (viewport) resize.observe(viewport);
  for (const button of playButtons) button.addEventListener('click', toggle);
  viewport?.addEventListener('click', onLyricClick);
  slider.addEventListener('input', onSlide);
  slider.addEventListener('change', onSlideEnd);
  dock.querySelector('[data-dock-return]')?.addEventListener('click', onReturn);
  render(0);

  return () => {
    cancelAnimationFrame(frame);
    preload.disconnect();
    visibility.disconnect();
    resize.disconnect();
    embed?.destroy();
  };
}
