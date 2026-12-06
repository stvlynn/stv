/**
 * A YouTube player in an iframe, driven by the messages its embed page
 * exchanges with YouTube's IFrame API, so the page loads no script from
 * YouTube. The player is youtube-nocookie.com's, as the blog's video embeds
 * are. One player can play several videos in turn (`load`). It reports its state and position several times a second; between
 * reports the position is counted forward on the page's clock, so lyrics can
 * follow it smoothly.
 */
const HOST = 'https://www.youtube-nocookie.com';
const HANDSHAKE_MS = 250;
const WIDGET_ID = 1;
/** Events the player sends only once asked for them; it reports its position and state unasked. */
const SUBSCRIBED_EVENTS = ['onStateChange', 'onError'];

/** The player's states, as the IFrame API numbers them. */
export const PlayerState = {
  Unstarted: -1,
  Ended: 0,
  Playing: 1,
  Paused: 2,
  Buffering: 3,
  Cued: 5,
} as const;
export type PlayerState = (typeof PlayerState)[keyof typeof PlayerState];

export interface EmbedEvents {
  onState(state: PlayerState): void;
  /** The video cannot be played here: removed, private, or not allowed in embeds. */
  onError(code: number): void;
}

interface Message {
  event?: string;
  info?: unknown;
}

interface Info {
  currentTime?: number;
  playerState?: PlayerState;
  playbackRate?: number;
}

export class YouTubeEmbed {
  readonly frame: HTMLIFrameElement;
  private ready = false;
  private state: PlayerState = PlayerState.Unstarted;
  private reportedTime = 0;
  private reportedAt = 0;
  private rate = 1;
  private handshake = 0;
  /** Commands given before the player first answered, sent once it does. */
  private queue: object[] = [];
  private readonly abort = new AbortController();

  constructor(
    videoId: string,
    title: string,
    private readonly events: EmbedEvents,
  ) {
    const params = new URLSearchParams({
      enablejsapi: '1',
      origin: location.origin,
      controls: '0',
      disablekb: '1',
      fs: '0',
      iv_load_policy: '3',
      playsinline: '1',
      rel: '0',
      // Pairs the player's messages with this page's: the id every message carries.
      widgetid: String(WIDGET_ID),
    });
    this.frame = document.createElement('iframe');
    this.frame.src = `${HOST}/embed/${videoId}?${params}`;
    this.frame.title = title;
    this.frame.allow = 'autoplay; encrypted-media';
    // YouTube refuses to play in a frame that sends no referrer.
    this.frame.referrerPolicy = 'strict-origin-when-cross-origin';
    this.frame.tabIndex = -1;
    this.frame.addEventListener('load', () => this.listen(), { signal: this.abort.signal });
    addEventListener('message', (event) => this.receive(event), { signal: this.abort.signal });
  }

  /** Seconds into the video now, counted forward from its last report while it plays. */
  get currentTime(): number {
    if (this.state !== PlayerState.Playing) return this.reportedTime;
    return this.reportedTime + ((performance.now() - this.reportedAt) / 1000) * this.rate;
  }

  get playing(): boolean {
    return this.state === PlayerState.Playing || this.state === PlayerState.Buffering;
  }

  play() {
    this.command('playVideo');
  }

  pause() {
    this.command('pauseVideo');
  }

  /** Switches to another video, from its start; it plays at once unless `play` is false. */
  load(videoId: string, play = true) {
    this.reportedTime = 0;
    this.reportedAt = performance.now();
    this.command(play ? 'loadVideoById' : 'cueVideoById', [videoId, 0]);
  }

  seek(seconds: number) {
    this.reportedTime = seconds;
    this.reportedAt = performance.now();
    this.command('seekTo', [seconds, true]);
  }

  destroy() {
    clearInterval(this.handshake);
    this.abort.abort();
    this.frame.remove();
  }

  /** Asks the player to report to this page, until it answers. */
  private listen() {
    clearInterval(this.handshake);
    const send = () => this.post({ event: 'listening', id: WIDGET_ID, channel: 'widget' });
    send();
    this.handshake = window.setInterval(send, HANDSHAKE_MS);
  }

  private command(func: string, args: unknown[] = []) {
    const message = { event: 'command', func, args, id: WIDGET_ID, channel: 'widget' };
    if (this.ready) this.post(message);
    else this.queue.push(message);
  }

  private post(message: object) {
    this.frame.contentWindow?.postMessage(JSON.stringify(message), HOST);
  }

  private receive(event: MessageEvent) {
    if (event.origin !== HOST || event.source !== this.frame.contentWindow || typeof event.data !== 'string') return;
    let message: Message;
    try {
      message = JSON.parse(event.data) as Message;
    } catch {
      return;
    }
    // Whatever the player says first, it is listening: send what waited for it.
    if (!this.ready) {
      this.ready = true;
      for (const name of SUBSCRIBED_EVENTS) this.command('addEventListener', [name]);
      for (const queued of this.queue.splice(0)) this.post(queued);
    }
    switch (message.event) {
      case 'readyToListen':
        this.post({ event: 'listening', id: WIDGET_ID, channel: 'widget' });
        break;
      case 'alreadyInitialized':
        clearInterval(this.handshake);
        break;
      case 'initialDelivery':
        clearInterval(this.handshake);
        this.update(message.info as Info | null);
        break;
      case 'infoDelivery':
        this.update(message.info as Info | null);
        break;
      case 'onStateChange':
        this.setState(message.info as PlayerState);
        break;
      case 'onError':
        this.events.onError(Number(message.info));
        break;
    }
  }

  private update(info: Info | null) {
    if (!info) return;
    if (typeof info.playbackRate === 'number') this.rate = info.playbackRate;
    if (typeof info.currentTime === 'number') {
      this.reportedTime = info.currentTime;
      this.reportedAt = performance.now();
    }
    if (typeof info.playerState === 'number') this.setState(info.playerState);
  }

  private setState(state: PlayerState) {
    if (state === this.state) return;
    // Paused or stopped, the position holds where it was last counted to.
    if (this.state === PlayerState.Playing) {
      this.reportedTime = this.currentTime;
      this.reportedAt = performance.now();
    }
    this.state = state;
    this.events.onState(state);
  }
}
