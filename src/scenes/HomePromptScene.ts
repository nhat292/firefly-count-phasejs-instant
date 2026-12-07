import { HEX } from '../config';
import { app } from '../core/app';
import { Popup } from '../ui/Popup';
import { bodyStyle, iconKey, ltext } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

/** Small "Add to home screen?" popup after the 2nd game or a new best, at most once every 3 days. */
export class HomePromptScene extends Popup {
  constructor() {
    super('HomePrompt');
  }

  create(): void {
    this.setupFrame();
    const r = this.frame(560, 420, 'social.addHome');
    this.add.image(this.W / 2, r.y + 150, iconKey('add-home')).setDisplaySize(64, 64);
    ltext(this, this.W / 2, r.y + 226, 'home.prompt', {}, bodyStyle(26, HEX.text, '600', { align: 'center', wordWrap: { width: 480 } })).setOrigin(0.5);
    const y = r.y + r.h - 80;
    new UIButton(this, r.x + 40 + 114, y, { w: 228, h: 88, labelKey: 'home.later', fontSize: 26, onClick: () => this.close() });
    new UIButton(this, r.x + r.w - 40 - 114, y, {
      w: 228, h: 88, variant: 'primary', icon: 'add-home', labelKey: 'home.add', fontSize: 26,
      onClick: () => {
        void app.platform.addToHomeScreen().catch(() => undefined);
        this.close();
      }
    });
  }
}
