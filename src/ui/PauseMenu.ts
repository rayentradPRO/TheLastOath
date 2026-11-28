import Phaser from 'phaser';
import { CHRONICLE_THEME, drawChronicleFrame } from './theme';

export class PauseMenu {
  private readonly root: Phaser.GameObjects.Container;
  private readonly veil: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly resumeButton: Phaser.GameObjects.Text;
  private readonly menuButton: Phaser.GameObjects.Text;
  private open = false;

  constructor(
    private readonly scene: Phaser.Scene,
  ) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.journal)
      .setVisible(false);
    this.veil = scene.add.graphics();
    this.panel = scene.add.graphics();
    this.title = scene.add.text(0, 0, 'PAUSED', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '24px',
      color: '#e5cc91',
      fontStyle: 'bold',
      letterSpacing: 2,
    }).setOrigin(0.5);
    this.resumeButton = this.makeButton('Resume');
    this.menuButton = this.makeButton('Main Menu');
    this.hint = scene.add.text(0, 0, 'P / ESC  ·  RESUME', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '10px',
      color: '#c4aa70',
    }).setOrigin(0.5);
    this.root.add([this.veil, this.panel, this.title, this.resumeButton, this.menuButton, this.hint]);

    this.resumeButton.on('pointerdown', () => this.toggle(false));
    this.menuButton.on('pointerdown', () => {
      this.open = false;
      this.root.setVisible(false);
      this.scene.scene.stop(this.scene.scene.key);
      this.scene.scene.start('MainMenu');
    });
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  toggle(force?: boolean): void {
    this.open = force ?? !this.open;
    if (this.open) {
      this.layout();
      this.root.setVisible(true).setAlpha(0).setScale(0.985);
      this.scene.tweens.add({
        targets: this.root,
        alpha: 1,
        scaleX: 1,
        scaleY: 1,
        duration: 150,
        ease: 'Sine.Out',
      });
    } else {
      this.scene.tweens.killTweensOf(this.root);
      this.scene.tweens.add({
        targets: this.root,
        alpha: 0,
        duration: 100,
        onComplete: () => this.root.setVisible(false),
      });
    }
  }

  private makeButton(label: string): Phaser.GameObjects.Text {
    const button = this.scene.add.text(0, 0, label, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '16px',
      color: '#e8dfce',
      backgroundColor: '#15141d',
      padding: { x: 16, y: 9 },
      align: 'center',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setColor('#e5cc91'));
    button.on('pointerout', () => button.setColor('#e8dfce'));
    return button;
  }

  private layout(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const panelWidth = Math.min(320, width - 32);
    const panelHeight = 260;
    const x = (width - panelWidth) / 2;
    const y = (height - panelHeight) / 2;
    this.veil.clear().fillStyle(0x09090c, 0.72).fillRect(0, 0, width, height);
    drawChronicleFrame(this.panel, x, y, panelWidth, panelHeight, 0x15141d, 0.98);
    this.title.setPosition(width / 2, y + 44);
    this.resumeButton.setPosition(width / 2, y + 108);
    this.menuButton.setPosition(width / 2, y + 166);
    this.hint.setPosition(width / 2, y + 220);
  }
}
