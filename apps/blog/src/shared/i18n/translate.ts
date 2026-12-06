import { pick } from '@stv/i18n';
import type { Locale } from './locales';
import { en } from './dictionaries/en';
import { ja } from './dictionaries/ja';
import { zh, type MessageKey } from './dictionaries/zh';

const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, ja, zh };

export { pick };
export type { MessageKey };

export function t(locale: Locale, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return dictionaries[locale][key].replace(/\{(\w+)\}/g, (_, name: string) => {
    if (!(name in vars)) throw new Error(`Missing "${name}" for message "${key}"`);
    return String(vars[name]);
  });
}
