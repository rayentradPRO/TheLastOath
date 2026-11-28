import Phaser from 'phaser';
import { CHRONICLE_THEME } from '../../ui/theme';

type TransitionData = {
  chapter?: number;
  title?: string;
  location?: string;
  targetScene?: string;
  sceneData?: Record<string, unknown>;
};

export class ChapterTransitionScene extends Phaser.Scene {
  private transitionData: TransitionData = {};

  constructor() {
    super('ChapterTransition');
  }

  init(data: TransitionData): void {
    this.transitionData = data ?? {};
  }

  create(): void {
    const { chapter = 1, title = 'The Queen Without a Kingdom', location = 'The Abandoned Keep' } =
      this.transitionData;
    const width = this.scale.width;
    const height = this.scale.height;
    this.cameras.main.setBackgroundColor('#09090d');
    this.add.graphics()
      .fillStyle(0x391b25, 0.28)
      .fillRect(0, height * 0.23, width, height * 0.54);
    this.add.text(width / 2, height * 0.38, `CHAPTER ${chapter}`, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '12px',
      color: '#b88f4a',
      letterSpacing: 3,
    }).setOrigin(0.5);
    this.add.text(width / 2, height * 0.46, title, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 500 ? '24px' : '34px',
      color: '#eee3cc',
      align: 'center',
      wordWrap: { width: width - 48 },
    }).setOrigin(0.5);
    this.add.text(width / 2, height * 0.55, location, {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '13px',
      color: '#c4aa70',
    }).setOrigin(0.5);

    this.time.delayedCall(2200, () => {
      this.scene.start(
        this.transitionData.targetScene ?? 'Castle',
        this.transitionData.sceneData,
      );
    });
  }
}
