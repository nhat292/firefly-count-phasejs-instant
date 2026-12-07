import vi from '../locales/vi.json';
import en from '../locales/en.json';
import { Emitter } from './events';

export type Lang = 'vi' | 'en';
export const LANGS: Lang[] = ['vi', 'en'];
type Dict = Record<string, string>;
const DICTS: Record<Lang, Dict> = { vi, en };

export type Params = Record<string, string | number>;

/** Map a Facebook locale such as 'vi_VN' or 'en_US' to a supported language. */
export function langFromLocale(locale: string | null | undefined): Lang | null {
  if (!locale) return null;
  const code = locale.toLowerCase().split(/[_-]/)[0];
  return (LANGS as string[]).includes(code) ? (code as Lang) : null;
}

export class I18n extends Emitter {
  lang: Lang = 'en';

  /** Order: language the player chose → Facebook locale → English. */
  init(saved: string | null | undefined, fbLocale: string | null | undefined): void {
    this.lang = (LANGS as string[]).includes(saved ?? '') ? (saved as Lang) : langFromLocale(fbLocale) ?? 'en';
  }

  setLang(lang: Lang): void {
    if (lang === this.lang) return;
    this.lang = lang;
    this.emit('langChanged', lang);
  }

  /** Numbers in the player's convention: 1.250 (vi) / 1,250 (en). */
  num(n: number, decimals = 0): string {
    return new Intl.NumberFormat(this.lang === 'vi' ? 'vi-VN' : 'en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(n);
  }

  /** Translate a key; numeric params are formatted for the current language. */
  t(key: string, params: Params = {}): string {
    const s = DICTS[this.lang][key] ?? DICTS.en[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (m, name) => {
      const v = params[name];
      if (v === undefined) return m;
      return typeof v === 'number' ? this.num(v) : v;
    });
  }

  /** The same key in every language, for Facebook's { default, localizations } text payloads. */
  localized(key: string, params: Params = {}): { default: string; localizations: Record<string, string> } {
    const current = this.lang;
    const out: Record<string, string> = {};
    for (const [lang, locale] of [['vi', 'vi_VN'], ['en', 'en_US']] as const) {
      this.lang = lang;
      out[locale] = this.t(key, params);
    }
    this.lang = 'en';
    const def = this.t(key, params);
    this.lang = current;
    return { default: def, localizations: out };
  }
}

export const i18n = new I18n();
export const t = (key: string, params?: Params) => i18n.t(key, params);
