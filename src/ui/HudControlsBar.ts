import Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';
import { CHRONICLE_THEME, drawChronicleFrame } from './theme';

type HudControlsCallbacks = {
  onJournal: () => void;
  onPause: () => void;
};

export class HudControlsBar {
  private readonly root: Phaser.GameObjects.Container;
  private readonly journalPill: Phaser.GameObjects.Container;
  private readonly pausePill: Phaser.GameObjects.Container;
  private readonly moveHintBg: Phaser.GameObjects.Graphics;
  private readonly moveHintText: Phaser.GameObjects.Text;
  private readonly moveHintGroup: Phaser.GameObjects.Container;
  private hintFadeTimer?: Phaser.Time.TimerEvent;
  private hintDismissed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly callbacks: HudControlsCallbacks,
  ) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.hud);

    this.journalPill = this.makePill('CHRONICLE · J', () => this.callbacks.onJournal());
    this.pausePill = this.makePill('PAUSE · P', () => this.callbacks.onPause());

    this.moveHintBg = scene.add.graphics();
    this.moveHintText = scene.add.text(
      0,
      0,
      'WASD / ARROWS  ·  MOVE       E  ·  INTERACT       J  ·  CHRONICLE',
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '10px',
        color: '#dfd3ba',
        letterSpacing: 0.7,
      },
    ).setOrigin(0.5);
    this.moveHintGroup = scene.add.container(0, 0, [this.moveHintBg, this.moveHintText]);

    this.root.add([this.journalPill, this.pausePill, this.moveHintGroup]);
    this.layout();

    this.hintFadeTimer = scene.time.delayedCall(6500, () => this.dismissHint());
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hintFadeTimer?.remove();
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
  }

  notifyPlayerMoved(): void {
    if (this.hintDismissed) return;
    this.hintFadeTimer?.remove();
    this.hintFadeTimer = this.scene.time.delayedCall(1800, () => this.dismissHint());
    this.hintDismissed = true;
  }

  private dismissHint(): void {
    this.hintDismissed = true;
    if (!this.moveHintGroup.visible) return;
    this.scene.tweens.add({
      targets: this.moveHintGroup,
      alpha: 0,
      duration: 450,
      ease: 'Sine.In',
      onComplete: () => this.moveHintGroup.setVisible(false),
    });
  }

  private makePill(label: string, onClick: () => void): Phaser.GameObjects.Container {
    const container = this.scene.add.container(0, 0);
    const bg = this.scene.add.graphics();
    const text = this.scene.add.text(0, 0, label, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '10px',
      color: '#dfd3ba',
      letterSpacing: 1,
    }).setOrigin(0.5);

    const w = text.width + 20;
    const h = 24;
    const draw = (hover: boolean): void => {
      bg.clear();
      drawChronicleFrame(
        bg,
        -w / 2,
        -h / 2,
        w,
        h,
        hover ? CHRONICLE_THEME.colors.deepBurgundy : CHRONICLE_THEME.colors.charcoal,
        0.9,
      );
    };
    draw(false);

    container.add([bg, text]);
    container.setSize(w, h);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerover', () => {
      draw(true);
      text.setColor('#f0d28c');
    });
    container.on('pointerout', () => {
      draw(false);
      text.setColor('#dfd3ba');
    });
    container.on('pointerdown', () => {
      AudioManager.forGame(this.scene.game).playSfx(this.scene, 'ui');
      onClick();
    });

    return container;
  }

  private layout(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const compact = width < 700 || this.scene.sys.game.device.input.touch;

    if (compact) {
      // Place unobtrusive pills at top-center/left below ChapterHeader on narrow/touch screens.
      this.journalPill.setPosition(70, 74);
      this.pausePill.setPosition(174, 74);
      this.moveHintGroup.setVisible(false);
      return;
    }

    const journalW = this.journalPill.width;
    const pauseW = this.pausePill.width;
    this.journalPill.setPosition(16 + journalW / 2, height - 24);
    this.pausePill.setPosition(16 + journalW + 10 + pauseW / 2, height - 24);

    if (!this.hintDismissed) {
      const hintW = Math.min(width - 40, this.moveHintText.width + 28);
      this.moveHintBg.clear();
      drawChronicleFrame(
        this.moveHintBg,
        -hintW / 2,
        -13,
        hintW,
        26,
        CHRONICLE_THEME.colors.charcoal,
        0.86,
      );
      this.moveHintGroup.setPosition(width / 2, height - 24);
    }
  }
}
