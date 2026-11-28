import Phaser from 'phaser';
import { AudioManager } from '../../systems/AudioManager';
import {
  CHRONICLE_THEME,
  createChronicleButton,
  drawRoyalCrest,
} from '../../ui/theme';

export class EndingScene extends Phaser.Scene {
  private embers: Phaser.GameObjects.Arc[] = [];
  private root?: Phaser.GameObjects.Container;

  constructor() {
    super('Ending');
  }

  create(): void {
    AudioManager.forGame(this.game).playMusic(this, 'ending');
    this.cameras.main.setBackgroundColor('#09090d');
    this.cameras.main.fadeIn(500, 9, 9, 13);

    this.root = this.add.container(0, 0);
    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = this.scale.width;
    const height = this.scale.height;

    for (let i = 0; i < this.embers.length; i += 1) {
      const mote = this.embers[i];
      mote.y -= (8 + (i % 4) * 3) * dt;
      mote.x += Math.sin(mote.y * 0.025 + i) * 6 * dt;
      if (mote.y < 16) {
        mote.y = height - 18;
        mote.x = Phaser.Math.Between(24, Math.max(48, width - 24));
      }
    }
  }

  private layout(): void {
    if (!this.root) return;
    this.root.removeAll(true);
    this.embers = [];

    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width / 2;

    const art = this.add.graphics();
    art.fillGradientStyle(0x0b0b12, 0x0b0b12, 0x24121b, 0x09090d, 1);
    art.fillRect(0, 0, width, height);
    art.fillStyle(0x391b25, 0.32).fillRect(0, height * 0.2, width, height * 0.6);
    art.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.4);
    art.lineBetween(width * 0.16, height * 0.2, width * 0.84, height * 0.2);
    art.lineBetween(width * 0.16, height * 0.8, width * 0.84, height * 0.8);
    this.root.add(art);

    for (let i = 0; i < 20; i += 1) {
      const mote = this.add.circle(
        Phaser.Math.Between(24, Math.max(48, width - 24)),
        Phaser.Math.Between(24, Math.max(48, height - 24)),
        Phaser.Math.Between(1, 2),
        i % 3 === 0 ? 0xe8c074 : 0x9e3b4e,
        Phaser.Math.FloatBetween(0.14, 0.38),
      );
      this.embers.push(mote);
      this.root.add(mote);
    }

    drawRoyalCrest(art, centerX - 24, height * 0.24, 48, 54);

    const title = this.add.text(centerX, height * 0.4, 'THE LAST OATH', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 500 ? '30px' : '44px',
      color: '#f3e7ce',
      fontStyle: 'bold',
      letterSpacing: 3,
    }).setOrigin(0.5);

    const body = this.add.text(centerX, height * 0.52, 'A crown was reclaimed.\nAn oath endured.', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: width < 500 ? '16px' : '20px',
      color: '#d2c7b1',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5);

    const menuBtn = createChronicleButton(this, {
      x: centerX,
      y: height * 0.7,
      width: Math.min(270, width - 48),
      height: 40,
      label: 'RETURN TO MAIN MENU',
      fontSize: '13px',
      onClick: () => this.scene.start('MainMenu'),
    });

    this.root.add([title, body, menuBtn.container]);
  }
}
