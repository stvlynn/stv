import type { DeckSettingsCopy } from '@features/configure-deck';
import type { HostPanelCopy } from '@features/remote-control';
import type { MessageKey } from '@shared/i18n';

/** Every message the console shows; the page hands them to the island. */
export const CONSOLE_MESSAGES = [
  'talkConsole.title',
  'talkConsole.slides',
  'talkConsole.slide',
  'talkConsole.close',
  'talkConsole.settings',
  'talkConsole.remote',
  'talkSettings.notes',
  'talkSettings.progress',
  'talkSettings.clickToAdvance',
  'talkSettings.reducedMotion',
  'talkSettings.hideCursor',
  'talkSettings.fullscreen',
  'talkSettings.edition',
  'talkSettings.presenter',
  'talkSettings.replay',
  'talkPairing.title',
  'talkPairing.scan',
  'talkPairing.qr',
  'talkPairing.waiting',
  'talkPairing.request',
  'talkPairing.code',
  'talkPairing.allow',
  'talkPairing.decline',
  'talkPairing.connected',
  'talkPairing.away',
  'talkPairing.pairAnother',
  'talkPairing.disconnect',
  'talkPairing.close',
  'talkRemote.direct',
  'talkRemote.relay',
  'talkRemote.offline',
  'talkRemote.encrypted',
] as const satisfies readonly MessageKey[];

export type ConsoleMessages = Record<(typeof CONSOLE_MESSAGES)[number], string>;

export const settingsCopy = (m: ConsoleMessages): DeckSettingsCopy => ({
  notes: m['talkSettings.notes'],
  progress: m['talkSettings.progress'],
  clickToAdvance: m['talkSettings.clickToAdvance'],
  reducedMotion: m['talkSettings.reducedMotion'],
  hideCursor: m['talkSettings.hideCursor'],
  fullscreen: m['talkSettings.fullscreen'],
  edition: m['talkSettings.edition'],
  presenter: m['talkSettings.presenter'],
  replay: m['talkSettings.replay'],
});

export const pairingCopy = (m: ConsoleMessages): HostPanelCopy => ({
  title: m['talkPairing.title'],
  scan: m['talkPairing.scan'],
  qr: m['talkPairing.qr'],
  waiting: m['talkPairing.waiting'],
  request: m['talkPairing.request'],
  code: m['talkPairing.code'],
  allow: m['talkPairing.allow'],
  decline: m['talkPairing.decline'],
  connected: m['talkPairing.connected'],
  away: m['talkPairing.away'],
  pairAnother: m['talkPairing.pairAnother'],
  disconnect: m['talkPairing.disconnect'],
  direct: m['talkRemote.direct'],
  relay: m['talkRemote.relay'],
  offline: m['talkRemote.offline'],
  encrypted: m['talkRemote.encrypted'],
});
