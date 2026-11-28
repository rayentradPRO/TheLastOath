import Phaser from 'phaser';
import { CHRONICLE_THEME } from '../../ui/theme';
import { AudioManager } from '../../systems/AudioManager';

interface StorySlide {
  badge: string;
  title: string;
  whatHappened: string;
  dangerNote: string;
  imageKey?: string;
  portraitKey?: 'portrait-queen' | 'portrait-knight';
  portraitFrame?: number;
  visualMode: 'ash-order' | 'queen' | 'knight' | 'traitor';
}

export class OpeningCinematicScene extends Phaser.Scene {
  private page = 0;
  private lock = false;
  private embers: Phaser.GameObjects.Arc[] = [];
  private root?: Phaser.GameObjects.Container;

  private readonly slides: StorySlide[] = [
    {
      badge: 'WHAT HAPPENED · AURELION FALLS',
      title: 'The Ashen Order seized the capital.',
      whatHappened:
        'Aurelion fell overnight as banners of ash rose over the royal city and loyal houses were driven into hiding.',
      dangerNote:
        'DANGER: Ashen Order patrols and dark magic now hold the realm.',
      imageKey: 'opening-ash-order',
      visualMode: 'ash-order',
    },
    {
      badge: 'THE TRAITOR · BETRAYAL FROM WITHIN',
      title: 'A former commander turned against the crown.',
      whatHappened:
        'Led by a traitorous royal commander, the Ashen Order shattered the throne—and now hunts any who still claim Aurelion.',
      dangerNote:
        'DANGER: Enemy war plans, traps, and the traitor’s command stand between you and the throne.',
      imageKey: 'opening-traitor',
      visualMode: 'traitor',
    },
    {
      badge: 'QUEEN AICHA · WAKING IN THE KEEP',
      title: 'You wake alone in the abandoned castle.',
      whatHappened:
        'As Queen Aicha, you stir inside the silent keep with only clues left behind—and your resolve to reclaim your kingdom.',
      dangerNote:
        'DANGER: Unexplored halls, locked gates, and secrets left in the ruins.',
      portraitKey: 'portrait-queen',
      portraitFrame: 2,
      visualMode: 'queen',
    },
    {
      badge: 'KNIGHT RAYEN · THE SWORN PROTECTOR',
      title: 'Your knight waits—and fights beside you.',
      whatHappened:
        'Knight Rayen kept his oath when others fell. He awaits in the courtyard to stand with you across forest, city, and mountain.',
      dangerNote:
        'YOUR MISSION: Search the keep, find the letter, and unite with Knight Rayen to save Aurelion.',
      portraitKey: 'portrait-knight',
      portraitFrame: 0,
      visualMode: 'knight',
    },
  ];

  constructor() {
    super('OpeningCinematic');
  }

  preload(): void {
    if (!this.textures.exists('opening-ash-order')) {
      this.load.image('opening-ash-order', 'assets/opening/ash-order.jpg');
    }
    if (!this.textures.exists('opening-traitor')) {
      this.load.image('opening-traitor', 'assets/opening/traitor.jpg');
    }
    if (!this.textures.exists('portrait-queen')) {
      this.load.spritesheet('portrait-queen', 'assets/portraits/queen.png', {
        frameWidth: 160,
        frameHeight: 192,
      });
    }
    if (!this.textures.exists('portrait-knight')) {
      this.load.spritesheet('portrait-knight', 'assets/portraits/knight.png', {
        frameWidth: 160,
        frameHeight: 192,
      });
    }
  }

  create(): void {
    AudioManager.forGame(this.game).playMusic(this, 'opening');
    this.page = 0;
    this.lock = false;
    this.embers = [];

    this.cameras.main.setBackgroundColor('#08080d');
    this.cameras.main.fadeIn(350, 8, 8, 12);

    this.root = this.add.container(0, 0);
    const advance = this.buildLayout();

    const handleKey = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        AudioManager.forGame(this.game).playSfx(this, 'ui');
        this.scene.start('Castle');
        return;
      }
      if (key === 'e' || event.code === 'Space' || key === 'enter') {
        advance();
      }
    };

    const handlePointer = (): void => {
      this.advanceHandler?.();
    };

    const handleResize = (): void => {
      this.advanceHandler = this.buildLayout();
    };

    this.advanceHandler = advance;
    this.input.keyboard?.on('keydown', handleKey, this);
    this.input.on('pointerdown', handlePointer, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', handleKey, this);
      this.input.off('pointerdown', handlePointer, this);
      this.scale.off(Phaser.Scale.Events.RESIZE, handleResize, this);
      this.advanceHandler = undefined;
    });
  }

  private advanceHandler?: () => void;

  private buildLayout(): () => void {
    this.root?.removeAll(true);
    this.embers = [];
    this.tweens.killAll();

    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width / 2;

    const backdrop = this.add.graphics();
    backdrop.fillGradientStyle(0x0b0b13, 0x0b0b13, 0x1c0f18, 0x08080c, 1);
    backdrop.fillRect(0, 0, width, height);
    this.root?.add(backdrop);

    for (let i = 0; i < 26; i += 1) {
      const mote = this.add.circle(
        Phaser.Math.Between(16, Math.max(32, width - 16)),
        Phaser.Math.Between(16, Math.max(32, height - 16)),
        Phaser.Math.Between(1, 2),
        i % 4 === 0 ? 0xe3b868 : 0x9e3b4e,
        Phaser.Math.FloatBetween(0.16, 0.45),
      );
      this.embers.push(mote);
      this.root?.add(mote);
    }

    const boxW = Math.min(230, Math.max(150, width * 0.28));
    const boxH = Math.min(205, Math.max(145, height * 0.32));
    const boxY = height * 0.33;

    const frameGfx = this.add.graphics();
    frameGfx.fillStyle(0x13121c, 0.94);
    frameGfx.fillRoundedRect(centerX - boxW / 2, boxY - boxH / 2, boxW, boxH, 8);
    frameGfx.lineStyle(2, 0xb88f4a, 0.85);
    frameGfx.strokeRoundedRect(centerX - boxW / 2, boxY - boxH / 2, boxW, boxH, 8);

    const artGfx = this.add.graphics();
    const portrait = this.add.sprite(centerX, boxY, 'portrait-queen', 0).setVisible(false);

    const drawSceneIllustration = (mode: StorySlide['visualMode']): void => {
      artGfx.clear();
      if (mode === 'ash-order') {
        artGfx.fillStyle(0x26141d, 0.85);
        artGfx.fillRoundedRect(centerX - boxW / 2 + 8, boxY - boxH / 2 + 8, boxW - 16, boxH - 16, 6);
        artGfx.fillStyle(0x14131c, 1);
        artGfx.fillRect(centerX - 42, boxY - 10, 18, 44);
        artGfx.fillRect(centerX + 24, boxY - 18, 18, 52);
        artGfx.fillRect(centerX - 10, boxY - 28, 20, 62);
        artGfx.fillStyle(0x7c2234, 1);
        artGfx.fillTriangle(centerX, boxY - 48, centerX - 18, boxY - 18, centerX + 18, boxY - 18);
        artGfx.lineStyle(2, 0xd4a656, 0.9);
        artGfx.strokeCircle(centerX, boxY + 6, 14);
      } else if (mode === 'traitor') {
        artGfx.fillStyle(0x241219, 0.9);
        artGfx.fillRoundedRect(centerX - boxW / 2 + 8, boxY - boxH / 2 + 8, boxW - 16, boxH - 16, 6);
        artGfx.lineStyle(3, 0xb8374b, 0.95);
        artGfx.lineBetween(centerX - 30, boxY - 26, centerX + 30, boxY + 32);
        artGfx.lineBetween(centerX + 30, boxY - 26, centerX - 30, boxY + 32);
        artGfx.fillStyle(0x8c6934, 0.9);
        artGfx.fillRect(centerX - 18, boxY - 14, 14, 12);
        artGfx.fillRect(centerX + 4, boxY - 14, 14, 12);
        artGfx.fillStyle(0xd9485b, 1);
        artGfx.fillCircle(centerX, boxY + 2, 6);
      }
    };

    const wrapWidth = Math.min(660, width - 48);

    const badgeText = this.add.text(centerX, height * 0.09, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 520 ? '12px' : '15px',
      color: '#e0bc6d',
      letterSpacing: 1.5,
    }).setOrigin(0.5);

    const titleText = this.add.text(centerX, boxY + boxH / 2 + 22, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 520 ? '17px' : '22px',
      color: '#f5e8ca',
      align: 'center',
      wordWrap: { width: wrapWidth },
    }).setOrigin(0.5);

    const storyText = this.add.text(centerX, boxY + boxH / 2 + 60, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: width < 520 ? '14px' : '16px',
      color: '#e3d7c0',
      align: 'center',
      wordWrap: { width: wrapWidth },
      lineSpacing: 5,
    }).setOrigin(0.5);

    const dangerText = this.add.text(centerX, boxY + boxH / 2 + 114, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 520 ? '12px' : '14px',
      color: '#e88b78',
      align: 'center',
      wordWrap: { width: wrapWidth },
    }).setOrigin(0.5);

    const stepText = this.add.text(20, height - 18, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '12px',
      color: '#c4aa70',
    }).setOrigin(0, 1);

    const navHint = this.add.text(width - 20, height - 18, 'E / SPACE / CLICK · NEXT     ESC · ENTER KEEP', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '11px',
      color: '#c4aa70',
    }).setOrigin(1, 1);

    this.root?.add([
      frameGfx,
      artGfx,
      portrait,
      badgeText,
      titleText,
      storyText,
      dangerText,
      stepText,
      navHint,
    ]);

    const applySlide = (index: number): void => {
      const slide = this.slides[index];
      badgeText.setText(slide.badge);
      titleText.setText(slide.title);
      storyText.setText(slide.whatHappened);
      dangerText.setText(slide.dangerNote);
      stepText.setText(`SCENE ${index + 1} OF ${this.slides.length}`);

      if (slide.imageKey && this.textures.exists(slide.imageKey)) {
        artGfx.setVisible(false);
        portrait
          .setTexture(slide.imageKey)
          .setVisible(true);
        const scale = Math.min(
          (boxW - 14) / Math.max(1, portrait.width),
          (boxH - 14) / Math.max(1, portrait.height),
        );
        portrait.setScale(scale);
      } else if (slide.portraitKey && this.textures.exists(slide.portraitKey)) {
        artGfx.setVisible(false);
        portrait
          .setTexture(slide.portraitKey, slide.portraitFrame ?? 0)
          .setVisible(true);
        const scale = Math.min(
          (boxW - 14) / Math.max(1, portrait.width),
          (boxH - 14) / Math.max(1, portrait.height),
        );
        portrait.setScale(scale);
      } else {
        portrait.setVisible(false);
        artGfx.setVisible(true);
        drawSceneIllustration(slide.visualMode);
      }
    };

    const animatedTargets = [badgeText, titleText, storyText, dangerText, portrait, artGfx];

    const advance = (): void => {
      if (this.lock) return;
      this.lock = true;
      AudioManager.forGame(this.game).playSfx(this, 'ui');

      this.tweens.add({
        targets: animatedTargets,
        alpha: 0,
        duration: 140,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.page += 1;
          if (this.page >= this.slides.length) {
            this.scene.start('Castle');
            return;
          }
          applySlide(this.page);
          this.tweens.add({
            targets: animatedTargets,
            alpha: 1,
            duration: 220,
            ease: 'Quad.easeOut',
            onComplete: () => {
              this.lock = false;
            },
          });
        },
      });
    };

    applySlide(this.page);
    return advance;
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = this.scale.width;
    const height = this.scale.height;

    for (let i = 0; i < this.embers.length; i += 1) {
      const mote = this.embers[i];
      mote.y -= (11 + (i % 4) * 4) * dt;
      mote.x += Math.cos(mote.y * 0.025 + i) * 7 * dt;
      if (mote.y < 10) {
        mote.y = height - 14;
        mote.x = Phaser.Math.Between(16, Math.max(32, width - 16));
      }
    }
  }
}
