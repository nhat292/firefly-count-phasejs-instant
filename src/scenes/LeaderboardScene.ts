import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { dailySeed } from '../core/rng';
import type { LeaderboardRow, Period } from '../platform/PlatformService';
import { addAvatar } from '../ui/Avatar';
import { BaseScene } from '../ui/BaseScene';
import type { Orient } from '../ui/layout';
import { toast } from '../ui/Toast';
import { bodyStyle, fitText, ltext, panel, titleStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

const TABS: Array<[Period, string]> = [
  ['daily', 'lb.today'],
  ['permanent', 'lb.allTime']
];

/** Positions from screen-leaderboard p / l (s follows p, fitted into 1000×1000). */
const L: Record<Orient, { headY: number; tabs: [number, number, number]; list: [number, number, number]; me: [number, number, number]; empty: [number, number] }> = {
  p: { headY: 80, tabs: [40, 200, 640], list: [40, 300, 640], me: [24, 1112, 672], empty: [80, 340] },
  l: { headY: 24, tabs: [760, 30, 480], list: [320, 136, 640], me: [304, 586, 672], empty: [360, 132] },
  s: { headY: 32, tabs: [180, 150, 640], list: [180, 250, 640], me: [164, 864, 672], empty: [220, 260] }
};
const ROW_H = 96;
const ROW_STEP = 108;
const ME_H = 104;
const MEDALS = [
  [COLORS.primary, COLORS.primaryShadow],
  [COLORS.silver, 0x93a0b4],
  [COLORS.bronze, 0xa86e45]
];

/** Today / All time leaderboard from the platform's in-game leaderboard (Bridge SaaS "main"). */
export class LeaderboardScene extends BaseScene {
  private tab: Period = 'daily';
  private tabBar!: Phaser.GameObjects.Container;
  private list!: Phaser.GameObjects.Container;
  private overlay!: Phaser.GameObjects.Container;
  private scrollY = 0;
  private maxScroll = 0;
  private loadId = 0;
  private listTop = 0;
  private listBottom = 0;

  constructor() {
    super('Leaderboard');
  }

  create(): void {
    this.setupFrame();
    const c = L[this.o];
    this.addBackground(false);
    const btn = this.o === 'p' ? 96 : 80;
    new UIButton(this, 32 + btn / 2, c.headY + btn / 2, { w: btn, h: btn, icon: 'home', iconSize: btn / 2, onClick: () => this.scene.start('Landing') });
    ltext(this, 32 + btn + 28, c.headY + btn / 2, 'lb.title', {}, titleStyle(this.o === 'p' ? 48 : 40, HEX.text, { fontStyle: '700' })).setOrigin(0, 0.5);

    this.listTop = c.list[1];
    this.listBottom = c.me[1] - 16;
    this.tabBar = this.add.container(0, 0);
    this.list = this.add.container(0, 0);
    this.overlay = this.add.container(0, 0).setDepth(10);
    this.drawTabs();

    // Drag or wheel to scroll.
    let dragStart: number | null = null;
    let scrollStart = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.worldY >= this.listTop && p.worldY <= this.listBottom) {
        dragStart = p.worldY;
        scrollStart = this.scrollY;
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (dragStart === null || !p.isDown) return;
      this.setScroll(scrollStart - (p.worldY - dragStart));
    });
    this.input.on('pointerup', () => (dragStart = null));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.setScroll(this.scrollY + dy));
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.switchTab(this.tab === 'daily' ? 'permanent' : 'daily');
    });

    void this.loadTab();
  }

  private switchTab(tab: Period): void {
    if (this.tab === tab) return;
    this.tab = tab;
    this.drawTabs();
    void this.loadTab();
  }

  private drawTabs(): void {
    const [x, y, w] = L[this.o].tabs;
    this.tabBar.removeAll(true);
    const g = this.add.graphics();
    g.fillStyle(COLORS.deep, 1).fillRoundedRect(x, y, w, 76, 38);
    this.tabBar.add(g);
    const tw = (w - 16 - 4) / 2;
    TABS.forEach(([tab, key], i) => {
      const b = new UIButton(this, x + 8 + tw / 2 + i * (tw + 4), y + 38, {
        w: tw, h: 60, radius: 30, shadowDepth: 0, variant: tab === this.tab ? 'primary' : 'ghost', labelKey: key, fontSize: 24,
        onClick: () => this.switchTab(tab)
      });
      this.tabBar.add(b);
    });
  }

  private setScroll(y: number): void {
    this.scrollY = Phaser.Math.Clamp(y, 0, this.maxScroll);
    this.list.y = -this.scrollY;
    // Rows fade out at the list edges instead of being clipped.
    this.list.each((row: Phaser.GameObjects.Container) => {
      const top = row.y - this.scrollY;
      const bottom = top + ROW_H;
      let a = 1;
      if (top < this.listTop) a = Math.max(0, 1 - (this.listTop - top) / (ROW_H * 0.6));
      if (bottom > this.listBottom) a = Math.min(a, Math.max(0, 1 - (bottom - this.listBottom) / (ROW_H * 0.6)));
      row.setAlpha(a).setVisible(a > 0.02);
    });
  }

  /** "Be the first!" with the jar and a Daily challenge button. */
  private empty(): void {
    const [x, top] = L[this.o].empty;
    const wide = this.o === 'l';
    const h = wide ? 420 : 560;
    const bg = panel(this.add.graphics(), x, top, 560, h);
    const jarH = wide ? 150 : 200;
    const jar = this.add.image(x + 280, top + 40 + jarH / 2, 'jar').setDisplaySize(jarH * 0.8, jarH);
    const needsSignIn = app.platform.playerId === null && app.platform.canAuthorize;
    const t = ltext(this, x + 280, top + 40 + jarH + 24, needsSignIn ? 'lb.signInHint' : 'lb.empty', {}, bodyStyle(28, HEX.text, '700', { align: 'center', wordWrap: { width: 480 } })).setOrigin(0.5, 0);
    if (needsSignIn) {
      const s = new UIButton(this, x + 280, top + h - 40 - 50, {
        w: 472, h: 100, variant: 'primary', icon: 'leaderboard', labelKey: 'lb.signIn',
        onClick: async () => {
          if (!(await app.platform.authorize())) return;
          await app.platform.submitBest(app.store.data.best);
          if (this.scene.isActive()) void this.loadTab();
        }
      });
      this.overlay.add([bg, jar, t, s]);
      return;
    }
    const played = app.store.data.lastDailyDate === app.today;
    const b = new UIButton(this, x + 280, top + h - 40 - 50, {
      w: 472, h: 100, variant: 'primary', icon: 'calendar', labelKey: 'landing.daily',
      onClick: () => {
        if (played) toast(this, i18n.t('toast.dailyDone'));
        else this.scene.start('Game', { mode: 'daily', seed: dailySeed(app.today) } satisfies GameStart);
      }
    });
    this.overlay.add([bg, jar, t, b]);
  }

  private async loadTab(): Promise<void> {
    const id = ++this.loadId;
    this.list.removeAll(true);
    this.overlay.removeAll(true);
    this.scrollY = 0;
    this.list.y = 0;
    const [lx, , lw] = L[this.o].list;
    const loading = ltext(this, lx + lw / 2, this.listTop + 120, 'lb.loading', {}, bodyStyle(26, HEX.muted, '600')).setOrigin(0.5);
    this.overlay.add(loading);

    const rows = await app.platform.entries(this.tab);
    if (id !== this.loadId || !this.scene.isActive()) return;
    this.overlay.removeAll(true);

    if (rows.length === 0) {
      this.empty();
      return;
    }
    rows.forEach((r, i) => this.list.add(this.row(r, this.listTop + i * ROW_STEP)));
    this.maxScroll = Math.max(0, this.listTop + rows.length * ROW_STEP - 12 - this.listBottom);
    this.setScroll(0);
    const me = rows.find((r) => r.isMe);
    if (me) this.pinned(me);
  }

  private row(r: LeaderboardRow, y: number): Phaser.GameObjects.Container {
    const [x, , w] = L[this.o].list;
    const c = this.add.container(0, y);
    const g = this.add.graphics();
    g.fillStyle(r.isMe ? COLORS.secondary : COLORS.night2, 1).fillRoundedRect(x, 0, w, ROW_H, 24);
    if (r.isMe) g.lineStyle(3, COLORS.primary, 1).strokeRoundedRect(x + 1.5, 1.5, w - 3, ROW_H - 3, 22.5);
    c.add(g);
    const medal = r.rank >= 1 && r.rank <= 3 ? MEDALS[r.rank - 1] : null;
    if (medal) {
      g.fillStyle(medal[1], 1).fillCircle(x + 44, 48, 24);
      g.fillStyle(medal[0], 1).fillCircle(x + 44, 45.5, 21.5);
    }
    c.add(this.add.text(x + 44, 49, String(r.rank), titleStyle(24, medal ? HEX.night : HEX.muted)).setOrigin(0.5));
    c.add(addAvatar(this, x + 112, 48, r.photo, r.name, 56, null));
    const name = this.add.text(x + 156, 48, r.isMe ? i18n.t('lb.you') : r.name || '—', bodyStyle(26, HEX.text, '600')).setOrigin(0, 0.5);
    fitText(name, w - 156 - 150, 16);
    c.add(name);
    c.add(this.add.text(x + w - 24, 50, i18n.num(r.score), titleStyle(30, HEX.text, { fontStyle: '700' })).setOrigin(1, 0.5));
    return c;
  }

  private pinned(me: LeaderboardRow): void {
    const [x, top, w] = L[this.o].me;
    const g = this.add.graphics();
    g.fillStyle(COLORS.primaryShadow, 1).fillRoundedRect(x, top + 8, w, ME_H, 32);
    g.fillStyle(COLORS.primary, 1).fillRoundedRect(x, top, w, ME_H, 32);
    const rank = this.add.text(x + 60, top + 54, String(me.rank), titleStyle(28, HEX.night)).setOrigin(0.5);
    const av = addAvatar(this, x + 132, top + 52, me.photo, me.name || i18n.t('lb.you'), 64, '#0B1D3A');
    const name = ltext(this, x + 180, top + 52, 'lb.you', {}, bodyStyle(28, HEX.night, '700')).setOrigin(0, 0.5);
    const score = this.add.text(x + w - 32, top + 54, i18n.num(me.score), titleStyle(34, HEX.night)).setOrigin(1, 0.5);
    this.overlay.add([g, rank, av, name, score]);
  }
}
