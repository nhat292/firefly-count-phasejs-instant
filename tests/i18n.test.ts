import { describe, expect, it } from 'vitest';
import vi from '../src/locales/vi.json';
import en from '../src/locales/en.json';
import { I18n, langFromPlatform } from '../src/core/i18n';

describe('locales', () => {
  it('vi and en have the same keys', () => {
    expect(Object.keys(vi).sort()).toEqual(Object.keys(en).sort());
  });

  it('every placeholder exists in both languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(vi) as (keyof typeof vi)[]) expect(ph(vi[k])).toEqual(ph(en[k]));
  });

  it('no empty strings', () => {
    for (const v of [...Object.values(vi), ...Object.values(en)]) expect(v.trim().length).toBeGreaterThan(0);
  });

  it('every key used in the code exists', () => {
    const sources = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const used = new Set<string>();
    const re = /['`]((?:g01|btn|landing|social|promo|pause|settings|lang|score|lb|reward|skins|skin|home|toast|tut|badge)\.[\w.]+)['`]/g;
    for (const src of Object.values(sources)) for (const m of src.matchAll(re)) used.add(m[1]);
    const missing = [...used].filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('pseudo-locale (+40 %) still has every key and placeholder', () => {
    const pseudo = Object.fromEntries(Object.entries(en).map(([k, v]) => [k, v + '~'.repeat(Math.ceil(v.length * 0.4))]));
    expect(Object.keys(pseudo).length).toBe(Object.keys(en).length);
    for (const [k, v] of Object.entries(pseudo)) expect(v.match(/\{\w+\}/g) ?? []).toEqual(en[k as keyof typeof en].match(/\{\w+\}/g) ?? []);
  });
});

describe('I18n', () => {
  it('uses vi only when the platform language is vi; English otherwise', () => {
    const i = new I18n();
    i.init('vi');
    expect(i.lang).toBe('vi');
    i.init('vi-VN');
    expect(i.lang).toBe('vi');
    i.init('fr');
    expect(i.lang).toBe('en');
    i.init(null);
    expect(i.lang).toBe('en');
    expect(langFromPlatform('en_GB')).toBe('en');
  });

  it('formats numbers per language', () => {
    const i = new I18n();
    i.init('vi');
    expect(i.t('landing.best', { score: 1250 })).toBe('Kỷ lục 1.250');
    i.setLang('en');
    expect(i.t('landing.best', { score: 1250 })).toBe('Best 1,250');
    expect(i.num(1.6, 1)).toBe('1.6');
  });

  it('emits langChanged; falls back to the key', () => {
    const i = new I18n();
    i.init('en');
    let got = '';
    i.on('langChanged', (l: string) => (got = l));
    i.setLang('vi');
    expect(got).toBe('vi');
    expect(i.t('no.such.key')).toBe('no.such.key');
  });
});
