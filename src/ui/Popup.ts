import { HEX } from '../config';
import { app } from '../core/app';
import { BaseScene } from './BaseScene';
import { ltext, panel, titleStyle } from './theme';
import { UIButton } from './UIButton';

/**
 * A popup scene over another scene (Landing, Pause…): dimmer, centred panel, title, optional close (×).
 * Closing resumes the scene below; Landing is rebuilt so it shows fresh coins / badges.
 */
export abstract class Popup extends BaseScene {
  protected from = 'Landing';

  init(data: { from?: string }): void {
    this.from = data?.from ?? 'Landing';
  }

  /** Panel centred in the frame; returns its rect. */
  protected frame(w: number, h: number, titleKey: string, closeX = false): { x: number; y: number; w: number; h: number } {
    this.addDimmer(0.6);
    const x = Math.round((this.W - w) / 2);
    const y = Math.round((this.H - h) / 2);
    panel(this.add.graphics(), x, y, w, h);
    ltext(this, this.W / 2, y + 58, titleKey, {}, titleStyle(40, HEX.text, { fontStyle: '700' })).setOrigin(0.5);
    if (closeX) new UIButton(this, x + w - 52, y + 52, { w: 72, h: 72, radius: 24, shadowDepth: 0, variant: 'dark', icon: 'close', iconSize: 36, onClick: () => this.close() });
    return { x, y, w, h };
  }

  close(): void {
    void app.store.flush();
    const from = this.from;
    this.scene.stop();
    if (this.scene.isPaused(from)) this.scene.resume(from);
    else if (from === 'Landing') this.scene.get(from).scene.restart();
    this.scene.get(from).events.emit('popupClosed');
  }
}
