import { COLORS, HEX, RARE_FALLBACK_COINS, RARE_SKIN } from '../config';
import { app } from '../core/app';
import { i18n } from '../core/i18n';
import { parseReward } from '../core/storage';
import type { Orient } from '../ui/layout';
import { Popup } from '../ui/Popup';
import { toast } from '../ui/Toast';
import { bodyStyle, fireflyKey, fitText, iconKey, ltext, panel, titleStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

const POS: Record<Orient, { x: number; y: number; w: number; cols: number; tileH: number }> = {
  p: { x: 40, y: 300, w: 640, cols: 4, tileH: 150 },
  l: { x: 120, y: 150, w: 1040, cols: 7, tileH: 160 },
  s: { x: 180, y: 160, w: 640, cols: 4, tileH: 150 }
};

/**
 * Daily reward (screen-reward p / l): 7 days from Bridge dailyRewards (playgama-bridge-config.json).
 * Days 1–6 give coins, day 7 the rare firefly skin. "Watch ad: ×2" doubles it when rewarded ads exist.
 */
export class DailyRewardScene extends Popup {
  private day = 0;
  private current: string | null = null;
  private rewards: string[] = [];
  private busy = false;

  constructor() {
    super('DailyReward');
  }

  create(): void {
    this.setupFrame();
    this.addDimmer(0.6);
    void app.platform.rewardDay().then((r) => {
      if (!this.scene.isActive()) return;
      this.day = r.day;
      this.current = r.current;
      this.rewards = r.rewards;
      this.draw();
    });
  }

  private draw(): void {
    const c = POS[this.o];
    const n = this.rewards.length || 7;
    const rows = Math.ceil(n / c.cols);
    const wide = this.o === 'l';
    const btnH = wide ? 96 : 100;
    const btnsH = wide ? btnH : btnH + 16 + 88;
    const h = 100 + rows * c.tileH + (rows - 1) * 12 + 28 + btnsH + 32;
    panel(this.add.graphics(), c.x, c.y, c.w, h);
    ltext(this, c.x + c.w / 2, c.y + 56, 'reward.title', {}, titleStyle(40, HEX.text, { fontStyle: '700' })).setOrigin(0.5);
    new UIButton(this, c.x + c.w - 52, c.y + 52, { w: 72, h: 72, radius: 24, shadowDepth: 0, variant: 'dark', icon: 'close', iconSize: 36, onClick: () => this.close() });

    // Claimed today when there is no current reward: the last claimed day is the one before `day`.
    const claimedAll = this.current === null && this.day === 0;
    const tw = (c.w - 48 - (c.cols - 1) * 12) / c.cols;
    for (let i = 0; i < n; i++) {
      const col = i % c.cols;
      const row = Math.floor(i / c.cols);
      const last = i === n - 1 && n % c.cols !== 0;
      const w = last ? tw * (c.cols - col) + 12 * (c.cols - col - 1) : tw;
      const x = c.x + 24 + col * (tw + 12);
      const y = c.y + 100 + row * (c.tileH + 12);
      const state = claimedAll || i < this.day ? 'claimed' : i === this.day && this.current ? 'today' : 'later';
      this.tile(x, y, w, c.tileH, i, this.rewards[i] ?? '', state);
    }

    const by = c.y + 100 + rows * c.tileH + (rows - 1) * 12 + 28;
    const canClaim = this.current !== null;
    const ad = canClaim && app.platform.features.rewarded;
    if (!canClaim) {
      const t = ltext(this, c.x + c.w / 2, by + btnH / 2, 'reward.claimed', {}, bodyStyle(28, HEX.muted, '700')).setOrigin(0.5);
      fitText(t, c.w - 48);
      return;
    }
    const bw = wide && ad ? (c.w - 48 - 16) / 2 : c.w - 48;
    new UIButton(this, c.x + 24 + bw / 2, by + btnH / 2, { w: bw, h: btnH, variant: 'primary', icon: 'gift', labelKey: 'reward.claim', fontSize: 32, onClick: () => void this.claim(false) });
    if (ad) {
      const ax = wide ? c.x + 24 + bw + 16 + bw / 2 : c.x + c.w / 2;
      const ay = wide ? by + btnH / 2 : by + btnH + 16 + 44;
      new UIButton(this, ax, ay, { w: bw, h: wide ? btnH : 88, variant: 'green', icon: 'video', labelKey: 'reward.double', fontSize: 28, onClick: () => void this.claim(true) });
    }
  }

  private tile(x: number, y: number, w: number, h: number, i: number, id: string, state: 'claimed' | 'today' | 'later'): void {
    const g = this.add.graphics();
    const today = state === 'today';
    g.fillStyle(today ? COLORS.secondary : COLORS.night, 1).fillRoundedRect(x, y, w, h, 24);
    g.lineStyle(today ? 5 : 3, today ? COLORS.primary : COLORS.border, 1).strokeRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 22);
    const cx = x + w / 2;
    ltext(this, cx, y + 26, 'reward.day', { n: i + 1 }, bodyStyle(20, today ? HEX.primary : HEX.muted, '700')).setOrigin(0.5);
    const r = parseReward(id);
    if (state === 'claimed') {
      g.fillStyle(COLORS.green, 1).fillCircle(cx, y + h / 2 + 6, 26);
      this.add.image(cx, y + h / 2 + 6, iconKey('check', true)).setDisplaySize(32, 32);
      if (!this.isLandscape || w > 140) this.add.text(cx, y + h - 22, r.skin ? '★' : `+${i18n.num(r.coins)}`, bodyStyle(20, HEX.muted, '700')).setOrigin(0.5);
      g.setAlpha(0.8);
      return;
    }
    if (r.skin) {
      this.add.image(cx, y + h / 2 + 2, fireflyKey(1, true, RARE_SKIN)).setDisplaySize(64, 64);
      this.add.image(cx + 30, y + 52, iconKey('crown')).setDisplaySize(26, 26).setTint(COLORS.primary);
      const t = ltext(this, cx, y + h - 22, 'reward.skin', {}, bodyStyle(20, HEX.text, '700')).setOrigin(0.5);
      fitText(t, w - 16, 12);
    } else {
      this.add.image(cx, y + h / 2 + 2, iconKey('coin')).setDisplaySize(52, 52).setTint(COLORS.primary);
      this.add.text(cx, y + h - 22, `+${i18n.num(r.coins)}`, titleStyle(24, HEX.text)).setOrigin(0.5);
    }
    if (today) this.tweens.add({ targets: g, alpha: 0.75, duration: 700, yoyo: true, repeat: -1 });
  }

  private async claim(double: boolean): Promise<void> {
    if (this.busy || !this.current) return;
    this.busy = true;
    const id = this.current;
    if (double && !(await app.platform.showRewarded())) {
      this.busy = false;
      toast(this, i18n.t('toast.noAd'));
      return;
    }
    const ok = await app.platform.claimReward();
    if (!ok || !this.scene.isActive()) {
      this.busy = false;
      if (this.scene.isActive()) toast(this, i18n.t('toast.error'));
      return;
    }
    const d = app.store.data;
    const r = parseReward(id);
    let coins = r.coins * (double ? 2 : 1);
    const skins = [...d.skins];
    let gotSkin = false;
    if (r.skin) {
      if (skins.includes(RARE_SKIN)) coins += RARE_FALLBACK_COINS;
      else {
        skins.push(RARE_SKIN);
        gotSkin = true;
      }
      if (double) coins += RARE_FALLBACK_COINS;
    }
    app.store.update({ coins: d.coins + coins, skins });
    void app.store.flush();
    app.sound.play('chime');
    this.busy = false;
    this.scene.restart({ from: this.from });
    const msg = gotSkin ? i18n.t('reward.gotSkin', { name: i18n.t(`skin.${RARE_SKIN}`) }) : i18n.t('reward.got', { n: coins });
    this.time.delayedCall(50, () => toast(this, msg));
  }
}
