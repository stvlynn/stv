import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  AArrowDown,
  AArrowUp,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Hand,
  LayoutGrid,
  LoaderCircle,
  LockKeyhole,
  PenLine,
  RotateCcw,
  ShieldX,
  Smartphone,
  Unplug,
  Zap,
} from 'lucide-react';
import {
  Button,
  Drawer,
  DrawerPopup,
  DrawerTitle,
  Empty,
  IconButton,
  Segmented,
  StatusDot,
} from '@astrafoundry/design/ui';
import type { InkTool } from '@entities/talk-remote';
import { INK_TOKENS, InkSurface, inkColor, type InkToken, type LocalStroke } from '@features/annotate-slide';
import { SlideGrid, SlidePreview } from '@features/preview-slides';
import { deviceName, useRemoteClient, type ClientPhase } from '@features/remote-control';
import { interpolate } from '@shared/i18n';
import type { RemoteMessages } from '../model/copy';

interface Props {
  messages: RemoteMessages;
}

type Tool = 'navigate' | InkTool;

const NOTE_SIZES = ['text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl'] as const;
const NOTE_SIZE_KEY = 'talks:remote:note-size';
const STARTED_KEY = 'talks:remote:started';
/** A horizontal swipe longer than this (px) on the slide changes it. */
const SWIPE = 48;

const SWATCH: Record<InkToken, string> = {
  primary: 'bg-primary',
  danger: 'bg-danger',
  success: 'bg-success',
  foreground: 'bg-foreground',
};
const SWATCH_NAME: Record<InkToken, keyof RemoteMessages> = {
  primary: 'talkRemote.colorPrimary',
  danger: 'talkRemote.colorDanger',
  success: 'talkRemote.colorSuccess',
  foreground: 'talkRemote.colorForeground',
};

function readNumber(storage: Storage, key: string, fallback: number) {
  const value = Number(storage.getItem(key));
  return Number.isFinite(value) && storage.getItem(key) !== null ? value : fallback;
}

/** Minutes and seconds since `start`, with hours once past one. */
function elapsed(start: number, now: number) {
  const total = Math.max(0, Math.floor((now - start) / 1000));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${m}:${s}` : `${m}:${s}`;
}

/** Keeps the screen on while the remote is in use, where the browser allows it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (sentinel) => (lock = sentinel),
        (error: unknown) => console.warn('remote: screen may sleep', error),
      );
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      document.removeEventListener('visibilitychange', acquire);
      lock?.release();
    };
  }, [on]);
}

/**
 * The presenter's remote on a phone or tablet: the slide on screen, which
 * the presenter can draw on or point at, the speaker notes, what comes
 * next, and large buttons to move. On a tablet or a phone held sideways
 * the notes sit beside the slide.
 */
export function TalkRemote({ messages: m }: Props) {
  const device = useMemo(() => deviceName(navigator.userAgent, navigator.maxTouchPoints) ?? m['talkRemote.device'], [m]);
  const client = useRemoteClient(device);
  useWakeLock(client.phase === 'ready');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {client.phase === 'ready' && client.deck ? (
        <Controller client={client} deck={client.deck} m={m} />
      ) : (
        <Waiting phase={client.phase} code={client.code} m={m} />
      )}
    </div>
  );
}

function Waiting({ phase, code, m }: { phase: ClientPhase; code: string; m: RemoteMessages }) {
  const screens: Record<Exclude<ClientPhase, 'ready'>, { icon: ReactNode; title: string; description?: ReactNode }> = {
    invalid: { icon: <ShieldX aria-hidden />, title: m['talkRemote.invalid'] },
    connecting: { icon: <LoaderCircle aria-hidden className="animate-spin" />, title: m['talkRemote.connecting'] },
    waiting: { icon: <LoaderCircle aria-hidden className="animate-spin" />, title: m['talkRemote.waiting'] },
    pending: {
      icon: <Smartphone aria-hidden />,
      title: m['talkRemote.pending'],
      description: (
        <span className="mt-2 flex flex-col items-center gap-1">
          {m['talkRemote.code']}
          <span className="font-mono text-5xl tracking-[0.3em] text-foreground tabular-nums">{code}</span>
        </span>
      ),
    },
    declined: { icon: <ShieldX aria-hidden />, title: m['talkRemote.declined'] },
    ended: { icon: <Unplug aria-hidden />, title: m['talkRemote.ended'] },
    replaced: { icon: <Unplug aria-hidden />, title: m['talkRemote.replaced'] },
  };
  const screen = screens[phase === 'ready' ? 'connecting' : phase];
  return (
    <main className="flex flex-1 flex-col items-center justify-center">
      <Empty icon={screen.icon} title={screen.title} description={screen.description} />
      <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <LockKeyhole aria-hidden className="size-3.5" />
        {m['talkRemote.encrypted']}
      </p>
    </main>
  );
}

type Client = ReturnType<typeof useRemoteClient>;

function Controller({ client, deck, m }: { client: Client; deck: NonNullable<Client['deck']>; m: RemoteMessages }) {
  const { index, status, hostPresent, go, step, ink } = client;
  const total = deck.slides.length;
  const slide = deck.slides[index];
  const [tool, setTool] = useState<Tool>('navigate');
  const [color, setColor] = useState<InkToken>('primary');
  const [strokes, setStrokes] = useState(() => new Map<number, LocalStroke[]>());
  const [noteSize, setNoteSize] = useState(() => readNumber(localStorage, NOTE_SIZE_KEY, 1));
  const [started, setStarted] = useState(() => {
    const stored = readNumber(sessionStorage, STARTED_KEY, Date.now());
    sessionStorage.setItem(STARTED_KEY, String(stored));
    return stored;
  });
  const [now, setNow] = useState(Date.now);
  const [slidesOpen, setSlidesOpen] = useState(false);
  const swipe = useRef<number | null>(null);
  const live = hostPresent && status !== 'offline';

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // A keyboard (an iPad's) moves like the buttons.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [role="radiogroup"], [role="dialog"]')) return;
      if (['ArrowRight', 'PageDown', ' '].includes(event.key)) step(1);
      else if (['ArrowLeft', 'PageUp'].includes(event.key)) step(-1);
      else return;
      event.preventDefault();
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, [step]);

  const move = (delta: -1 | 1) => {
    navigator.vibrate?.(8);
    step(delta);
  };

  const sizeNotes = (delta: number) => {
    const next = Math.max(0, Math.min(NOTE_SIZES.length - 1, noteSize + delta));
    setNoteSize(next);
    localStorage.setItem(NOTE_SIZE_KEY, String(next));
  };

  const clearInk = () => {
    ink({ op: 'clear', slide: index });
    setStrokes((current) => new Map(current).set(index, []));
  };

  const onSwipeStart = (event: PointerEvent<HTMLDivElement>) => {
    if (tool === 'navigate') swipe.current = event.clientX;
  };
  const onSwipeEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (swipe.current === null) return;
    const dx = event.clientX - swipe.current;
    swipe.current = null;
    if (Math.abs(dx) > SWIPE) move(dx < 0 ? 1 : -1);
  };

  const transport = live ? m[status === 'direct' ? 'talkRemote.direct' : 'talkRemote.relay'] : m['talkRemote.offline'];
  const next = deck.slides[index + 1];

  return (
    <>
      <header className="flex items-center justify-between gap-3 pb-3">
        <span className="inline-flex min-w-0 items-center gap-2 text-sm text-foreground">
          <StatusDot tone={live ? 'success' : 'neutral'} />
          <span className="truncate">{transport}</span>
          <LockKeyhole aria-label={m['talkRemote.encrypted']} className="size-3.5 shrink-0 text-muted-foreground" />
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="font-mono text-base text-foreground tabular-nums">{elapsed(started, now)}</span>
          <IconButton
            variant="ghost"
            size="sm"
            label={m['talkRemote.resetTimer']}
            onClick={() => {
              const at = Date.now();
              sessionStorage.setItem(STARTED_KEY, String(at));
              setStarted(at);
              setNow(at);
            }}
          >
            <RotateCcw aria-hidden />
          </IconButton>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">
            {index + 1} / {total}
          </span>
          <IconButton size="sm" label={m['talkRemote.slides']} onClick={() => setSlidesOpen(true)}>
            <LayoutGrid aria-hidden />
          </IconButton>
        </span>
      </header>

      <main className="grid flex-1 grid-rows-[auto_auto_minmax(10rem,1fr)_auto] gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:grid-rows-[auto_auto_1fr] landscape:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] landscape:grid-rows-[auto_auto_1fr]">
        <div
          className="touch-pan-y md:col-start-1 landscape:col-start-1"
          onPointerDown={onSwipeStart}
          onPointerUp={onSwipeEnd}
          onPointerCancel={() => (swipe.current = null)}
        >
          <SlidePreview deck={deck} index={index} className="rounded-2xl ring-1 ring-border">
            <InkSurface
              tool={tool === 'navigate' ? null : tool}
              color={inkColor(color)}
              slide={index}
              size={deck.size}
              strokes={strokes}
              onStrokes={(at, list) => setStrokes((current) => new Map(current).set(at, list))}
              onInk={ink}
            />
          </SlidePreview>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:col-start-1 landscape:col-start-1">
          <Segmented<Tool>
            label={m['talkRemote.tool']}
            iconOnly
            value={tool}
            onValueChange={setTool}
            options={[
              { value: 'navigate', label: m['talkRemote.navigate'], icon: <Hand aria-hidden /> },
              { value: 'laser', label: m['talkRemote.laser'], icon: <Zap aria-hidden /> },
              { value: 'pen', label: m['talkRemote.pen'], icon: <PenLine aria-hidden /> },
            ]}
          />
          {tool !== 'navigate' ? (
            <Segmented<InkToken>
              label={m['talkRemote.color']}
              iconOnly
              value={color}
              onValueChange={setColor}
              options={INK_TOKENS.map((token) => ({
                value: token,
                label: m[SWATCH_NAME[token]],
                icon: <span aria-hidden className={`size-3.5 rounded-full ${SWATCH[token]}`} />,
              }))}
            />
          ) : null}
          {tool === 'pen' ? (
            <IconButton label={m['talkRemote.clear']} onClick={clearInk}>
              <Eraser aria-hidden />
            </IconButton>
          ) : null}
        </div>

        <section
          aria-label={m['talkRemote.notes']}
          className="flex min-h-0 flex-col rounded-3xl border border-border bg-card md:col-start-2 md:row-span-2 md:row-start-1 landscape:col-start-2 landscape:row-span-2 landscape:row-start-1"
        >
          <div className="flex items-center justify-between gap-2 px-5 pt-3">
            <h2 className="text-sm font-medium text-muted-foreground">{m['talkRemote.notes']}</h2>
            <span className="inline-flex gap-1">
              <IconButton variant="ghost" size="sm" label={m['talkRemote.smaller']} disabled={noteSize === 0} onClick={() => sizeNotes(-1)}>
                <AArrowDown aria-hidden />
              </IconButton>
              <IconButton
                variant="ghost"
                size="sm"
                label={m['talkRemote.larger']}
                disabled={noteSize === NOTE_SIZES.length - 1}
                onClick={() => sizeNotes(1)}
              >
                <AArrowUp aria-hidden />
              </IconButton>
            </span>
          </div>
          <div className={`min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-5 leading-relaxed whitespace-pre-line text-foreground ${NOTE_SIZES[noteSize]}`}>
            {slide?.notes || <span className="text-muted-foreground">{m['talkRemote.noNotes']}</span>}
          </div>
        </section>

        <div className="flex flex-col gap-3 md:col-start-1 landscape:col-start-1">
          <div className="flex items-center gap-3">
            {next ? (
              <SlidePreview deck={deck} index={index + 1} className="w-28 shrink-0 rounded-lg ring-1 ring-border sm:w-36" />
            ) : null}
            <p className="min-w-0 text-sm">
              <span className="block text-muted-foreground">{next ? m['talkRemote.upNext'] : m['talkRemote.end']}</span>
              {next ? <span className="line-clamp-2 text-foreground">{next.title}</span> : null}
            </p>
          </div>
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Button variant="secondary" size="lg" disabled={!live} onClick={() => move(-1)}>
              <ChevronLeft aria-hidden />
              {m['talkRemote.previous']}
            </Button>
            <Button size="lg" disabled={!live} onClick={() => move(1)}>
              {m['talkRemote.next']}
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>
      </main>

      <Drawer open={slidesOpen} onOpenChange={setSlidesOpen}>
        <DrawerPopup closeLabel={m['talkRemote.close']}>
          <DrawerTitle>{m['talkRemote.slides']}</DrawerTitle>
          <SlideGrid
            deck={deck}
            current={index}
            label={m['talkRemote.slides']}
            tileLabel={(n, title) => interpolate(m['talkConsole.slide'], { n, title })}
            onChoose={(target) => {
              go(target);
              setSlidesOpen(false);
            }}
            className="mt-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
          />
          <Button variant="secondary" className="mt-6 self-center" onClick={client.disconnect}>
            <Unplug aria-hidden className="text-danger" />
            {m['talkRemote.disconnect']}
          </Button>
        </DrawerPopup>
      </Drawer>
    </>
  );
}
