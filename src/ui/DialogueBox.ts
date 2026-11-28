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

export class DialogueBox {
  private readonly root: Phaser.GameObjects.Container;
  private readonly background: Phaser.GameObjects.Graphics;
  private readonly portrait: Phaser.GameObjects.Graphics;
  private readonly portraitArt: Phaser.GameObjects.Image;
  private readonly nameplate: Phaser.GameObjects.Graphics;
  private readonly choiceArt: Phaser.GameObjects.Graphics;
  private readonly speaker: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly choices: Phaser.GameObjects.Text[] = [];
  private typingEvent?: Phaser.Time.TimerEvent;
  private choiceOptions: DialogueChoice[] = [];
  private currentLine?: DialogueLine;
  private activePortraitKey?: string;
  private activePortraitFrame?: number;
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
      color: '#e8dfce',
      lineSpacing: 3,
      wordWrap: { width: 650 },
    });
    this.hint = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '10px',
      color: '#c4aa70',
      letterSpacing: 0.6,
    });
    this.root.add([
      this.background,
      this.portrait,
      this.portraitArt,
      this.nameplate,
      this.speaker,
      this.body,
      this.choiceArt,
      this.hint,
    ]);
    this.root.setVisible(false);
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.typingEvent?.remove();
    });
  }

  get isTyping(): boolean {
    return this.typing;
  }

  showLine(line: DialogueLine): void {
    this.clearChoices();
    this.choosing = false;
    this.currentLine = line;
    this.layout();
    this.transitionPortrait(line);
    this.speaker.setText(line.speaker);
    this.currentText = line.text;
    this.charIndex = 0;
    this.typing = true;
    this.body.setText('');
    this.hint.setText('E / SPACE  ·  CONTINUE                 ESC  ·  CLOSE');
    this.open();
    this.typingEvent?.remove();
    this.typingEvent = this.scene.time.addEvent({
      delay: 24,
      repeat: this.currentText.length,
      callback: () => {
        this.charIndex += 1;
        this.body.setText(this.currentText.slice(0, this.charIndex));
        if (this.charIndex >= this.currentText.length) {
          this.typing = false;
          this.typingEvent?.remove();
          this.typingEvent = undefined;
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
  }

  showChoices(options: DialogueChoice[], selected: number): void {
    this.typingEvent?.remove();
    this.typingEvent = undefined;
    this.typing = false;
    this.choosing = true;
    this.choiceOptions = options;
    this.selectedChoice = selected;
    this.hint.setText('↑ / ↓  ·  SELECT                  E  ·  CONFIRM');
    this.renderChoices();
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

  private layout(): void {
    const viewportWidth = this.scene.scale.width;
    const viewportHeight = this.scene.scale.height;
    const compact = viewportWidth < 560 || viewportHeight < 420;
    const width = Math.max(260, Math.min(920, viewportWidth - 28));
    const height = Math.min(212, Math.max(142, viewportHeight * 0.32));
    const x = (viewportWidth - width) / 2;
    const y = viewportHeight - height - 14;
    const portraitHeight = height - (compact ? 30 : 36);
    const portraitX = x + 12;
    const portraitY = y + (height - portraitHeight) / 2;
    const imageHeight = portraitHeight - 14;
    const imageWidth = imageHeight * (160 / 192);
    this.portraitScale = imageHeight / 192;
    const portraitWidth = imageWidth + 12;
    const textX = portraitX + portraitWidth + (compact ? 10 : 18);
    const textWidth = width - (textX - x) - 18;

    this.root.setPosition(0, 0);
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
    this.portraitArt
      .setPosition(portraitX + portraitWidth / 2, portraitY + portraitHeight / 2)
      .setDisplaySize(imageWidth, imageHeight)
      .setScale(this.portraitScale)
      .setVisible(true);
    this.nameplate.clear();
    const nameplateWidth = Math.min(300, textWidth);
    this.nameplate.fillStyle(CHRONICLE_THEME.colors.deepBurgundy, 0.98)
      .fillRect(textX - 7, y + 11, nameplateWidth, 31);
    this.nameplate.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.85)
      .strokeRect(textX - 7, y + 11, nameplateWidth, 31);
    this.speaker.setPosition(textX + 5, y + 17)
      .setFontSize(compact ? '14px' : '17px');
    this.body.setPosition(textX + 5, y + 51)
      .setFontSize(compact ? '12px' : '15px')
      .setLineSpacing(compact ? 1 : 3)
      .setWordWrapWidth(Math.max(100, textWidth - 10));
    this.hint.setPosition(textX + 5, y + height - 23)
      .setFontSize(compact ? '8px' : '10px');
    this.renderChoices();
  }

  private transitionPortrait(line: DialogueLine, animate = true): void {
    const portraitFallbacks: Record<DialogueLine['portrait'], string> = {
      queen: 'portrait-queen',
      knight: 'portrait-knight',
      letter: 'portrait-letter',
      object: 'portrait-letter',
      traveler: 'portrait-knight',
      commander: 'portrait-knight',
      'royal-guard': 'portrait-knight',
      guardian: 'portrait-letter',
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
      this.portraitArt.setAlpha(1).setScale(this.portraitScale);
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

    const viewportWidth = this.scene.scale.width;
    const viewportHeight = this.scene.scale.height;
    const width = Math.max(260, Math.min(920, viewportWidth - 28));
    const height = Math.min(212, Math.max(142, viewportHeight * 0.32));
    const x = (viewportWidth - width) / 2;
    const y = viewportHeight - height - 14;
    const compact = viewportWidth < 560 || viewportHeight < 420;
    const portraitHeight = height - (compact ? 30 : 36);
    const imageWidth = (portraitHeight - 14) * (160 / 192);
    const portraitWidth = imageWidth + 12;
    const contentX = x + 12 + portraitWidth + (compact ? 10 : 18) + 5;
    const contentWidth = width - (contentX - x) - 18;
    const columns = this.choiceOptions.length > 2 && contentWidth > 420 ? 2 : 1;
    const rows = Math.ceil(this.choiceOptions.length / columns);
    const rowHeight = compact ? 20 : 23;
    const startY = y + height - rows * rowHeight - 29;

    this.choiceOptions.forEach((choice, index) => {
      const column = Math.floor(index / rows);
      const row = index % rows;
      const itemX = contentX + column * (contentWidth / columns);
      const itemY = startY + row * rowHeight;
      const itemWidth = contentWidth / columns - 5;
      if (index === this.selectedChoice) {
        this.choiceArt.fillStyle(CHRONICLE_THEME.colors.deepBurgundy, 0.94)
          .fillRect(itemX, itemY - 2, itemWidth, rowHeight - 1);
        this.choiceArt.lineStyle(1, CHRONICLE_THEME.colors.gold, 0.82)
          .strokeRect(itemX, itemY - 2, itemWidth, rowHeight - 1);
      } else {
        this.choiceArt.fillStyle(CHRONICLE_THEME.colors.gold, 0.4)
          .fillRect(itemX, itemY + rowHeight - 3, itemWidth, 1);
      }
      const text = this.scene.add.text(itemX + 8, itemY + 1, choice.label, {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: compact ? '10px' : '12px',
        color: index === this.selectedChoice ? '#e5cc91' : '#d8d0c0',
        wordWrap: { width: itemWidth - 16 },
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
