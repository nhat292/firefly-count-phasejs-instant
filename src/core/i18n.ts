import vi from '../locales/vi.json';
import en from '../locales/en.json';
import { Emitter } from './events';

export type Lang = 'en' | 'vi';
export const LANGS: Lang[] = ['en', 'vi'];
type Dict = Record<string, string>;
const DICTS: Record<Lang, Dict> = { en, vi };

export type Params = Record<string, string | number>;

/** Map a platform language code ('vi', 'vi-VN', 'en_US', …) to a supported language; English otherwise. */
export function langFromPlatform(code: string | null | undefined): Lang {
  const c = (code ?? '').toLowerCase().split(/[_-]/)[0];
  return c === 'vi' ? 'vi' : 'en';
}

/**
 * English is the default and fallback. At start the language the player picked in Settings wins; without one
 * it comes from the platform (Playgama 3.4). The Settings switch is saved for the next launch.
 */
export class I18n extends Emitter {
  lang: Lang = 'en';

  init(platformLanguage: string | null | undefined, saved?: Lang): void {
    this.lang = saved ?? langFromPlatform(platformLanguage);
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
}

export const i18n = new I18n();
export const t = (key: string, params?: Params) => i18n.t(key, params);
