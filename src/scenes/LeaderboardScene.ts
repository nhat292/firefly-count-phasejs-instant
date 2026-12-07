import Phaser from 'phaser';
import { COLORS, GAME, HEX } from '../config';
import { app } from '../core/app';
import { i18n } from '../core/i18n';
import type { LeaderboardRow } from '../fb/IFB';
import { addAvatar } from '../ui/Avatar';
import { toast } from '../ui/Toast';
import { bodyStyle, fitText, ltext, panel, titleStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

type Tab = 'friends' | 'context' | 'global' | 'today';
const TABS: Array<[Tab, string]> = [
  ['friends', 'lb.friends'],
  ['context', 'lb.context'],
  ['global', 'lb.global'],
  ['today', 'lb.today']
];

const LIST_TOP = 300;
const LIST_BOTTOM = 1090;
const ROW_H = 96;
const ROW_STEP = 108;
const MEDALS = [
  [COLORS.primary, COLORS.primaryShadow],
  [COLORS.silver, 0x93a0b4],
  [COLORS.bronze, 0xa86e45]
];

/** Friends / this chat / global / today leaderboards with "Dare" per row (G01/Screen/Leaderboard). */
export class LeaderboardScene extends Phaser.Scene {
  private tab: Tab = 'friends';
  private tabBar!: Phaser.GameObjects.Container;
  private list!: Phaser.GameObjects.Container;
  private overlay!: Phaser.GameObjects.Container;
  private scrollY = 0;
  private maxScroll = 0;
  private loadId = 0;

  constructor() {
    super('Leaderboard');
  }

  create(): void {
    this.add.image(360, 640, 'bg-nomoon');
    new UIButton(this, 88, 128, { w: 96, h: 96, icon: 'home', iconSize: 48, onClick: () => this.scene.start('Landing') });
    ltext(this, 156, 128, 'lb.title', {}, titleStyle(48, HEX.text, { fontStyle: '700' })).setOrigin(0, 0.5);

    this.tabBar = this.add.container(0, 0);
    this.list = this.add.container(0, 0);
    this.overlay = this.add.container(0, 0).setDepth(10);
    this.drawTabs();

    // Drag to scroll.
    let dragStart: number | null = null;
    let scrollStart = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y >= LIST_TOP && p.y <= LIST_BOTTOM) {
        dragStart = p.y;
        scrollStart = this.scrollY;
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (dragStart === null || !p.isDown) return;
      this.setScroll(scrollStart - (p.y - dragStart));
    });
    this.input.on('pointerup', () => (dragStart = null));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.setScroll(this.scrollY + dy));

    void this.loadTab();
  }

  private drawTabs(): void {
    this.tabBar.removeAll(true);
    const g = this.add.graphics();
    g.fillStyle(COLORS.deep, 1).fillRoundedRect(40, 200, 640, 76, 38);
    this.tabBar.add(g);
    const w = (640 - 16 - 12) / 4;
    TABS.forEach(([tab, key], i) => {
      const x = 48 + w / 2 + i * (w + 4);
      const active = tab === this.tab;
      const b = new UIButton(this, x, 238, {
        w,
        h: 60,
        radius: 30,
        shadowDepth: 0,
        variant: active ? 'primary' : 'ghost',
        labelKey: key,
        fontSize: 22,
        onClick: () => {
          if (this.tab === tab) return;
          this.tab = tab;
          this.drawTabs();
          void this.loadTab();
        }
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
      if (top < LIST_TOP) a = Math.max(0, 1 - (LIST_TOP - top) / (ROW_H * 0.6));
      if (bottom > LIST_BOTTOM) a = Math.min(a, Math.max(0, 1 - (bottom - LIST_BOTTOM) / (ROW_H * 0.6)));
      row.setAlpha(a).setVisible(a > 0.02);
    });
  }

  private message(key: string, withInvite: boolean): void {
    const top = 360;
    const h = withInvite ? 620 : 420;
    const bg = panel(this.add.graphics(), 80, top, 560, h);
    const jar = this.add.image(360, top + 48 + 100, 'jar').setDisplaySize(160, 200);
    const t = ltext(this, 360, top + 48 + 200 + 28, key, {}, bodyStyle(30, HEX.text, '700', { align: 'center', wordWrap: { width: 480 } })).setOrigin(0.5, 0);
    this.overlay.add([bg, jar, t]);
    if (withInvite) {
      const b = new UIButton(this, 360, top + h - 48 - 50, {
        w: 472,
        h: 100,
        variant: 'primary',
        icon: 'invite',
        labelKey: 'landing.invite',
        onClick: () => {
          if (!app.growth.available) toast(this, i18n.t('toast.fbOnly'));
          else void app.growth.invite();
        }
      });
      this.overlay.add(b);
    }
  }

  private async fetch(tab: Tab): Promise<{ rows: LeaderboardRow[]; board: string | null }> {
    const L = GAME.leaderboards;
    switch (tab) {
      case 'friends':
        return { rows: await app.fb.connectedEntries(L.global, 50), board: L.global };
      case 'context': {
        const ctx = app.fb.contextId();
        if (!ctx) return { rows: [], board: null };
        const board = `${L.context}.${ctx}`;
        return { rows: await app.fb.entries(board, 50, 0), board };
      }
      case 'global':
        return { rows: await app.fb.entries(L.global, 50, 0), board: L.global };
      case 'today':
        return { rows: await app.fb.connectedEntries(L.daily, 50), board: L.daily };
    }
  }

  private async loadTab(): Promise<void> {
    const id = ++this.loadId;
    this.list.removeAll(true);
    this.overlay.removeAll(true);
    this.scrollY = 0;
    this.list.y = 0;
    const loading = ltext(this, 360, 420, 'lb.loading', {}, bodyStyle(26, HEX.muted, '600')).setOrigin(0.5);
    this.overlay.add(loading);

    const tab = this.tab;
    const { rows, board } = await this.fetch(tab);
    if (id !== this.loadId || !this.scene.isActive()) return;
    this.overlay.removeAll(true);

    if (tab === 'context' && !board) {
      this.message('lb.noContext', false);
      return;
    }
    const others = rows.filter((r) => !r.isMe);
    if (rows.length === 0 || (tab !== 'global' && others.length === 0)) {
      this.message('lb.empty', true);
      return;
    }

    rows.forEach((r, i) => this.list.add(this.row(r, LIST_TOP + i * ROW_STEP)));
    this.maxScroll = Math.max(0, LIST_TOP + rows.length * ROW_STEP - 12 - LIST_BOTTOM);
    this.setScroll(0);

    // Pin my own row at the bottom when it is not in the list.
    let me = rows.find((r) => r.isMe) ?? null;
    if (!me && board) me = await app.fb.playerEntry(board);
    if (id !== this.loadId || !this.scene.isActive()) return;
    if (me && (!rows.some((r) => r.isMe) || rows.length * ROW_STEP > LIST_BOTTOM - LIST_TOP)) this.pinned(me);
  }

  private row(r: LeaderboardRow, y: number): Phaser.GameObjects.Container {
    const c = this.add.container(0, y);
    const g = this.add.graphics();
    g.fillStyle(r.isMe ? COLORS.secondary : COLORS.night2, 1).fillRoundedRect(40, 0, 640, ROW_H, 24);
    if (r.isMe) g.lineStyle(3, COLORS.primary, 1).strokeRoundedRect(41.5, 1.5, 637, ROW_H - 3, 22.5);
    c.add(g);
    const medal = r.rank <= 3 ? MEDALS[r.rank - 1] : null;
    if (medal) {
      g.fillStyle(medal[1], 1).fillCircle(84, 48, 24);
      g.fillStyle(medal[0], 1).fillCircle(84, 45.5, 21.5);
    }
    c.add(this.add.text(84, 49, String(r.rank), titleStyle(24, medal ? HEX.night : HEX.muted)).setOrigin(0.5));
    c.add(addAvatar(this, 152, 48, r.photo, r.name, 56, null));
    const name = this.add.text(196, 48, r.isMe ? i18n.t('lb.me') : r.name, bodyStyle(26, HEX.text, '600')).setOrigin(0, 0.5);
    fitText(name, r.isMe ? 340 : 240, 16);
    c.add(name);
    const scoreX = r.isMe ? 656 : 540;
    c.add(this.add.text(scoreX, 50, i18n.num(r.score), titleStyle(30, HEX.text, { fontStyle: '700' })).setOrigin(1, 0.5));
    if (!r.isMe) {
      c.add(
        new UIButton(this, 614, 48, {
          w: 104,
          h: 56,
          radius: 20,
          shadowDepth: 0,
          labelKey: 'lb.challenge',
          fontSize: 20,
          onClick: () => void this.dare(r)
        })
      );
    }
    return c;
  }

  private pinned(me: LeaderboardRow): void {
    const top = 1112;
    const g = this.add.graphics();
    g.fillStyle(COLORS.primaryShadow, 1).fillRoundedRect(24, top + 8, 672, 120, 32);
    g.fillStyle(COLORS.primary, 1).fillRoundedRect(24, top, 672, 120, 32);
    const rank = this.add.text(84, top + 62, String(me.rank), titleStyle(28, HEX.night)).setOrigin(0.5);
    const av = addAvatar(this, 156, top + 60, me.photo, me.name || i18n.t('lb.me'), 64, '#0B1D3A');
    const name = this.add.text(204, top + 60, i18n.t('lb.me'), bodyStyle(28, HEX.night, '700')).setOrigin(0, 0.5);
    const score = this.add.text(664, top + 62, i18n.num(me.score), titleStyle(34, HEX.night)).setOrigin(1, 0.5);
    this.overlay.add([g, rank, av, name, score]);
  }

  /** Challenge one friend with the fireflies of my best game. */
  private async dare(r: LeaderboardRow): Promise<void> {
    if (!app.growth.available) {
      toast(this, i18n.t('toast.fbOnly'));
      return;
    }
    const d = app.store.data;
    const ok = await app.growth.challenge(d.best, d.bestSeed || 1, r.playerId);
    if (ok) toast(this, i18n.t('toast.sent'));
  }
}
