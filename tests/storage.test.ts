import { describe, expect, it } from 'vitest';
import { DEFAULT_DATA, parseReward, sanitize, Store } from '../src/core/storage';
import { DAILY_REWARDS } from '../src/config';

describe('storage', () => {
  it('fills defaults and repairs broken values', () => {
    expect(sanitize({})).toEqual(DEFAULT_DATA);
    const d = sanitize({ best: '1250', coins: -5, skins: '["star","bogus"]', skin: 'moth', settings: '{"sound":false}', lastDailyDate: 'x' });
    expect(d.best).toBe(1250);
    expect(d.coins).toBe(0);
    expect(d.skins).toEqual(['classic', 'star']);
    expect(d.skin).toBe('classic');
    expect(d.settings).toEqual({ sound: false, music: true });
    expect(d.lastDailyDate).toBeNull();
  });

  it('parses every daily reward id', () => {
    expect(DAILY_REWARDS.map(parseReward)).toEqual([
      { coins: 20, skin: false },
      { coins: 40, skin: false },
      { coins: 60, skin: false },
      { coins: 80, skin: false },
      { coins: 100, skin: false },
      { coins: 150, skin: false },
      { coins: 0, skin: true }
    ]);
  });

  it('saves in one batch through the backend', async () => {
    const saved: Record<string, unknown>[] = [];
    const store = new Store({ load: async () => ({ best: 10 }), save: async (d) => void saved.push(d) });
    await store.load();
    expect(store.data.best).toBe(10);
    store.update({ coins: 5 });
    store.update({ best: 20 });
    await store.flush();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ coins: 5, best: 20 });
  });

  it('keeps the language picked in Settings and drops an unknown one', () => {
    expect(sanitize({ settings: '{"lang":"vi"}' }).settings.lang).toBe('vi');
    expect(sanitize({ settings: '{"lang":"fr"}' }).settings.lang).toBeUndefined();
    expect(sanitize({}).settings.lang).toBeUndefined();
  });
});
