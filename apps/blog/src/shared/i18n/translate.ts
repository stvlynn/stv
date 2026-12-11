import { pick } from '@stv/i18n';
import type { Locale } from './locales';
import { en } from './dictionaries/en';
import { ja } from './dictionaries/ja';
import { zh, type MessageKey } from './dictionaries/zh';

const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, ja, zh };

export { pick };
export type { MessageKey };

export function t(locale: Locale, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return interpolate(dictionaries[locale][key], vars, key);
}

/** Fills `{name}` placeholders, for messages handed to client code as plain strings. */
export function interpolate(message: string, vars: Record<string, string | number>, name = message): string {
  return message.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in vars)) throw new Error(`Missing "${key}" for message "${name}"`);
    return String(vars[key]);
  });
}

/** The messages under `keys` in one locale, for a client component's props. */
export function messages<K extends MessageKey>(locale: Locale, keys: readonly K[]): Record<K, string> {
  return Object.fromEntries(keys.map((key) => [key, dictionaries[locale][key]])) as Record<K, string>;
}
