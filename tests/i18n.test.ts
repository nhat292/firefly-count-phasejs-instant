import { describe, expect, it } from 'vitest';
import vi from '../src/locales/vi.json';
import en from '../src/locales/en.json';
import { I18n, langFromLocale } from '../src/core/i18n';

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
});

describe('I18n', () => {
  it('picks saved language, then FB locale, then en', () => {
    const i = new I18n();
    i.init('vi', 'en_US');
    expect(i.lang).toBe('vi');
    i.init(null, 'vi_VN');
    expect(i.lang).toBe('vi');
    i.init(null, 'fr_FR');
    expect(i.lang).toBe('en');
    expect(langFromLocale('en_GB')).toBe('en');
  });

  it('formats numbers per language', () => {
    const i = new I18n();
    i.init('vi', null);
    expect(i.t('landing.best', { score: 1250 })).toBe('Kỷ lục: 1.250');
    i.setLang('en');
    expect(i.t('landing.best', { score: 1250 })).toBe('Best: 1,250');
    expect(i.num(1.6, 1)).toBe('1.6');
  });

  it('emits langChanged and builds localized payloads', () => {
    const i = new I18n();
    i.init('vi', null);
    let got = '';
    i.on('langChanged', (l: string) => (got = l));
    i.setLang('en');
    expect(got).toBe('en');
    const p = i.localized('share.challenge', { name: 'Nam', score: 1250 });
    expect(p.default).toBe('Nam dares you to beat 1,250!');
    expect(p.localizations.vi_VN).toBe('Nam thách bạn vượt 1.250!');
    expect(i.lang).toBe('en');
  });
});
