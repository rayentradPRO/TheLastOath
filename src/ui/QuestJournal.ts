import Phaser from 'phaser';
import { QuestManager, type QuestSnapshot } from '../systems/QuestManager';
import { CHRONICLE_THEME, drawChronicleFrame } from './theme';

export class QuestJournal {
  private readonly root: Phaser.GameObjects.Container;
  private readonly veil: Phaser.GameObjects.Graphics;
  private readonly cover: Phaser.GameObjects.Graphics;
  private readonly pages: Phaser.GameObjects.Graphics;
  private readonly ornament: Phaser.GameObjects.Graphics;
  private readonly kicker: Phaser.GameObjects.Text;
  private readonly title: Phaser.GameObjects.Text;
  private readonly description: Phaser.GameObjects.Text;
  private readonly progress: Phaser.GameObjects.Text;
  private readonly objectivesHeading: Phaser.GameObjects.Text;
  private readonly objectives: Phaser.GameObjects.Text;
  private readonly recordsHeading: Phaser.GameObjects.Text;
  private readonly records: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly toast: Phaser.GameObjects.Container;
  private readonly toastArt: Phaser.GameObjects.Graphics;
  private readonly toastText: Phaser.GameObjects.Text;
  private readonly unsubscribe: () => void;
  private notificationTimer?: Phaser.Time.TimerEvent;
  private snapshot?: QuestSnapshot;
  private toastWidth = 0;
  private visible = false;
  private compact = false;
  private mobilePage = 0;

  constructor(private readonly scene: Phaser.Scene, manager: QuestManager) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.journal)
      .setVisible(false);
    this.veil = scene.add.graphics();
    this.cover = scene.add.graphics();
    this.pages = scene.add.graphics();
    this.ornament = scene.add.graphics();
    this.kicker = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '10px',
      color: '#765d3c',
      letterSpacing: 1.4,
      fontStyle: 'bold',
    });
    this.title = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '25px',
      color: '#542735',
      fontStyle: 'bold',
    });
    this.description = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '14px',
      color: '#3b3028',
      lineSpacing: 4,
      wordWrap: { width: 300 },
    });
    this.progress = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '11px',
      color: '#765d3c',
      fontStyle: 'bold',
      letterSpacing: 0.6,
    });
    this.objectivesHeading = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '11px',
      color: '#765d3c',
      fontStyle: 'bold',
      letterSpacing: 1.2,
    });
    this.objectives = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '14px',
      color: '#392d26',
      lineSpacing: 9,
      wordWrap: { width: 320 },
    });
    this.recordsHeading = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '11px',
      color: '#765d3c',
      fontStyle: 'bold',
      letterSpacing: 1.2,
    });
    this.records = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '13px',
      color: '#493b2f',
      lineSpacing: 4,
      wordWrap: { width: 320 },
    });
    this.hint = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '10px',
      color: '#715b3d',
      letterSpacing: 0.4,
    });
    this.root.add([
      this.veil,
      this.cover,
      this.pages,
      this.ornament,
      this.kicker,
      this.title,
      this.description,
      this.progress,
      this.objectivesHeading,
      this.objectives,
      this.recordsHeading,
      this.records,
      this.hint,
    ]);

    this.toast = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.toast)
      .setVisible(false);
    this.toastArt = scene.add.graphics();
    this.toastText = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '13px',
      color: '#e8dfce',
    });
    this.toast.add([this.toastArt, this.toastText]);

    this.unsubscribe = manager.subscribe((quest, message) => {
      this.snapshot = quest;
      this.render();
      if (message) this.notify(message);
    });
    scene.input.keyboard!.on('keydown', this.handlePageKey, this);
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe();
      this.notificationTimer?.remove();
      scene.input.keyboard?.off('keydown', this.handlePageKey, this);
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    });
  }

  get isOpen(): boolean {
    return this.visible;
  }

  toggle(): void {
    this.visible = !this.visible;
    this.scene.tweens.killTweensOf(this.root);
    if (this.visible) {
      this.layout();
      this.root.setVisible(true).setAlpha(0).setScale(0.985);
      this.scene.tweens.add({
        targets: this.root,
        alpha: 1,
        scaleX: 1,
        scaleY: 1,
        duration: 190,
        ease: 'Sine.Out',
      });
      return;
    }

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

  private handlePageKey(event: KeyboardEvent): void {
    if (!this.visible || !this.compact || event.repeat) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      this.mobilePage = this.mobilePage === 0 ? 1 : 0;
      this.layout();
    }
  }

  private handleResize(): void {
    if (this.visible) this.layout();
    if (this.toast.visible) this.placeToast();
  }

  private render(): void {
    if (this.visible) this.layout();
  }

  private layout(): void {
    const viewportWidth = this.scene.scale.width;
    const viewportHeight = this.scene.scale.height;
    const width = Math.min(840, viewportWidth - 24);
    const height = Math.min(520, viewportHeight - 24);
    const x = (viewportWidth - width) / 2;
    const y = (viewportHeight - height) / 2;
    this.compact = width < 660 || height < 440;
    const { colors } = CHRONICLE_THEME;
    this.description.setVisible(true);
    this.objectivesHeading.setVisible(true);
    this.objectives.setVisible(true);
    this.recordsHeading.setVisible(true);
    this.records.setVisible(true);
    const margin = this.compact ? 16 : 30;
    const pageTop = 14;
    const pageHeight = height - 28;
    const pageWidth = width - 28;

    this.veil.clear();
    this.veil.fillStyle(0x09090c, 0.62).fillRect(0, 0, viewportWidth, viewportHeight);
    drawChronicleFrame(this.cover, x, y, width, height, colors.deepBurgundy, 1);
    this.pages.clear();
    this.pages.fillStyle(colors.parchment, 1).fillRect(x + 14, y + pageTop, pageWidth, pageHeight);
    this.pages.fillStyle(colors.parchmentLight, 0.48)
      .fillRect(x + 18, y + pageTop + 4, pageWidth - 8, pageHeight - 8);
    this.pages.lineStyle(1, colors.mutedGold, 0.8)
      .strokeRect(x + 19, y + pageTop + 5, pageWidth - 10, pageHeight - 10);
    this.ornament.clear();

    if (this.compact) {
      this.layoutCompact(x, y, width, height, margin, pageTop);
    } else {
      this.layoutSpread(x, y, width, height, margin, pageTop);
    }

    this.root.setPosition(0, 0);
  }

  private layoutSpread(
    x: number,
    y: number,
    width: number,
    height: number,
    margin: number,
    pageTop: number,
  ): void {
    const { colors } = CHRONICLE_THEME;
    const center = x + width / 2;
    const leftX = x + margin;
    const rightX = center + 22;
    const pageWidth = width / 2 - margin - 28;
    const pageY = y + pageTop + 22;
    const quest = this.snapshot;
    if (!quest) return;

    this.pages.fillStyle(0x9b8054, 0.65).fillRect(center - 2, y + 24, 4, height - 48);
    this.pages.fillStyle(colors.parchmentLight, 0.8).fillRect(center - 1, y + 24, 1, height - 48);

    this.kicker.setPosition(leftX, pageY)
      .setText('THE ROYAL CHRONICLE  ·  VOL. I');
    this.title.setPosition(leftX, pageY + 22)
      .setFontSize('25px')
      .setText(quest.title);
    this.description.setPosition(leftX, pageY + 62)
      .setFontSize('14px')
      .setLineSpacing(4)
      .setWordWrapWidth(pageWidth)
      .setText(quest.description);

    const completed = quest.completedObjectives.length;
    const total = quest.objectives.length;
    const progressY = y + height - 82;
    this.progress.setPosition(leftX, progressY)
      .setText(`${quest.completed ? 'OATH FULFILLED' : 'OATH PROGRESS'}   ${completed} / ${total}`);
    this.drawProgressBar(leftX, progressY + 20, pageWidth, completed, total);
    this.ornament.lineStyle(1, colors.mutedGold, 0.6);
    this.ornament.lineBetween(leftX, pageY + 49, leftX + pageWidth, pageY + 49);

    this.objectivesHeading.setPosition(rightX, pageY)
      .setText('THE QUEEN’S CHARGE');
    this.objectives.setPosition(rightX, pageY + 26)
      .setFontSize('14px')
      .setLineSpacing(9)
      .setWordWrapWidth(pageWidth)
      .setText(this.objectiveLines(quest));

    const recordsY = pageY + 176;
    this.recordsHeading.setPosition(rightX, recordsY)
      .setText('CHRONICLE NOTES');
    this.records.setPosition(rightX, recordsY + 21)
      .setFontSize('13px')
      .setLineSpacing(4)
      .setWordWrapWidth(pageWidth)
      .setText(this.recordLines(quest));

    this.hint.setPosition(x + width - margin - 150, y + height - 27)
      .setText('J  ·  CLOSE CHRONICLE');
  }

  private layoutCompact(
    x: number,
    y: number,
    width: number,
    height: number,
    margin: number,
    pageTop: number,
  ): void {
    const quest = this.snapshot;
    if (!quest) return;
    const { colors } = CHRONICLE_THEME;
    const leftX = x + margin;
    const pageY = y + pageTop + 15;
    const textWidth = width - margin * 2;
    const completed = quest.completedObjectives.length;
    const total = quest.objectives.length;

    this.kicker.setPosition(leftX, pageY)
      .setFontSize('9px')
      .setText(`AURELION  ·  ${this.mobilePage === 0 ? 'QUEST 1 / 2' : 'DISCOVERIES 2 / 2'}`);
    this.title.setPosition(leftX, pageY + 17)
      .setFontSize('18px')
      .setText(this.mobilePage === 0 ? quest.title : 'Story Discoveries');
    this.ornament.lineStyle(1, colors.mutedGold, 0.7);
    this.ornament.lineBetween(leftX, pageY + 41, leftX + textWidth, pageY + 41);

    if (this.mobilePage === 0) {
      this.description.setPosition(leftX, pageY + 48)
        .setFontSize('11px')
        .setLineSpacing(1)
        .setWordWrapWidth(textWidth)
        .setText(quest.description);
      const progressY = pageY + 48 + this.description.height + 5;
      this.progress.setPosition(leftX, progressY)
        .setFontSize('9px')
        .setText(`${quest.completed ? 'OATH FULFILLED' : 'OBJECTIVES'}   ${completed} / ${total}`);
      this.drawProgressBar(leftX, progressY + 14, textWidth, completed, total);
      const headingY = progressY + 22;
      this.objectivesHeading.setPosition(leftX, headingY)
        .setFontSize('9px')
        .setText('THE QUEEN’S CHARGE');
      this.objectives.setPosition(leftX, headingY + 14)
        .setFontSize(height < 260 ? '10px' : '12px')
        .setLineSpacing(height < 260 ? 1 : 4)
        .setWordWrapWidth(textWidth)
        .setText(this.objectiveLines(quest));
      this.recordsHeading.setText('').setVisible(false);
      this.records.setText('').setVisible(false);
    } else {
      this.description.setText('').setVisible(false);
      this.progress.setPosition(leftX, pageY + 52)
        .setFontSize('10px')
        .setText(`${quest.discoveries.length} RECORD${quest.discoveries.length === 1 ? '' : 'S'} PRESERVED`);
      this.recordsHeading.setPosition(leftX, pageY + 78)
        .setFontSize('10px')
        .setText('LETTERS & DISCOVERIES')
        .setVisible(true);
      this.records.setPosition(leftX, pageY + 101)
        .setFontSize('12px')
        .setLineSpacing(4)
        .setWordWrapWidth(textWidth)
        .setText(this.recordLines(quest))
        .setVisible(true);
      this.objectivesHeading.setText('').setVisible(false);
      this.objectives.setText('').setVisible(false);
    }

    this.hint.setPosition(leftX, y + height - 22)
      .setFontSize('9px')
      .setText('← / →  TURN PAGE     J  CLOSE');
  }

  private objectiveLines(quest: QuestSnapshot): string {
    return quest.objectives.map((objective) => {
      const complete = quest.completedObjectives.includes(objective.id);
      return `${complete ? '✓' : '◇'}  ${objective.title}`;
    }).join('\n');
  }

  private recordLines(quest: QuestSnapshot): string {
    if (!quest.discoveries.length) {
      return 'No letters or discoveries have been entered into the chronicle yet.';
    }
    return quest.discoveries
      .map((discovery) => `${discovery.title}\n${discovery.text}`)
      .join('\n\n');
  }

  private drawProgressBar(
    x: number,
    y: number,
    width: number,
    completed: number,
    total: number,
  ): void {
    const { colors } = CHRONICLE_THEME;
    this.ornament.fillStyle(colors.mutedGold, 0.55).fillRect(x, y, width, 3);
    if (total > 0) {
      this.ornament.fillStyle(colors.gold, 0.98)
        .fillRect(x, y, width * (completed / total), 3);
    }
  }

  private notify(message: string): void {
    this.toastText.setText(message);
    const paddingX = 16;
    const paddingY = 9;
    const width = this.toastText.width + paddingX * 2;
    const height = this.toastText.height + paddingY * 2;
    this.toastWidth = width;
    this.toastArt.clear();
    drawChronicleFrame(
      this.toastArt,
      0,
      0,
      width,
      height,
      CHRONICLE_THEME.colors.charcoal,
      0.97,
    );
    this.toastText.setPosition(paddingX, paddingY);
    this.placeToast();
    this.scene.tweens.killTweensOf(this.toast);
    this.toast.setVisible(true).setAlpha(0).setY(this.toast.y - 7);
    this.scene.tweens.add({
      targets: this.toast,
      alpha: 1,
      y: this.toast.y + 7,
      duration: 150,
      ease: 'Sine.Out',
    });
    this.notificationTimer?.remove();
    this.notificationTimer = this.scene.time.delayedCall(2400, () => {
      this.scene.tweens.add({
        targets: this.toast,
        alpha: 0,
        y: this.toast.y - 5,
        duration: 140,
        ease: 'Sine.In',
        onComplete: () => this.toast.setVisible(false),
      });
    });
  }

  private placeToast(): void {
    const compact = this.scene.scale.width < 620;
    this.toast.setPosition(
      (this.scene.scale.width - this.toastWidth) / 2,
      compact
        ? Math.min(168, this.scene.scale.height - 52)
        : Math.min(116, this.scene.scale.height * 0.18),
    );
  }
}
