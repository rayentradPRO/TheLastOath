import Phaser from 'phaser';
import type { DialogueChoice, DialogueLine } from '../data/dialogues';
import { CHRONICLE_THEME, drawChronicleFrame } from './theme';

const EXPRESSION_FRAMES = {
  neutral: 0,
  happy: 1,
  serious: 2,
  sad: 3,
  surprised: 4,
} as const;

type DialogueBoxHandlers = {
  onAdvance?: () => void;
  onBack?: () => void;
  onSkip?: () => void;
  onSelectChoice?: (index: number) => void;
};

export class DialogueBox {
  private readonly root: Phaser.GameObjects.Container;
  private readonly background: Phaser.GameObjects.Graphics;
  private readonly hitArea: Phaser.GameObjects.Rectangle;
  private readonly portrait: Phaser.GameObjects.Graphics;
  private readonly portraitArt: Phaser.GameObjects.Image;
  private readonly nameplate: Phaser.GameObjects.Graphics;
  private readonly choiceArt: Phaser.GameObjects.Graphics;
  private readonly speaker: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly backBtn: Phaser.GameObjects.Text;
  private readonly skipBtn: Phaser.GameObjects.Text;
  private readonly advanceCaret: Phaser.GameObjects.Text;
  private canGoBack = false;
  private readonly choices: Phaser.GameObjects.Text[] = [];
  private caretTween?: Phaser.Tweens.Tween;
  private typingEvent?: Phaser.Time.TimerEvent;
  private handlers: DialogueBoxHandlers = {};
  private choiceOptions: DialogueChoice[] = [];
  private currentLine?: DialogueLine;
  private activePortraitKey?: string;
  private activePortraitFrame?: number;
  private portraitImageBox = { width: 100, height: 120 };
  private portraitScale = 1;
  private currentText = '';
  private charIndex = 0;
  private selectedChoice = 0;
  private typing = false;
  private choosing = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.dialogue);

    this.hitArea = scene.add.rectangle(0, 0, 100, 100, 0x000000, 0)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    this.hitArea.on('pointerdown', () => {
      if (!this.choosing) {
        this.handlers.onAdvance?.();
      }
    });

    this.background = scene.add.graphics();
    this.portrait = scene.add.graphics();
    this.portraitArt = scene.add.image(0, 0, 'portrait-queen', 0).setOrigin(0.5);
    this.nameplate = scene.add.graphics();
    this.choiceArt = scene.add.graphics();

    this.speaker = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '17px',
      color: '#e5cc91',
      fontStyle: 'bold',
    });
    this.body = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '15px',
      color: '#f0e6d2',
      lineSpacing: 4,
      wordWrap: { width: 650 },
    });
    this.hint = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '10px',
      color: '#c4aa70',
      letterSpacing: 0.6,
    });
    this.advanceCaret = scene.add.text(0, 0, '◆', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '12px',
      color: '#e5cc91',
    }).setOrigin(1, 1).setVisible(false);

    const makeNavPill = (label: string, onClick: () => void): Phaser.GameObjects.Text => {
      const btn = scene.add.text(0, 0, label, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '10px',
        color: '#e5cc91',
        backgroundColor: '#251a20',
        padding: { x: 8, y: 4 },
        letterSpacing: 0.8,
      })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        onClick();
      });
      return btn;
    };

    this.backBtn = makeNavPill('◂ BACK', () => {
      if (this.canGoBack) this.handlers.onBack?.();
    });
    this.skipBtn = makeNavPill('SKIP ▸▸', () => {
      this.handlers.onSkip?.();
    });

    this.root.add([
      this.hitArea,
      this.background,
      this.portrait,
      this.portraitArt,
      this.nameplate,
      this.speaker,
      this.body,
      this.choiceArt,
      this.hint,
      this.backBtn,
      this.skipBtn,
      this.advanceCaret,
    ]);
    this.root.setVisible(false);

    scene.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.typingEvent?.remove();
      this.caretTween?.stop();
    });
  }

  get isTyping(): boolean {
    return this.typing;
  }

  setHandlers(handlers: DialogueBoxHandlers): void {
    this.handlers = handlers;
  }

  setNavigationState(canBack: boolean, canSkip: boolean): void {
    this.canGoBack = canBack;
    this.backBtn.setAlpha(canBack ? 1 : 0.35);
    this.skipBtn.setVisible(canSkip);
  }

  showLine(line: DialogueLine): void {
    this.clearChoices();
    this.choosing = false;
    this.currentLine = line;
    this.speaker.setText(line.speaker);
    this.currentText = line.text;
    this.charIndex = 0;
    this.typing = true;
    this.body.setText('');
    this.setAdvanceReady(false);
    this.layout();
    this.transitionPortrait(line);
    this.hint.setText('E / SPACE / CLICK  ·  CONTINUE          ESC  ·  CLOSE');
    this.open();
    this.typingEvent?.remove();
    this.typingEvent = this.scene.time.addEvent({
      delay: 22,
      repeat: this.currentText.length,
      callback: () => {
        this.charIndex += 1;
        this.body.setText(this.currentText.slice(0, this.charIndex));
        if (this.charIndex >= this.currentText.length) {
          this.typing = false;
          this.typingEvent?.remove();
          this.typingEvent = undefined;
          this.setAdvanceReady(true);
        }
      },
    });
  }

  finishTyping(): void {
    if (!this.typing) return;
    this.typingEvent?.remove();
    this.typingEvent = undefined;
    this.typing = false;
    this.body.setText(this.currentText);
    this.setAdvanceReady(true);
  }

  showChoices(options: DialogueChoice[], selected: number): void {
    this.typingEvent?.remove();
    this.typingEvent = undefined;
    this.typing = false;
    this.choosing = true;
    this.choiceOptions = options;
    this.selectedChoice = selected;
    this.setAdvanceReady(false);
    this.hint.setText('↑ / ↓ OR CLICK  ·  SELECT          E / CLICK  ·  CONFIRM');
    this.layout();
  }

  setSelectedChoice(selected: number): void {
    this.selectedChoice = selected;
    this.renderChoices();
  }

  hide(): void {
    this.typingEvent?.remove();
    this.typingEvent = undefined;
    this.typing = false;
    this.choosing = false;
    this.setAdvanceReady(false);
    this.clearChoices();
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      scaleX: 0.99,
      scaleY: 0.99,
      duration: 130,
      ease: 'Sine.In',
      onComplete: () => this.root.setVisible(false),
    });
  }

  private setAdvanceReady(ready: boolean): void {
    this.caretTween?.stop();
    this.caretTween = undefined;
    this.advanceCaret.setVisible(ready && !this.choosing);
    if (!ready || this.choosing) return;
    this.advanceCaret.setAlpha(0.95);
    this.caretTween = this.scene.tweens.add({
      targets: this.advanceCaret,
      alpha: 0.25,
      duration: 550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
  }

  private open(): void {
    this.scene.tweens.killTweensOf(this.root);
    this.root.setVisible(true).setAlpha(0).setScale(0.985);
    this.scene.tweens.add({
      targets: this.root,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 180,
      ease: 'Sine.Out',
    });
  }

  private getBoxMetrics(): {
    x: number;
    y: number;
    width: number;
    height: number;
    compact: boolean;
    portraitX: number;
    portraitY: number;
    portraitWidth: number;
    portraitHeight: number;
    textX: number;
    textWidth: number;
    rowHeight: number;
    columns: number;
    rows: number;
  } {
    const viewportWidth = this.scene.scale.width;
    const viewportHeight = this.scene.scale.height;
    const compact = viewportWidth < 560 || viewportHeight < 420;
    const width = Math.max(260, Math.min(920, viewportWidth - 28));
    const baseHeight = Math.min(212, Math.max(148, viewportHeight * 0.32));

    const portraitHeight = baseHeight - (compact ? 30 : 36);
    const imageHeight = portraitHeight - 14;
    const imageWidth = imageHeight * (160 / 192);
    const portraitWidth = imageWidth + 12;

    const x = (viewportWidth - width) / 2;
    const portraitX = x + 12;
    const textX = portraitX + portraitWidth + (compact ? 10 : 18);
    const textWidth = width - (textX - x) - 18;

    const rowHeight = compact ? 22 : 25;
    const columns = this.choiceOptions.length > 2 && textWidth > 420 ? 2 : 1;
    const rows = this.choosing && this.choiceOptions.length
      ? Math.ceil(this.choiceOptions.length / columns)
      : 0;

    // Reserve non-overlapping space below body text when choices are visible.
    const bodyBottomOffset = 51 + Math.max(26, this.body.height) + 12;
    const neededHeight = rows > 0
      ? Math.max(baseHeight, bodyBottomOffset + rows * rowHeight + 34)
      : baseHeight;
    const height = Math.min(viewportHeight - 28, neededHeight);
    const y = viewportHeight - height - 14;
    const portraitY = y + (height - portraitHeight) / 2;

    return {
      x,
      y,
      width,
      height,
      compact,
      portraitX,
      portraitY,
      portraitWidth,
      portraitHeight,
      textX,
      textWidth,
      rowHeight,
      columns,
      rows,
    };
  }

  private getNameplateColor(): number {
    const portrait = this.currentLine?.portrait;
    if (portrait === 'knight') return CHRONICLE_THEME.colors.knightSlate;
    if (portrait === 'commander') return 0x5a1808;        // dark ember — villain
    if (portrait === 'traveler') return 0x1e3018;         // forest green — traveler
    if (portrait === 'royal-guard') return 0x1a1430;      // deep purple — guard
    if (portrait === 'guardian') return 0x0e1e28;         // deep teal — ancient
    if (portrait === 'letter' || portrait === 'object') {
      return CHRONICLE_THEME.colors.walnut;
    }
    return CHRONICLE_THEME.colors.deepBurgundy;
  }

  private layout(): void {
    const metrics = this.getBoxMetrics();
    const {
      x,
      y,
      width,
      height,
      compact,
      portraitX,
      portraitY,
      portraitWidth,
      portraitHeight,
      textX,
      textWidth,
    } = metrics;

    this.portraitImageBox = {
      width: portraitWidth - 12,
      height: portraitHeight - 14,
    };

    this.root.setPosition(0, 0);
    this.hitArea.setPosition(x, y).setSize(width, height);

    drawChronicleFrame(
      this.background,
      x,
      y,
      width,
      height,
      CHRONICLE_THEME.colors.charcoal,
      0.98,
    );
    this.background.fillStyle(CHRONICLE_THEME.colors.deepBurgundy, 0.58)
      .fillRect(x + 7, y + height - 6, width - 14, 3);
    this.background.fillStyle(CHRONICLE_THEME.colors.gold, 0.18)
      .fillRect(x + 8, y + 8, width - 16, 1);

    drawChronicleFrame(
      this.portrait,
      portraitX,
      portraitY,
      portraitWidth,
      portraitHeight,
      CHRONICLE_THEME.colors.charcoal,
      1,
    );
    this.portraitArt.setPosition(
      portraitX + portraitWidth / 2,
      portraitY + portraitHeight / 2,
    );
    this.fitPortraitScale();

    this.nameplate.clear();
    const nameplateWidth = Math.min(300, textWidth);
    this.nameplate.fillStyle(this.getNameplateColor(), 0.98)
      .fillRect(textX - 7, y + 11, nameplateWidth, 31);
    this.nameplate.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.85)
      .strokeRect(textX - 7, y + 11, nameplateWidth, 31);

    this.speaker.setPosition(textX + 5, y + 17)
      .setFontSize(compact ? '14px' : '17px');
    this.body.setPosition(textX + 5, y + 51)
      .setFontSize(compact ? '12px' : '15px')
      .setLineSpacing(compact ? 2 : 4)
      .setWordWrapWidth(Math.max(100, textWidth - 10));
    this.hint.setPosition(textX + 5, y + height - 22)
      .setFontSize(compact ? '8px' : '10px');
    this.skipBtn.setPosition(x + width - 14, y + 13);
    this.backBtn.setPosition(this.skipBtn.x - this.skipBtn.width - 8, y + 13);
    this.advanceCaret.setPosition(x + width - 16, y + height - 11);

    this.renderChoices();
  }

  private fitPortraitScale(): void {
    const texW = Math.max(1, this.portraitArt.width);
    const texH = Math.max(1, this.portraitArt.height);
    this.portraitScale = Math.min(
      this.portraitImageBox.width / texW,
      this.portraitImageBox.height / texH,
    );
    this.portraitArt.setScale(this.portraitScale).setVisible(true);
  }

  private transitionPortrait(line: DialogueLine, animate = true): void {
    const portraitFallbacks: Record<DialogueLine['portrait'], string> = {
      queen: 'portrait-queen',
      knight: 'portrait-knight',
      letter: 'portrait-letter',
      object: 'portrait-object',
      traveler: 'portrait-traveler',
      commander: 'portrait-commander',
      'royal-guard': 'portrait-royal-guard',
      guardian: 'portrait-guardian',
    };
    const requestedTexture = `portrait-${line.portrait}`;
    const fallbackTexture = portraitFallbacks[line.portrait];
    const textureKey = this.scene.textures.exists(requestedTexture)
      ? requestedTexture
      : this.scene.textures.exists(fallbackTexture)
        ? fallbackTexture
        : 'portrait-queen';
    const character = textureKey === 'portrait-queen' || textureKey === 'portrait-knight';
    const frame = character ? EXPRESSION_FRAMES[line.expression ?? 'neutral'] : undefined;
    const changed = textureKey !== this.activePortraitKey || frame !== this.activePortraitFrame;

    const applyPortrait = (): void => {
      if (frame === undefined) this.portraitArt.setTexture(textureKey);
      else this.portraitArt.setTexture(textureKey, frame);
      this.activePortraitKey = textureKey;
      this.activePortraitFrame = frame;
      this.portraitArt.setAlpha(1);
      this.fitPortraitScale();
    };

    this.scene.tweens.killTweensOf(this.portraitArt);
    if (!changed || !animate || !this.root.visible) {
      applyPortrait();
      return;
    }

    this.scene.tweens.add({
      targets: this.portraitArt,
      alpha: 0,
      scaleX: this.portraitScale * 0.97,
      scaleY: this.portraitScale * 0.97,
      duration: 85,
      ease: 'Sine.In',
      onComplete: () => {
        applyPortrait();
        this.scene.tweens.add({
          targets: this.portraitArt,
          alpha: 1,
          scaleX: this.portraitScale,
          scaleY: this.portraitScale,
          duration: 145,
          ease: 'Sine.Out',
        });
      },
    });
  }

  private renderChoices(): void {
    this.clearChoices();
    this.choiceArt.clear();
    if (!this.choosing || !this.choiceOptions.length) return;

    const {
      y,
      height,
      compact,
      textX,
      textWidth,
      rowHeight,
      columns,
      rows,
    } = this.getBoxMetrics();

    const contentX = textX + 5;
    const contentWidth = textWidth - 10;
    const startY = y + height - rows * rowHeight - 30;

    this.choiceOptions.forEach((choice, index) => {
      const column = Math.floor(index / rows);
      const row = index % rows;
      const itemX = contentX + column * (contentWidth / columns);
      const itemY = startY + row * rowHeight;
      const itemWidth = contentWidth / columns - 6;
      const isSelected = index === this.selectedChoice;

      if (isSelected) {
        this.choiceArt.fillStyle(CHRONICLE_THEME.colors.deepBurgundy, 0.94)
          .fillRect(itemX, itemY - 2, itemWidth, rowHeight - 2);
        this.choiceArt.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.85)
          .strokeRect(itemX, itemY - 2, itemWidth, rowHeight - 2);
      } else {
        this.choiceArt.fillStyle(CHRONICLE_THEME.colors.gold, 0.35)
          .fillRect(itemX, itemY + rowHeight - 4, itemWidth, 1);
      }

      const text = this.scene.add.text(
        itemX + 10,
        itemY + 2,
        `${isSelected ? '▸ ' : '  '}${choice.label}`,
        {
          fontFamily: CHRONICLE_THEME.bodyFont,
          fontSize: compact ? '10px' : '12px',
          color: isSelected ? '#f2d99a' : '#d8d0c0',
          wordWrap: { width: itemWidth - 18 },
        },
      )
        .setInteractive({ useHandCursor: true });

      text.on('pointerover', () => {
        if (this.selectedChoice !== index) {
          this.setSelectedChoice(index);
        }
      });
      text.on('pointerdown', () => {
        this.handlers.onSelectChoice?.(index);
      });

      this.choices.push(text);
      this.root.add(text);
    });
  }

  private handleResize(): void {
    if (!this.root.visible) return;
    this.layout();
    if (this.currentLine) this.transitionPortrait(this.currentLine, false);
  }

  private clearChoices(): void {
    for (const choice of this.choices) choice.destroy();
    this.choices.length = 0;
  }
}
