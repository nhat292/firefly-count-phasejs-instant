import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { dailySeed, freshSeed, utcDate } from '../core/rng';
import { addAvatar } from '../ui/Avatar';
import { ambientFirefly } from '../ui/Fireflies';
import { toast } from '../ui/Toast';
import { bodyStyle, fitText, ltext, onLang } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

/** Main menu: play, daily challenge, leaderboard, invite; challenge banner when opened from a challenge. */
export class LandingScene extends Phaser.Scene {
  constructor() {
    super('Landing');
  }

  create(): void {
    const d = app.store.data;
    const me = app.fb.player();
    this.add.image(360, 640, 'bg');
    ambientFirefly(this, 112, 452, 0, 44);
    ambientFirefly(this, 628, 538, 1, 36);
    ambientFirefly(this, 60, 1000, 2, 40);
    ambientFirefly(this, 656, 1056, 0, 32);

    // Player card (top-left)
    const displayName = () => me.name || i18n.t('lb.me');
    addAvatar(this, 64, 120, me.photo, displayName(), 64);
    const name = ltext(this, 112, 94, 'lb.me', {}, bodyStyle(24, HEX.text, '700'));
    name.setText(displayName());
    onLang(name, () => name.setText(displayName()));
    fitText(name, 300);
    ltext(this, 112, 126, 'landing.best', { score: d.best }, bodyStyle(20, HEX.muted, '500'));

    // Settings + sound (top-right)
    new UIButton(this, 552, 120, { w: 80, h: 80, radius: 28, shadowDepth: 6, icon: 'settings', iconSize: 44, onClick: () => this.openSettings() });
    const soundBtn = new UIButton(this, 648, 120, {
      w: 80,
      h: 80,
      radius: 28,
      shadowDepth: 6,
      icon: d.settings.sound ? 'sound-on' : 'sound-off',
      iconSize: 44,
      onClick: () => {
        const on = !app.store.data.settings.sound;
        app.store.update({ settings: { ...app.store.data.settings, sound: on } });
        app.sound.setSfx(on);
        soundBtn.setIcon(on ? 'sound-on' : 'sound-off');
      }
    });

    // Logo (576×216 at 72,200)
    this.add.image(360, 200 + 108, 'logo').setDisplaySize(576, 225);

    // Button column
    let y = 470;
    const ch = app.pendingChallenge;
    if (ch) {
      this.challengeBanner(ch, y);
      y += 160 + 24;
    }
    new UIButton(this, 360, y + 60, {
      w: 560,
      h: 120,
      variant: 'primary',
      icon: 'play',
      iconSize: 48,
      labelKey: 'btn.play',
      fontSize: 40,
      letterSpacing: 2,
      onClick: () => this.play()
    });
    y += 120 + 24;

    const today = utcDate();
    const playedToday = d.lastDailyDate === today;
    const daily = new UIButton(this, 360, y + 50, {
      w: 560,
      h: 100,
      icon: 'calendar',
      labelKey: playedToday ? 'landing.dailyDone' : 'landing.daily',
      params: { n: d.streak },
      fontSize: playedToday ? 26 : 30,
      onClick: () => this.playDaily()
    });
    if (!playedToday) {
      const badge = this.add.container(daily.x + 250, daily.y - 46);
      const bt = ltext(this, 0, 0, 'badge.new', {}, bodyStyle(20, HEX.night, '700')).setOrigin(0.5);
      const bg = this.add.graphics();
      const bw = bt.width + 28;
      bg.fillStyle(COLORS.pink, 1).fillRoundedRect(-bw / 2, -18, bw, 36, 18);
      badge.add([bg, bt]);
      this.tweens.add({ targets: badge, scale: 1.08, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    y += 100 + 24;
    new UIButton(this, 360, y + 50, {
      w: 560,
      h: 100,
      icon: 'leaderboard',
      labelKey: 'landing.leaderboard',
      onClick: () => this.scene.start('Leaderboard')
    });
    y += 100 + 24;
    new UIButton(this, 360, y + 50, {
      w: 560,
      h: 100,
      icon: 'invite',
      labelKey: 'landing.invite',
      onClick: () => void this.invite()
    });

    if (app.entry?.type === 'invite' && app.entry.fromName) {
      const from = app.entry.fromName;
      app.entry = null;
      this.time.delayedCall(400, () => toast(this, i18n.t('landing.welcome', { name: from }), 3000));
    }

    void app.ads.preload();
    onLang(this.add.zone(0, 0, 1, 1), () => this.scene.restart());
  }

  private challengeBanner(ch: GameStart, top: number): void {
    const g = this.add.graphics();
    g.fillStyle(COLORS.night2, 1).fillRoundedRect(40, top, 640, 160, 32);
    g.lineStyle(4, COLORS.primary, 1).strokeRoundedRect(42, top + 2, 636, 156, 30);
    addAvatar(this, 40 + 24 + 48, top + 80, null, ch.fromName || '?', 96);
    const title = ltext(this, 184, 0, 'challenge.banner', { name: ch.fromName ?? '', score: ch.target ?? 0 }, bodyStyle(26, HEX.text, '700', { wordWrap: { width: 330 }, lineSpacing: -4 }));
    const sub = ltext(this, 184, 0, 'challenge.sameSet', {}, bodyStyle(20, HEX.muted, '500'));
    fitText(sub, 330, 14);
    // Centre the (possibly two-line) title and the subtitle together.
    const layout = () => {
      const h = title.height + 4 + sub.height;
      title.setY(top + 80 - h / 2);
      sub.setY(title.y + title.height + 4);
    };
    layout();
    onLang(sub, layout);
    new UIButton(this, 600, top + 80, {
      w: 120,
      h: 68,
      radius: 24,
      shadowDepth: 6,
      variant: 'primary',
      labelKey: 'challenge.accept',
      fontSize: 22,
      onClick: () => {
        const start = { ...ch };
        app.pendingChallenge = null;
        this.scene.start('Game', start);
      }
    });
  }

  private play(): void {
    const start: GameStart = { mode: 'normal', seed: freshSeed() };
    if (!app.store.data.tutorialDone) start.tutorial = true;
    this.scene.start('Game', start);
  }

  private playDaily(): void {
    const today = utcDate();
    if (app.store.data.lastDailyDate === today) {
      toast(this, i18n.t('toast.dailyDone'));
      return;
    }
    this.scene.start('Game', { mode: 'daily', seed: dailySeed(today) } satisfies GameStart);
  }

  private async invite(): Promise<void> {
    if (!app.growth.available) {
      toast(this, i18n.t('toast.fbOnly'));
      return;
    }
    await app.growth.invite();
  }

  private openSettings(): void {
    this.scene.launch('Settings', { from: 'Landing' });
    this.scene.pause();
  }
}
