import { LockKeyhole, Unplug } from 'lucide-react';
import { Button, DialogDescription, DialogFooter, DialogTitle, Panel, StatusDot } from '@astrafoundry/design/ui';
import { interpolate } from '@shared/i18n';
import type { ChannelStatus } from '../lib/channel';
import type { HostPhase } from '../model/use-remote-host';
import { QrCode } from './QrCode';

export type HostPanelCopy = Record<
  | 'title'
  | 'scan'
  | 'qr'
  | 'waiting'
  | 'request'
  | 'code'
  | 'allow'
  | 'decline'
  | 'connected'
  | 'away'
  | 'pairAnother'
  | 'disconnect'
  | 'direct'
  | 'relay'
  | 'offline'
  | 'encrypted',
  string
>;

interface Props {
  phase: HostPhase;
  status: ChannelStatus;
  /** Whether the paired remote is in the room now. */
  present: boolean;
  copy: HostPanelCopy;
  onAllow: () => void;
  onDecline: () => void;
  onPairAnother: () => void;
  onDisconnect: () => void;
}

function Encrypted({ copy }: { copy: HostPanelCopy }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <LockKeyhole aria-hidden className="size-3.5" />
      {copy.encrypted}
    </span>
  );
}

/**
 * The console's remote-control dialog body: the QR code while pairing, the
 * request to allow with its code, then the paired device and how frames
 * reach it.
 */
export function HostPanel({ phase, status, present, copy, onAllow, onDecline, onPairAnother, onDisconnect }: Props) {
  if (phase.kind === 'pairing' && phase.request) {
    return (
      <>
        <DialogTitle>{interpolate(copy.request, { device: phase.request.device })}</DialogTitle>
        <DialogDescription>{copy.code}</DialogDescription>
        <p className="mt-5 text-center font-mono text-5xl tracking-[0.3em] text-foreground tabular-nums">{phase.request.code}</p>
        <DialogFooter>
          <Button variant="secondary" onClick={onDecline}>
            {copy.decline}
          </Button>
          <Button onClick={onAllow}>{copy.allow}</Button>
        </DialogFooter>
      </>
    );
  }

  if (phase.kind === 'pairing') {
    return (
      <>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.scan}</DialogDescription>
        <Panel scheme="light" material="flat" className="mx-auto mt-5 w-fit p-3">
          <QrCode value={phase.url} label={copy.qr} className="size-56 rounded-lg" />
        </Panel>
        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-2 text-foreground">
            <StatusDot />
            {copy.waiting}
          </span>
          <Encrypted copy={copy} />
        </p>
      </>
    );
  }

  if (phase.kind === 'paired') {
    const live = present && (status === 'direct' || status === 'relay');
    return (
      <>
        <DialogTitle>{interpolate(live ? copy.connected : copy.away, { device: phase.device })}</DialogTitle>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-2 text-foreground">
            <StatusDot tone={live ? 'success' : 'neutral'} />
            {live ? copy[status as 'direct' | 'relay'] : copy.offline}
          </span>
          <Encrypted copy={copy} />
        </p>
        <DialogFooter>
          <Button variant="secondary" onClick={onPairAnother}>
            {copy.pairAnother}
          </Button>
          <Button variant="secondary" onClick={onDisconnect}>
            <Unplug aria-hidden className="text-danger" />
            {copy.disconnect}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return null;
}
