import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { dailySeed, freshSeed } from '../core/rng';
import type { Glyph } from '../art/svg';
import { BaseScene } from '../ui/BaseScene';
import { Chip } from '../ui/Chip';
import { ambientFirefly } from '../ui/Fireflies';
import type { Orient } from '../ui/layout';
import { toast } from '../ui/Toast';
import { bodyStyle, fitText, ltext, onLang } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

/** Positions from the design's Landing table (screen-landing p / l / s). */
const L: Record<Orient, {
  topY: number; logo: [number, number, number]; col: [number, number]; colW: number; playH: number; secH: number; gap: number;
  row: [number, number]; itemW: number; itemGap: number; circ: number; btn: number;
}> = {
  p: { topY: 80, logo: [72, 190, 0.9], col: [80, 450], colW: 560, playH: 120, secH: 100, gap: 24, row: [44, 990], itemW: 120, itemGap: 8, circ: 96, btn: 80 },
  l: { topY: 24, logo: [32, 150, 0.9], col: [680, 120], colW: 560, playH: 104, secH: 84, gap: 16, row: [680, 556], itemW: 104, itemGap: 10, circ: 88, btn: 72 },
  s: { topY: 32, logo: [244, 120, 0.8], col: [220, 350], colW: 560, playH: 120, secH: 84, gap: 16, row: [184, 790], itemW: 120, itemGap: 8, circ: 96, btn: 80 }
};

interface SocialItem {
  glyph: Glyph;
  key: string;
  run: () => unknown;
}

/** Main menu: Play, daily challenge, daily reward, leaderboard, and the platform's social actions. */
export class LandingScene extends BaseScene {
  constructor() {
    super('Landing');
  }

  create(): void {
    this.setupFrame();
    const d = app.store.data;
    const f = app.platform.features;
    const c = L[this.o];
    this.addBackground(true);

    const amb: Record<Orient, Array<[number, number, number, number]>> = {
      p: [[112, 452, 0, 44], [628, 538, 1, 36], [60, 940, 2, 40], [656, 960, 0, 32]],
      l: [[110, 560, 0, 40], [560, 470, 1, 34], [620, 90, 2, 30]],
      s: [[120, 420, 0, 42], [880, 470, 1, 36], [100, 760, 2, 36], [900, 730, 0, 30]]
    };
    amb[this.o].forEach(([x, y, col, s]) => ambientFirefly(this, x, y, col, s));

    // Top bar: Best and coins (left), sound and settings (right).
    const chipH = this.o === 'l' ? 52 : 56;
    const best = new Chip(this, 32, c.topY + c.btn / 2, 'crown', i18n.t('landing.best', { score: d.best }), chipH, undefined, COLORS.primary);
    onLang(best, () => best.setText(i18n.t('landing.best', { score: d.best })));
    new Chip(this, 32 + best.w + 12, c.topY + c.btn / 2, 'coin', i18n.num(d.coins), chipH, () => this.openPopup('Skins'), COLORS.primary);

    const bx = this.W - 32 - c.btn / 2;
    new UIButton(this, bx, c.topY + c.btn / 2, { w: c.btn, h: c.btn, radius: 28, shadowDepth: 6, icon: 'settings', iconSize: c.btn * 0.55, onClick: () => this.openPopup('Settings') });
    const soundBtn = new UIButton(this, bx - c.btn - 16, c.topY + c.btn / 2, {
      w: c.btn,
      h: c.btn,
      radius: 28,
      shadowDepth: 6,
      icon: d.settings.sound ? 'sound-on' : 'sound-off',
      iconSize: c.btn * 0.55,
      onClick: () => {
        const on = !app.store.data.settings.sound;
        app.store.update({ settings: { ...app.store.data.settings, sound: on } });
        app.sound.setSfx(on);
        soundBtn.setIcon(on ? 'sound-on' : 'sound-off');
      }
    });

    // Logo (640×250 texture) and, in landscape, the jar under it.
    const [lx, ly, ls] = c.logo;
    this.add.image(lx, ly, 'logo').setOrigin(0).setScale(ls);
    if (this.o === 'l') this.add.image(lx + (640 * ls) / 2, 400 + 100, 'jar').setDisplaySize(160, 200);

    // Button column.
    const [cx0, cy0] = c.col;
    const mid = cx0 + c.colW / 2;
    let y = cy0;
    new UIButton(this, mid, y + c.playH / 2, {
      w: c.colW, h: c.playH, variant: 'primary', icon: 'play', iconSize: 48, labelKey: 'btn.play', fontSize: 40, letterSpacing: 2,
      onClick: () => this.play()
    });
    y += c.playH + c.gap;

    const playedToday = d.lastDailyDate === app.today;
    const daily = new UIButton(this, mid, y + c.secH / 2, {
      w: c.colW, h: c.secH, icon: 'calendar',
      labelKey: playedToday ? 'landing.dailyDone' : 'landing.daily', params: { n: d.streak },
      fontSize: playedToday ? 26 : 30,
      onClick: () => this.playDaily()
    });
    if (!playedToday) this.badge(daily, c.colW, c.secH, 'badge.new');
    y += c.secH + c.gap;

    if (f.dailyRewards) {
      const reward = new UIButton(this, mid, y + c.secH / 2, {
        w: c.colW, h: c.secH, icon: 'gift', labelKey: 'landing.reward', onClick: () => this.openPopup('DailyReward')
      });
      void app.platform.rewardDay().then((r) => {
        if (r.current && reward.scene) this.badge(reward, c.colW, c.secH, null);
      });
      y += c.secH + c.gap;
    }

    if (f.leaderboard === 'in_game' || f.leaderboard === 'native_popup') {
      new UIButton(this, mid, y + c.secH / 2, {
        w: c.colW, h: c.secH, icon: 'leaderboard', labelKey: 'landing.leaderboard',
        onClick: () => (f.leaderboard === 'in_game' ? this.scene.start('Leaderboard') : app.platform.showNativeLeaderboard())
      });
    }

    this.socialRow();

    // First playable frame is on screen: tell the platform, then load the music in the background.
    this.time.delayedCall(0, () => {
      app.platform.gameReady();
      app.sound.loadMusic(this);
    });
    onLang(this.add.zone(0, 0, 1, 1), () => this.scene.restart());
    this.events.on(Phaser.Scenes.Events.RESUME, () => this.scene.restart());
  }

  /** Pink "New" badge, or a dot when `key` is null, on a button's top-right corner. */
  private badge(btn: UIButton, w: number, h: number, key: string | null): void {
    const badge = this.add.container(btn.x + w / 2 - 40, btn.y - h / 2 + 4);
    const bg = this.add.graphics();
    if (key) {
      const bt = ltext(this, 0, 0, key, {}, bodyStyle(20, HEX.night, '700')).setOrigin(0.5);
      const bw = bt.width + 28;
      bg.fillStyle(COLORS.pink, 1).fillRoundedRect(-bw / 2, -18, bw, 36, 18);
      badge.add([bg, bt]);
    } else {
      bg.fillStyle(COLORS.pink, 1).fillCircle(0, 0, 14);
      bg.lineStyle(3, COLORS.night, 1).strokeCircle(0, 0, 14);
      badge.add(bg);
    }
    this.tweens.add({ targets: badge, scale: 1.08, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** Round icon buttons with labels; each appears only when the platform supports it. */
  private socialRow(): void {
    const f = app.platform.features;
    const p = app.platform;
    const items: SocialItem[] = [];
    if (f.invite) items.push({ glyph: 'invite', key: 'social.invite', run: () => p.invite() });
    if (f.share) items.push({ glyph: 'share', key: 'social.share', run: () => p.share() });
    if (f.community) items.push({ glyph: 'community', key: 'social.community', run: () => p.joinCommunity() });
    if (f.addToHome) items.push({ glyph: 'add-home', key: 'social.addHome', run: () => p.addToHomeScreen() });
    if (f.crossPromo) items.push({ glyph: 'more-games', key: 'promo.more', run: () => p.showMoreGames() });
    if (!items.length) return;
    const c = L[this.o];
    const rowW = 5 * c.itemW + 4 * c.itemGap;
    const used = items.length * c.itemW + (items.length - 1) * c.itemGap;
    const x0 = c.row[0] + (rowW - used) / 2;
    items.forEach((it, i) => {
      const x = x0 + c.itemW / 2 + i * (c.itemW + c.itemGap);
      const y = c.row[1] + c.circ / 2;
      new UIButton(this, x, y, {
        w: c.circ, h: c.circ, radius: c.circ / 2, shadowDepth: 6, icon: it.glyph, iconSize: c.circ * 0.46,
        onClick: () => {
          try {
            void Promise.resolve(it.run()).catch((e) => console.warn('[social]', e));
          } catch (e) {
            console.warn('[social]', e);
          }
        }
      });
      const t = ltext(this, x, y + c.circ / 2 + 14, it.key, {}, bodyStyle(this.o === 'l' ? 18 : 20, HEX.text, '600')).setOrigin(0.5, 0);
      fitText(t, c.itemW - 6, 12);
    });
  }

  private play(): void {
    const start: GameStart = { mode: 'normal', seed: freshSeed() };
    if (!app.store.data.tutorialDone) start.tutorial = true;
    this.scene.start('Game', start);
  }

  private playDaily(): void {
    if (app.store.data.lastDailyDate === app.today) {
      toast(this, i18n.t('toast.dailyDone'));
      return;
    }
    this.scene.start('Game', { mode: 'daily', seed: dailySeed(app.today) } satisfies GameStart);
  }

  private openPopup(key: 'Settings' | 'Skins' | 'DailyReward'): void {
    this.scene.launch(key, { from: 'Landing' });
    this.scene.pause();
  }
}
