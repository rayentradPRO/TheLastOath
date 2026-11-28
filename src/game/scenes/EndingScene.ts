import Phaser from 'phaser';
import { CHRONICLE_THEME } from '../../ui/theme';
import { AudioManager } from '../../systems/AudioManager';

export class EndingScene extends Phaser.Scene {
  constructor() {
    super('Ending');
  }

  create(): void {
    AudioManager.forGame(this.game).playMusic(this, 'ending');
    const width = this.scale.width;
    const height = this.scale.height;
    this.cameras.main.setBackgroundColor('#09090d');
    this.add.graphics()
      .fillStyle(0x391b25, 0.38)
      .fillRect(0, height * 0.22, width, height * 0.56);
    this.add.text(width / 2, height * 0.36, 'THE LAST OATH', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 500 ? '30px' : '46px',
      color: '#eee3cc',
      letterSpacing: 3,
    }).setOrigin(0.5);
    this.add.text(width / 2, height * 0.48, 'A crown was reclaimed.\nAn oath endured.', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: width < 500 ? '16px' : '20px',
      color: '#d2c7b1',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5);
    const menu = this.add.text(width / 2, height * 0.68, 'RETURN TO THE MAIN MENU', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '15px',
      color: '#e8dfce',
      backgroundColor: '#15141d',
      padding: { x: 18, y: 9 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    menu.on('pointerover', () => menu.setColor('#e5cc91'));
    menu.on('pointerout', () => menu.setColor('#e8dfce'));
    menu.on('pointerdown', () => {
      AudioManager.forGame(this.game).playSfx(this, 'ui');
      this.scene.start('MainMenu');
    });
  }
}
