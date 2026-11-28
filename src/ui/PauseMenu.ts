import Phaser from 'phaser';
import {
  CHRONICLE_THEME,
  createChronicleButton,
  drawChronicleFrame,
  type ChronicleButton,
} from './theme';
import { SettingsModal } from './SettingsModal';

export class PauseMenu {
  private readonly root: Phaser.GameObjects.Container;
  private readonly veil: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Rectangle;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly buttons: ChronicleButton[] = [];
  private settingsModal?: SettingsModal;
  private open = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.journal)
      .setVisible(false);

    this.veil = scene.add.graphics();
    this.blocker = scene.add.rectangle(0, 0, 100, 100, 0x000000, 0).setInteractive();
    this.panel = scene.add.graphics();
    this.title = scene.add.text(0, 0, 'PAUSED', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '23px',
      color: '#e5cc91',
      fontStyle: 'bold',
      letterSpacing: 3,
    }).setOrigin(0.5);

    this.hint = scene.add.text(0, 0, 'P / ESC  ·  RESUME', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '10px',
      color: '#c4aa70',
      letterSpacing: 1,
    }).setOrigin(0.5);

    this.root.add([this.veil, this.blocker, this.panel, this.title, this.hint]);

    const actions: Array<{ label: string; onClick: () => void }> = [
      { label: 'RESUME', onClick: () => this.toggle(false) },
      { label: 'RESTART CHAPTER', onClick: () => this.restartChapter() },
      { label: 'SETTINGS', onClick: () => this.openSettings() },
      { label: 'MAIN MENU', onClick: () => this.returnToMenu() },
    ];

    for (const action of actions) {
      const btn = createChronicleButton(scene, {
        x: 0,
        y: 0,
        width: 232,
        height: 38,
        label: action.label,
        fontSize: '13px',
        onClick: action.onClick,
      });
      this.buttons.push(btn);
      this.root.add(btn.container);
    }

    scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.settingsModal?.close();
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  get hasModalOpen(): boolean {
    return Boolean(this.settingsModal?.isOpen);
  }

  toggle(force?: boolean): void {
    if (this.settingsModal?.isOpen && force !== true) {
      this.settingsModal.close();
      this.settingsModal = undefined;
      return;
    }

    this.open = force ?? !this.open;
    if (this.open) {
      this.layout();
      this.scene.tweens.killTweensOf(this.root);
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
      this.settingsModal?.close();
      this.settingsModal = undefined;
      this.scene.tweens.killTweensOf(this.root);
      this.scene.tweens.add({
        targets: this.root,
        alpha: 0,
        duration: 100,
        onComplete: () => this.root.setVisible(false),
      });
    }
  }

  private openSettings(): void {
    if (this.settingsModal?.isOpen) return;
    this.settingsModal = new SettingsModal(
      this.scene,
      () => {
        this.settingsModal = undefined;
      },
      CHRONICLE_THEME.depth.modal,
    );
  }

  private restartChapter(): void {
    const key = this.scene.scene.key;
    this.open = false;
    this.root.setVisible(false);
    this.settingsModal?.close();
    this.settingsModal = undefined;
    if (key === 'Forest') {
      this.scene.scene.start('Forest', { chapterIntro: true });
      return;
    }
    this.scene.scene.start(key);
  }

  private returnToMenu(): void {
    this.open = false;
    this.root.setVisible(false);
    this.settingsModal?.close();
    this.settingsModal = undefined;
    this.scene.scene.stop(this.scene.scene.key);
    this.scene.scene.start('MainMenu');
  }

  private layout(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const panelWidth = Math.min(340, width - 32);
    const panelHeight = Math.min(336, Math.max(296, height - 32));
    const x = (width - panelWidth) / 2;
    const y = (height - panelHeight) / 2;

    this.veil.clear().fillStyle(0x09090c, 0.72).fillRect(0, 0, width, height);
    this.blocker.setPosition(width / 2, height / 2).setSize(width, height);
    drawChronicleFrame(this.panel, x, y, panelWidth, panelHeight, 0x15141d, 0.98);

    this.title.setPosition(width / 2, y + 40);

    const firstBtnY = y + 96;
    const stepY = 48;
    this.buttons.forEach((btn, index) => {
      btn.setPosition(width / 2, firstBtnY + index * stepY);
    });

    this.hint.setPosition(width / 2, y + panelHeight - 24);
  }
}
