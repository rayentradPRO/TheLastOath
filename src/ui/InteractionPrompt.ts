import Phaser from 'phaser';
import { CHRONICLE_THEME, drawChronicleFrame } from './theme';

export class InteractionPrompt {
  private readonly root: Phaser.GameObjects.Container;
  private readonly bobContainer: Phaser.GameObjects.Container;
  private readonly label: Phaser.GameObjects.Text;
  private readonly background: Phaser.GameObjects.Graphics;
  private bobTween?: Phaser.Tweens.Tween;
  private currentText = '';
  private hiding = false;

  constructor(scene: Phaser.Scene) {
    this.background = scene.add.graphics();
    this.label = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '12px',
      color: '#e8dfce',
      letterSpacing: 0.3,
    }).setOrigin(0.5);
    this.bobContainer = scene.add.container(0, 0, [this.background, this.label]);
    this.root = scene.add.container(0, 0, [this.bobContainer])
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.prompt)
      .setVisible(false);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.bobTween?.stop();
    });
  }

  show(x: number, y: number, action: string): void {
    const touchMode =
      this.root.scene.sys.game.device.input.touch &&
      this.root.scene.scale.width < 700;
    const prefix = touchMode ? 'TAP' : 'E';
    const text = `${prefix}  —  ${action}`;
    if (text !== this.currentText) {
      this.currentText = text;
      this.label.setText(text);
      const width = this.label.width + 26;
      drawChronicleFrame(
        this.background,
        -width / 2,
        -15,
        width,
        30,
        CHRONICLE_THEME.colors.charcoal,
        0.96,
      );
    }

    const camera = this.root.scene.cameras.main;
    const viewportX = Phaser.Math.Clamp(x - camera.scrollX, 76, camera.width - 76);
    const viewportY = Phaser.Math.Clamp(y - camera.scrollY - 48, 52, camera.height - 52);
    this.root.setPosition(viewportX, viewportY);

    if (this.root.visible) {
      if (this.hiding) {
        this.root.scene.tweens.killTweensOf(this.root);
        this.hiding = false;
        this.root.setAlpha(1).setScale(1);
        this.startBob();
      }
      return;
    }

    this.root.scene.tweens.killTweensOf(this.root);
    this.bobContainer.setY(0);
    this.root.setVisible(true).setAlpha(0).setScale(0.94);
    this.root.scene.tweens.add({
      targets: this.root,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 130,
      ease: 'Sine.Out',
      onComplete: () => this.startBob(),
    });
  }

  private startBob(): void {
    if (!this.root.visible || this.bobTween?.isPlaying()) return;
    this.bobContainer.setY(0);
    this.bobTween = this.root.scene.tweens.add({
      targets: this.bobContainer,
      y: -3,
      duration: 750,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
  }

  hide(): void {
    if (!this.root.visible || this.hiding) return;
    this.root.scene.tweens.killTweensOf(this.root);
    this.bobTween?.stop();
    this.bobTween = undefined;
    this.bobContainer.setY(0);
    this.hiding = true;
    this.root.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      duration: 100,
      ease: 'Sine.In',
      onComplete: () => {
        this.hiding = false;
        this.root.setVisible(false);
      },
    });
  }
}
