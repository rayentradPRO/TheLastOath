import Phaser from 'phaser';
import { CHRONICLE_THEME, drawRoyalCrest } from './theme';
import { getChapter } from '../content/chapters';

export class ChapterHeader {
  private readonly root: Phaser.GameObjects.Container;
  private readonly crest: Phaser.GameObjects.Graphics;
  private readonly lettering: Phaser.GameObjects.Graphics;
  private readonly chapter: Phaser.GameObjects.Text;
  private readonly location: Phaser.GameObjects.Text;
  private readonly separator: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene, private readonly chapterId = 1) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.hud);
    this.crest = scene.add.graphics();
    this.lettering = scene.add.graphics();
    this.chapter = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '10px',
      color: '#c4aa70',
      letterSpacing: 1.4,
      fontStyle: 'bold',
    });
    this.location = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '17px',
      color: '#eee3cc',
    });
    this.separator = scene.add.graphics();
    this.root.add([this.crest, this.lettering, this.chapter, this.location, this.separator]);

    this.render();
    this.root.setAlpha(0);
    scene.tweens.add({
      targets: this.root,
      alpha: 1,
      duration: 280,
      ease: 'Sine.Out',
    });

    scene.scale.on(Phaser.Scale.Events.RESIZE, this.render, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.render, this);
    });
  }

  private render(): void {
    const chapter = getChapter(this.chapterId);
    const compact = this.scene.scale.width < 480;
    const crestWidth = compact ? 30 : 36;
    const crestHeight = compact ? 36 : 42;
    const x = 16;
    const y = 14;

    this.chapter.setPosition(x + crestWidth + 12, y + 4)
      .setFontSize(compact ? '9px' : '10px')
      .setText(`CHAPTER ${chapter.roman}`);
    this.location.setPosition(x + crestWidth + 12, y + 17)
      .setFontSize(compact ? '14px' : '17px')
      .setText(chapter.location);

    const textWidth = Math.max(this.chapter.width, this.location.width);
    const boxWidth = Math.max(compact ? 186 : 222, crestWidth + 30 + textWidth);

    this.crest.clear();
    this.lettering.clear();
    this.lettering.fillStyle(0x15141d, 0.84)
      .fillRect(x - 7, y - 5, boxWidth, crestHeight + 12);
    this.lettering.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.36)
      .strokeRect(x - 7, y - 5, boxWidth, crestHeight + 12);

    drawRoyalCrest(this.crest, x, y, crestWidth, crestHeight);

    const center = x + crestWidth / 2;
    this.lettering.fillStyle(CHRONICLE_THEME.colors.paleGold);
    this.lettering.fillRect(center - 6, y + (compact ? 21 : 24), 12, 2);
    this.lettering.fillRect(center - 1, y + (compact ? 25 : 28), 2, 4);

    this.separator.clear();
    const lineEnd = x + boxWidth - 16;
    this.separator.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.7);
    this.separator.lineBetween(x + crestWidth + 12, y + crestHeight + 4, lineEnd, y + crestHeight + 4);
    this.separator.fillStyle(CHRONICLE_THEME.colors.paleGold);
    this.separator.fillRect(lineEnd - 1, y + crestHeight + 2, 3, 3);
  }
}
