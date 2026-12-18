import Phaser from 'phaser';
import { COLORS } from '../config';
import { classify, display, fitFrame, FRAMES, type Orient, type Rect } from './layout';

/**
 * A scene laid out in one of the three design frames (p 720×1280, l 1280×720, s 1000×1000).
 * Call `setupFrame()` first thing in create(). When the orientation class changes, the scene is
 * rebuilt (`onOrientation`, default: restart with the same data); otherwise only the camera and the
 * cover layers (background, dimmer) are refitted.
 */
export abstract class BaseScene extends Phaser.Scene {
  o: Orient = 'p';
  W = 720;
  H = 1280;
  view: Rect = { x: 0, y: 0, w: 720, h: 1280 };
  private covers: Array<() => void> = [];

  protected setupFrame(): void {
    this.covers = [];
    this.fit();
    const onResize = () => {
      const before = this.o;
      this.fit();
      if (this.o !== before) this.onOrientation();
      else this.covers.forEach((f) => f());
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize));
  }

  private fit(): void {
    const { width, height } = this.scale.gameSize;
    this.o = classify(width, height);
    const F = FRAMES[this.o];
    this.W = F.w;
    this.H = F.h;
    const { zoom, view } = fitFrame(width, height, this.o);
    this.view = view;
    display.zoom = zoom;
    const cam = this.cameras.main;
    cam.setSize(width, height);
    cam.setZoom(zoom);
    cam.centerOn(F.w / 2, F.h / 2);
  }

  /** The orientation class changed: rebuild. */
  protected onOrientation(): void {
    this.scene.restart(this.sys.settings.data);
  }

  get isLandscape(): boolean {
    return this.o !== 'p';
  }

  /** Keep `apply` run whenever the visible area changes without an orientation change. */
  protected cover(apply: () => void, owner?: Phaser.GameObjects.GameObject): void {
    apply();
    this.covers.push(apply);
    // A destroyed object must not be refitted: drop its cover with it.
    owner?.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.covers = this.covers.filter((f) => f !== apply);
    });
  }

  /** Night background covering the whole screen, bamboo kept at the bottom. */
  addBackground(moon = true): Phaser.GameObjects.Image {
    const img = this.add.image(0, 0, `bg:${this.o}${moon ? '' : ':nomoon'}`).setOrigin(0.5, 1).setDepth(-100);
    this.cover(() => {
      const v = this.view;
      const s = Math.max(v.w / img.width, v.h / img.height);
      img.setScale(s).setPosition(v.x + v.w / 2, v.y + v.h);
    }, img);
    return img;
  }

  /** Full-screen dim layer that also swallows input. */
  addDimmer(alpha = 0.6): Phaser.GameObjects.Rectangle {
    const r = this.add.rectangle(0, 0, 10, 10, COLORS.deep, alpha).setOrigin(0).setInteractive();
    this.cover(() => {
      const v = this.view;
      r.setPosition(v.x - 2, v.y - 2).setSize(v.w + 4, v.h + 4);
      r.input?.hitArea.setTo(0, 0, v.w + 4, v.h + 4);
    }, r);
    return r;
  }
}
