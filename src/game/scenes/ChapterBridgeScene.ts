/**
 * ChapterBridgeScene
 *
 * A cinematic dialogue cutscene that plays between Chapter 1 (Castle) and
 * Chapter 2 (Forest). It narrates the ambush at the keep gates — the moment
 * the Ashen Order attacks, separates Rayen and Aicha, and imprisons Aicha
 * inside the cursed Sunken Chapel ward in the forest.
 *
 * Flow:
 *   Castle -> ChapterBridge -> ChapterTransition(ch2) -> Forest
 */

import Phaser from 'phaser';
import { CHRONICLE_THEME } from '../../ui/theme';
import { AudioManager } from '../../systems/AudioManager';
import { type GameSave } from '../../systems/SaveManager';

type BridgeData = {
  continueSave?: GameSave;
};

interface BridgeLine {
  speaker: string;
  portrait: 'queen' | 'knight' | 'commander' | 'none';
  text: string;
  textColor?: string;
}

/** The full story bridge — 9 beats covering the ambush and capture */
const BRIDGE_LINES: BridgeLine[] = [
  {
    speaker: 'Knight Rayen',
    portrait: 'knight',
    text: 'Aicha — the gates are sealed, but I know a way through the eastern passage. Stay close.',
  },
  {
    speaker: 'Queen Aicha',
    portrait: 'queen',
    text: 'Rayen... do you hear that? Horses. War drums. They are already outside the walls.',
  },
  {
    speaker: 'Knight Rayen',
    portrait: 'knight',
    text: 'The Ashen Order. They followed us here. Run — NOW!',
  },
  {
    speaker: 'The Ambush',
    portrait: 'none',
    text: 'The keep gates shatter as soldiers of the Ashen Order flood the courtyard. Rayen cuts down two guards and turns — but Aicha is gone. A dark ward flares where she stood.',
    textColor: '#d4a66a',
  },
  {
    speaker: 'The Traitorous Commander',
    portrait: 'commander',
    text: 'The queen belongs to the Order now, knight. The Sunken Chapel in the enchanted forest will hold her until Aurelion yields.',
  },
  {
    speaker: 'Knight Rayen',
    portrait: 'knight',
    text: 'If you have harmed her—',
  },
  {
    speaker: 'The Traitorous Commander',
    portrait: 'commander',
    text: 'She lives. For now. The ward in the chapel is ancient — only the forest symbols can break it. By the time you find the path, her resolve will be broken.',
  },
  {
    speaker: 'The Aftermath',
    portrait: 'none',
    text: "Rayen is thrown back by the ward's shockwave. When he rises, the soldiers are gone. He looks toward the dark treeline of the enchanted forest — somewhere inside, Aicha is waiting.",
    textColor: '#d4a66a',
  },
  {
    speaker: 'Knight Rayen',
    portrait: 'knight',
    text: 'I swore to protect her. I am not done yet.',
  },
];

export class ChapterBridgeScene extends Phaser.Scene {
  private bridgeData: BridgeData = {};
  private currentLine = 0;
  private root?: Phaser.GameObjects.Container;
  private dialogueBox?: Phaser.GameObjects.Container;
  private speakerText?: Phaser.GameObjects.Text;
  private bodyText?: Phaser.GameObjects.Text;
  private continueHint?: Phaser.GameObjects.Text;
  private controlsHint?: Phaser.GameObjects.Text;
  private backBtn?: Phaser.GameObjects.Text;
  private skipBtn?: Phaser.GameObjects.Text;
  private portraitBg?: Phaser.GameObjects.Rectangle;
  private portraitImg?: Phaser.GameObjects.Image;
  private portraitBoxSize = 140;
  private isAnimating = false;
  private caretTween?: Phaser.Tweens.Tween;
  private revealEvent?: Phaser.Time.TimerEvent;
  private revealIndex = 0;
  private fullText = '';
  private emberParticles: Phaser.GameObjects.Arc[] = [];

  constructor() {
    super('ChapterBridge');
  }

  init(data: BridgeData): void {
    this.bridgeData = data ?? {};
    this.currentLine = 0;
    this.isAnimating = false;
    this.emberParticles = [];
  }

  preload(): void {
    const SS = { frameWidth: 160, frameHeight: 192 };
    this.load.spritesheet('portrait-queen', 'assets/portraits/queen.png', SS);
    this.load.spritesheet('portrait-knight', 'assets/portraits/knight.png', SS);
    this.load.image('portrait-commander', 'assets/images/menu/thetraitor.jpg');
    this.load.spritesheet('portrait-object', 'assets/portraits/portrait-object.png', SS);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#07050d');
    this.cameras.main.fadeIn(500, 7, 5, 13);

    AudioManager.forGame(this.game).playMusic(this, 'castle');

    this.root = this.add.container(0, 0);
    this.buildBackground();
    this.buildDialogueUI();
    this.showLine(0);

    this.input.on('pointerdown', this.advance, this);
    this.input.keyboard?.on('keydown-SPACE', this.advance, this);
    this.input.keyboard?.on('keydown-ENTER', this.advance, this);
    this.input.keyboard?.on('keydown-BACKSPACE', this.goBack, this);
    this.input.keyboard?.on('keydown-LEFT', this.goBack, this);
    this.input.keyboard?.on('keydown-X', this.exitBridge, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.advance, this);
      this.input.keyboard?.off('keydown-SPACE', this.advance, this);
      this.input.keyboard?.off('keydown-ENTER', this.advance, this);
      this.input.keyboard?.off('keydown-BACKSPACE', this.goBack, this);
      this.input.keyboard?.off('keydown-LEFT', this.goBack, this);
      this.input.keyboard?.off('keydown-X', this.exitBridge, this);
      this.revealEvent?.remove();
      this.caretTween?.stop();
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    for (let i = 0; i < this.emberParticles.length; i++) {
      const e = this.emberParticles[i];
      e.y -= (12 + (i % 5) * 4) * dt;
      e.x += Math.sin(e.y * 0.03 + i) * 8 * dt;
      if (e.y < -20) {
        e.y = this.scale.height + 10;
        e.x = Phaser.Math.Between(0, this.scale.width);
      }
    }
  }

  private buildBackground(): void {
    const { width, height } = this.scale;
    const bg = this.add.graphics();

    bg.fillGradientStyle(0x0a0612, 0x0a0612, 0x1c0d14, 0x070510, 1);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(0x2a0808, 0.22).fillRect(0, 0, width, height);

    bg.lineStyle(1, 0x7a4a28, 0.3).lineBetween(32, height * 0.14, width - 32, height * 0.14);
    bg.lineStyle(1, 0x7a4a28, 0.3).lineBetween(32, height * 0.88, width - 32, height * 0.88);

    const badge = this.add.text(width / 2, height * 0.1, 'CHAPTER I  ·  EPILOGUE', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '11px',
      color: '#8a6a3a',
      letterSpacing: 2.5,
    }).setOrigin(0.5);

    const badgeRule = this.add.graphics();
    badgeRule.lineStyle(1, 0x6a4a28, 0.5)
      .lineBetween(width / 2 - 100, height * 0.1 + 12, width / 2 + 100, height * 0.1 + 12);

    for (let i = 0; i < 20; i++) {
      const e = this.add.circle(
        Phaser.Math.Between(0, width),
        Phaser.Math.Between(0, height),
        Phaser.Math.Between(1, 2),
        i % 2 === 0 ? 0xd04010 : 0xe08030,
        Phaser.Math.FloatBetween(0.1, 0.35),
      );
      this.emberParticles.push(e);
    }

    if (!this.root) return;
    this.root.add([bg, badge, badgeRule, ...this.emberParticles]);
  }

  private buildDialogueUI(): void {
    const { width, height } = this.scale;
    const boxH = Math.min(220, Math.max(176, height * 0.36));
    const boxW = Math.min(780, width - 36);
    const boxX = width / 2;
    const boxY = height * 0.7;

    this.dialogueBox = this.add.container(boxX, boxY);

    const shadow = this.add.rectangle(4, 4, boxW, boxH, 0x000000, 0.55);
    const panel = this.add.rectangle(0, 0, boxW, boxH, 0x0d0912, 0.96);
    panel.setStrokeStyle(1.5, 0x9a7040, 0.7);

    const inner = this.add.graphics();
    inner.lineStyle(1, 0x6a4a28, 0.4)
      .strokeRect(-boxW / 2 + 8, -boxH / 2 + 8, boxW - 16, boxH - 16);

    const portH = boxH - 28;
    const portW = Math.round(portH * (160 / 192));
    this.portraitBoxSize = portH - 8;
    const portCX = -boxW / 2 + portW / 2 + 14;
    this.portraitBg = this.add.rectangle(portCX, 0, portW, portH, 0x140e1a, 1);
    this.portraitBg.setStrokeStyle(1.5, 0x9a7040, 0.85);

    this.portraitImg = this.add.image(portCX, 0, 'portrait-knight', 2).setOrigin(0.5);
    this.fitPortraitScale();

    const textStartX = -boxW / 2 + portW + 28;
    const nameY = -boxH / 2 + 20;

    this.speakerText = this.add.text(textStartX, nameY, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: width < 500 ? '13px' : '15px',
      color: '#e8c97a',
      fontStyle: 'bold',
      letterSpacing: 1,
    });

    const nameLine = this.add.graphics();
    nameLine.lineStyle(1, 0x7a5030, 0.6);
    nameLine.lineBetween(textStartX, nameY + 21, boxW / 2 - 20, nameY + 21);

    const bodyW = boxW / 2 - textStartX - 20;
    this.bodyText = this.add.text(textStartX, nameY + 30, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: width < 500 ? '13px' : '15px',
      color: '#e8dfc8',
      wordWrap: { width: Math.max(160, bodyW) },
      lineSpacing: 5,
    });

    this.controlsHint = this.add.text(
      textStartX,
      boxH / 2 - 22,
      'SPACE / CLICK  ·  CONTINUE',
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '10px',
        color: '#8a744e',
        letterSpacing: 1,
      },
    );

    this.continueHint = this.add.text(
      boxW / 2 - 22,
      boxH / 2 - 18,
      '◆',
      {
        fontFamily: 'serif',
        fontSize: '12px',
        color: '#c9a05a',
      },
    ).setOrigin(0.5).setAlpha(0);

    const makeNavPill = (label: string, onClick: () => void): Phaser.GameObjects.Text => {
      const btn = this.add.text(0, 0, label, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '10px',
        color: '#e5cc91',
        backgroundColor: '#251a20',
        padding: { x: 8, y: 4 },
        letterSpacing: 0.8,
      })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        onClick();
      });
      return btn;
    };

    this.skipBtn = makeNavPill('SKIP ▸▸', () => this.exitBridge())
      .setPosition(boxW / 2 - 16, -boxH / 2 + 14);
    this.backBtn = makeNavPill('◂ BACK', () => this.goBack())
      .setPosition(this.skipBtn.x - this.skipBtn.width - 8, -boxH / 2 + 14);

    this.dialogueBox.add([
      shadow,
      panel,
      inner,
      this.portraitBg,
      this.portraitImg,
      this.speakerText,
      nameLine,
      this.bodyText,
      this.controlsHint,
      this.continueHint,
      this.backBtn,
      this.skipBtn,
    ]);

    if (!this.root) return;
    this.root.add(this.dialogueBox);
  }

  private fitPortraitScale(): void {
    if (!this.portraitImg) return;
    const texW = Math.max(1, this.portraitImg.width);
    const texH = Math.max(1, this.portraitImg.height);
    const maxW = this.portraitBoxSize * (160 / 192);
    const maxH = this.portraitBoxSize;
    const scale = Math.min(maxW / texW, maxH / texH);
    this.portraitImg.setScale(scale);
  }

  private showLine(index: number): void {
    if (index >= BRIDGE_LINES.length) {
      this.exitBridge();
      return;
    }
    const line = BRIDGE_LINES[index];
    this.isAnimating = true;
    this.continueHint?.setAlpha(0);
    this.caretTween?.stop();

    this.updatePortrait(line.portrait);
    this.speakerText?.setText(line.speaker);
    this.speakerText?.setColor(this.speakerColor(line.portrait));
    this.backBtn?.setAlpha(index > 0 ? 1 : 0.35);

    this.revealText(line.text, line.textColor ?? '#e8dfc8');
  }

  private goBack(): void {
    if (this.currentLine <= 0) return;
    this.currentLine -= 1;
    this.showLine(this.currentLine);
  }

  private speakerColor(portrait: BridgeLine['portrait']): string {
    switch (portrait) {
      case 'queen':     return '#d4a0b8';
      case 'knight':    return '#a0b8d4';
      case 'commander': return '#c46040';
      default:          return '#c9a05a';
    }
  }

  private updatePortrait(portrait: BridgeLine['portrait']): void {
    if (!this.portraitBg || !this.portraitImg) return;
    type PortraitConfig = { bg: number; tex: string; frame?: number };
    const configs: Record<BridgeLine['portrait'], PortraitConfig> = {
      queen:     { bg: 0x1a0d18, tex: 'portrait-queen',     frame: 2 },
      knight:    { bg: 0x0d141e, tex: 'portrait-knight',    frame: 2 },
      commander: { bg: 0x1e0806, tex: 'portrait-commander' },
      none:      { bg: 0x0d0912, tex: 'portrait-object',    frame: 0 },
    };
    const cfg = configs[portrait];
    this.portraitBg.setFillStyle(cfg.bg);
    if (this.textures.exists(cfg.tex)) {
      if (cfg.frame === undefined) {
        this.portraitImg.setTexture(cfg.tex).setVisible(true);
      } else {
        this.portraitImg.setTexture(cfg.tex, cfg.frame).setVisible(true);
      }
      this.fitPortraitScale();
      this.tweens.killTweensOf(this.portraitImg);
      this.tweens.add({
        targets: this.portraitImg,
        alpha: { from: 0, to: 1 },
        duration: 180,
        ease: 'Sine.Out',
      });
    } else {
      this.portraitImg.setVisible(false);
    }
  }

  private revealText(text: string, color: string): void {
    this.revealEvent?.remove();
    this.bodyText?.setText('').setColor(color);
    this.fullText = text;
    this.revealIndex = 0;

    const msPerChar = 22;
    this.revealEvent = this.time.addEvent({
      delay: msPerChar,
      repeat: text.length - 1,
      callback: () => {
        this.revealIndex++;
        this.bodyText?.setText(text.substring(0, this.revealIndex));
        if (this.revealIndex >= text.length) {
          this.onRevealComplete();
        }
      },
    });
  }

  private onRevealComplete(): void {
    this.isAnimating = false;
    if (!this.continueHint) return;
    this.continueHint.setAlpha(1);

    this.caretTween = this.tweens.add({
      targets: this.continueHint,
      alpha: 0,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private advance(): void {
    if (this.isAnimating) {
      this.revealEvent?.remove();
      this.bodyText?.setText(this.fullText);
      this.onRevealComplete();
      return;
    }
    this.currentLine++;
    this.showLine(this.currentLine);
  }

  private exitBridge(): void {
    this.cameras.main.fadeOut(600, 7, 5, 13);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('ChapterTransition', {
        chapter: 2,
        title: 'The Forest of Forgotten Promises',
        location: 'The Enchanted Forest',
        targetScene: 'Forest',
        sceneData: { continueSave: this.bridgeData.continueSave, chapterIntro: true },
      });
    });
  }
}
