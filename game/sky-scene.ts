import type Phaser from 'phaser';
import { AIM_PX, type Grade, type Kind, type Run } from '../shared/rules.ts';
import { BaseScene, calm, WIDTH } from './base-scene.ts';

const X = WIDTH / 2;
// Cameras on the big screen are wider and taller than a phone, so the world continues past its edges.
const SPILL = 420;
const DEPTH = { mascot: 1, target: 2, ground: 3, falling: 4, aim: 5, gun: 6, flash: 7 };

/** Targets fly across the sky. One tap fires at whatever is in the ring. A phone with a motion sensor moves the ring. */
export class SkyScene extends BaseScene {
  private targets = new Map<number, Phaser.GameObjects.Image>();
  private falling = new Set<Phaser.GameObjects.Image>();
  private ring!: Phaser.GameObjects.Image;
  private cue!: Phaser.GameObjects.Arc;
  private gun!: Phaser.GameObjects.Image;
  private mascot!: Phaser.GameObjects.Image;
  private flash!: Phaser.GameObjects.Rectangle;
  private groundY = 0;
  private lastMultiplier = 1;
  aimY = 0;

  constructor(key = 'sky', height?: number) { super(key, height); }

  protected build() {
    const h = this.worldHeight;
    this.aimY = Math.round(h * 0.4);
    this.groundY = Math.round(h * 0.66);
    const wide = WIDTH + SPILL * 2;
    this.add.rectangle(-SPILL, -SPILL, wide, h + SPILL * 2, 0x00aeef).setOrigin(0);
    this.add.tileSprite(-SPILL, Math.round(h * 0.4), wide, h, 'dither').setOrigin(0);
    for (const [x, y, s] of [[20, 0.17, 3], [188, 0.24, 4], [130, 0.11, 2], [-90, 0.3, 4], [310, 0.14, 3]]) {
      this.add.image(x, h * y, 'cloud').setScale(s).setTint(0x8fdcf7);
    }
    for (const [x, s] of [[30, 4], [200, 5], [330, 3]]) {
      this.add.image(x, this.groundY - 2 * s, 'cloud').setScale(s).setTint(0x8fdcf7);
    }
    this.mascot = this.add.image(46, this.groundY + 60, 'mascot-cheer').setScale(2).setDepth(DEPTH.mascot);
    this.add.rectangle(-SPILL, this.groundY, wide, h + SPILL, 0xffffff).setOrigin(0).setDepth(DEPTH.ground);
    this.add.rectangle(-SPILL, this.groundY, wide, 4, 0x000000).setOrigin(0).setDepth(DEPTH.ground);
    this.ring = this.add.image(X, this.aimY, 'ring').setDepth(DEPTH.aim);
    this.cue = this.add.circle(0, 0, 30).setStrokeStyle(3, 0x000000).setDepth(DEPTH.aim).setVisible(false);
    this.gun = this.add.image(X, this.gunY(), 'gun').setScale(1.4).setDepth(DEPTH.gun);
    this.flash = this.add.rectangle(-SPILL, -SPILL, wide, h + SPILL * 2, 0xffffff).setOrigin(0).setAlpha(0).setDepth(DEPTH.flash);
  }

  private gunY() { return this.groundY + 66; }

  protected clear() {
    for (const image of [...this.targets.values(), ...this.falling]) image.destroy();
    this.targets.clear();
    this.falling.clear();
    this.tweens.killAll();
    this.lastMultiplier = 1;
    this.gun.setPosition(X, this.gunY()).setAngle(0);
    this.ring.setPosition(X, this.aimY).setScale(1);
    this.flash.setAlpha(0);
    this.mascot.setY(this.groundY + 60);
    this.cue.setVisible(false);
  }

  protected place(run: Run, t: number) {
    const { x: aimX, y: aimY } = this.aim;
    this.ring.setPosition(X + aimX, this.aimY + aimY);
    // The gun leans toward the ring, so a watcher sees the aiming.
    this.gun.setX(X + aimX * 0.3).setAngle(aimX * 0.22);
    let locked = false;
    let next = true;
    this.cue.setVisible(false);
    for (let i = 0; i < run.notes.length; i++) {
      const note = run.notes[i];
      const p = (note.time - t) / note.travel;
      if (p > 2) break;
      if (p < -1.6 || (run.done.has(i) && !this.targets.has(i))) {
        this.targets.get(i)?.destroy();
        this.targets.delete(i);
        continue;
      }
      const at = run.positionAt(i, t);
      let target = this.targets.get(i);
      if (!target) this.targets.set(i, target = this.add.image(0, 0, note.kind).setScale(2).setDepth(DEPTH.target));
      target.setPosition(Math.round(X + at.x), Math.round(this.aimY + at.y));
      if (note.kind === 'cloud') target.setTexture(Math.floor(t / 110) % 2 ? 'flyer-up' : 'flyer-down').setFlipX(false);
      // Only the next target gets the closing circle, decoys included, so it shows when and never what.
      if (run.gyro) {
        locked ||= !run.done.has(i) && Math.hypot(at.x - aimX, at.y - aimY) <= AIM_PX.close;
      } else if (next && !run.done.has(i) && p > 0) {
        next = false;
        if (p < 0.75) this.cue.setVisible(true).setPosition(target.x, target.y).setRadius(26 + p * 56);
      }
    }
    // With a moving ring there is no fixed moment to tap. The ring tightens on anything inside it, decoys included.
    this.ring.setScale(locked ? 0.86 : 1);
  }

  protected shoot(note: number, grade: Grade) {
    this.gun.setY(this.gunY() + 12);
    this.tweens.add({ targets: this.gun, y: this.gunY(), duration: 120 });
    const target = this.targets.get(note);
    if (!target) return;
    this.targets.delete(note);
    this.falling.add(target);
    target.setTexture('flyer-hit').setDepth(DEPTH.falling);
    this.burst(target.x, target.y, grade === 'perfect' ? 6 : grade === 'good' ? 3 : 1);
    this.tweens.add({
      targets: target, y: this.groundY + 14, x: target.x + (target.x < X ? -26 : 26), angle: grade === 'close' ? 90 : 540,
      duration: grade === 'close' ? 620 : 460, ease: 'Quad.easeIn', onComplete: () => { this.falling.delete(target); target.destroy(); },
    });
    const multiplier = this.run!.multiplier;
    if (multiplier > this.lastMultiplier) this.popUp('mascot-cheer');
    this.lastMultiplier = multiplier;
  }

  protected hurt(kind: Kind, note: number) {
    this.lastMultiplier = 1;
    this.targets.get(note)?.setAlpha(0.45);
    this.popUp('mascot-laugh');
    if (calm) return;
    if (kind === 'sun') this.tweens.add({ targets: this.flash, alpha: { from: 0.75, to: 0 }, duration: 450 });
    else this.cameras.main.shake(kind === 'storm' ? 260 : 120, kind === 'storm' ? 0.02 : 0.01);
  }

  private burst(x: number, y: number, pieces: number) {
    for (let i = 0; i < pieces; i++) {
      const angle = (i / pieces) * Math.PI * 2;
      const puff = this.add.image(x, y, 'puff').setScale(0.7).setDepth(DEPTH.falling);
      this.falling.add(puff);
      this.tweens.add({
        targets: puff, x: x + Math.cos(angle) * 38, y: y + Math.sin(angle) * 38, scale: 0.2, duration: 260,
        onComplete: () => { this.falling.delete(puff); puff.destroy(); },
      });
    }
  }

  private popUp(texture: string) {
    this.tweens.killTweensOf(this.mascot);
    this.mascot.setTexture(texture).setY(this.groundY + 60);
    this.tweens.add({ targets: this.mascot, y: this.groundY - 26, duration: calm ? 0 : 140, hold: 750, yoyo: true });
  }
}
