import Phaser from 'phaser';
import { getChapter } from '../../content/chapters';
import { CHRONICLE_THEME, drawRoyalCrest } from '../../ui/theme';

type TransitionData = {
  chapter?: number;
  title?: string;
  location?: string;
  targetScene?: string;
  sceneData?: Record<string, unknown>;
};

export class ChapterTransitionScene extends Phaser.Scene {
  private transitionData: TransitionData = {};
  private root?: Phaser.GameObjects.Container;

  constructor() {
    super('ChapterTransition');
  }

  init(data: TransitionData): void {
    this.transitionData = data ?? {};
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#09090d');
    this.cameras.main.fadeIn(420, 9, 9, 13);

    this.root = this.add.container(0, 0);
    this.layout();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    this.time.delayedCall(2100, () => {
      this.cameras.main.fadeOut(420, 9, 9, 13);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start(
          this.transitionData.targetScene ?? 'Castle',
          this.transitionData.sceneData,
        );
      });
    });
  }

  private layout(): void {
    if (!this.root) return;
    this.root.removeAll(true);

    const chapterId = this.transitionData.chapter ?? 1;
    const def = getChapter(chapterId);
    const title = this.transitionData.title ?? def.title;
    const location = this.transitionData.location ?? def.location;
    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width / 2;

    const backdrop = this.add.graphics();
    backdrop.fillGradientStyle(0x0b0b12, 0x0b0b12, 0x1e111a, 0x09090d, 1);
    backdrop.fillRect(0, 0, width, height);
    backdrop.fillStyle(0x391b25, 0.28).fillRect(0, height * 0.22, width, height * 0.56);
    backdrop.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.35);
    backdrop.lineBetween(width * 0.18, height * 0.22, width * 0.82, height * 0.22);
    backdrop.lineBetween(width * 0.18, height * 0.78, width * 0.82, height * 0.78);

    const crestW = 42;
    const crestH = 48;
    drawRoyalCrest(backdrop, centerX - crestW / 2, height * 0.27, crestW, crestH);

    const chapterLabel = this.add.text(centerX, height * 0.4, `CHAPTER ${def.roman}`, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '12px',
      color: '#c4aa70',
      letterSpacing: 3.5,
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const titleText = this.add.text(centerX, height * 0.48, title, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 500 ? '24px' : '34px',
      color: '#f3e7ce',
      align: 'center',
      wordWrap: { width: width - 48 },
    }).setOrigin(0.5);

    const locationText = this.add.text(centerX, height * 0.58, location, {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '14px',
      color: '#c9a15a',
    }).setOrigin(0.5);

    const heroNote = this.add.text(
      centerX,
      height * 0.65,
      `Following ${def.playableCharacter}`,
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '11px',
        color: '#9d875c',
        letterSpacing: 1.2,
      },
    ).setOrigin(0.5);

    this.root.add([backdrop, chapterLabel, titleText, locationText, heroNote]);
  }
}
