import { useEffect, useMemo, useRef, useState } from 'react';
import { Settings2, Smartphone, X } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogPopup,
  DialogTitle,
  IconButton,
  StatusDot,
  Tooltip,
  TooltipProvider,
} from '@astrafoundry/design/ui';
import type { DeckHost } from '@entities/talk-remote';
import { mountInkLayer, type InkLayer } from '@features/annotate-slide';
import { DeckSettings } from '@features/configure-deck';
import { SlideGrid, snapshotDeck } from '@features/preview-slides';
import { HostPanel, useRemoteHost } from '@features/remote-control';
import { interpolate } from '@shared/i18n';
import { pairingCopy, settingsCopy, type ConsoleMessages } from '../model/copy';

interface Props {
  messages: ConsoleMessages;
  locale: string;
  /** The remote page for this locale, e.g. `/talks/remote/zh/`. */
  remotePath: string;
}

/** The deck this page is the console of: its parent window's, when there is one. */
function parentDeck(): DeckHost | null {
  return window.parent !== window ? (window.parent.talkDeck ?? null) : null;
}

/**
 * The console over a deck: every slide as a tile to jump to, the deck's
 * settings, and remote control. It lives in a frame the deck shows on Esc
 * and hides again; while hidden it keeps the remote session running.
 */
export function TalkConsole(props: Props) {
  const host = useMemo(parentDeck, []);
  return host ? <Console host={host} {...props} /> : null;
}

function Console({ host, messages: m, locale, remotePath }: Props & { host: DeckHost }) {
  const [view, setView] = useState(host.view());
  const [index, setIndex] = useState(host.index());
  const [deck, setDeck] = useState(() => snapshotDeck(host));
  const [settingsOpen, setSettingsOpen] = useState(view === 'settings');
  const [remoteOpen, setRemoteOpen] = useState(false);
  const ink = useRef<InkLayer | null>(null);

  const remote = useRemoteHost({
    host,
    remotePath,
    snapshot: () => snapshotDeck(host),
    onInk(event) {
      ink.current ??= mountInkLayer(host);
      ink.current.apply(event);
    },
  });
  const { phase, startPairing, stopPairing } = remote;

  const showRemote = (open: boolean) => {
    setRemoteOpen(open);
    if (open && phase.kind === 'idle') startPairing();
    if (!open) stopPairing();
  };

  useEffect(() => {
    const offSlide = host.on('slide', setIndex);
    const offStills = host.on('stills', () => setDeck(snapshotDeck(host)));
    const offView = host.on('view', (next) => {
      setView(next);
      if (next) {
        setDeck(snapshotDeck(host));
        setIndex(host.index());
      }
      setSettingsOpen(next === 'settings');
      if (next === 'remote') {
        setRemoteOpen(true);
        startPairing();
      } else if (!next) {
        setRemoteOpen(false);
        stopPairing();
      }
    });
    return () => {
      offSlide();
      offStills();
      offView();
    };
  }, [host, startPairing, stopPairing]);

  useEffect(() => () => ink.current?.destroy(), []);

  // Esc goes back to the slides, unless a dialog takes it first.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || settingsOpen || remoteOpen) return;
      event.preventDefault();
      host.close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [host, settingsOpen, remoteOpen]);

  const live = phase.kind === 'paired' && remote.present && remote.status !== 'offline';

  return (
    <TooltipProvider>
      {view ? (
        <div className="fixed inset-0 flex flex-col bg-background/85 backdrop-blur-2xl">
          <header className="flex items-center justify-between gap-4 px-6 pt-5 pb-3">
            <div className="min-w-0">
              <h1 className="truncate text-base font-medium text-foreground">{deck.title}</h1>
              <p className="text-sm text-muted-foreground tabular-nums">
                {index + 1} / {deck.slides.length}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="secondary" onClick={() => showRemote(true)}>
                {phase.kind === 'paired' ? <StatusDot tone={live ? 'success' : 'neutral'} /> : <Smartphone aria-hidden />}
                {m['talkConsole.remote']}
              </Button>
              <Tooltip content={m['talkConsole.settings']}>
                <IconButton label={m['talkConsole.settings']} onClick={() => setSettingsOpen(true)}>
                  <Settings2 aria-hidden />
                </IconButton>
              </Tooltip>
              <Tooltip content={m['talkConsole.close']}>
                <IconButton label={m['talkConsole.close']} onClick={() => host.close()}>
                  <X aria-hidden />
                </IconButton>
              </Tooltip>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto px-6 pt-2 pb-10">
            <SlideGrid
              deck={deck}
              current={index}
              autoFocus
              label={m['talkConsole.slides']}
              tileLabel={(n, title) => interpolate(m['talkConsole.slide'], { n, title })}
              onChoose={(target) => {
                host.go(target);
                host.close();
              }}
              className="grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]"
            />
          </main>
        </div>
      ) : null}

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogPopup size="sm" closeLabel={m['talkPairing.close']}>
          <DialogTitle>{m['talkConsole.settings']}</DialogTitle>
          <DeckSettings host={host} deck={deck} locale={locale} copy={settingsCopy(m)} />
        </DialogPopup>
      </Dialog>

      <Dialog open={remoteOpen} onOpenChange={showRemote}>
        <DialogPopup size="sm" closeLabel={m['talkPairing.close']}>
          <HostPanel
            phase={phase}
            status={remote.status}
            present={remote.present}
            copy={pairingCopy(m)}
            onAllow={remote.approve}
            onDecline={remote.decline}
            onPairAnother={startPairing}
            onDisconnect={async () => {
              await remote.disconnect();
              setRemoteOpen(false);
            }}
          />
        </DialogPopup>
      </Dialog>
    </TooltipProvider>
  );
}
