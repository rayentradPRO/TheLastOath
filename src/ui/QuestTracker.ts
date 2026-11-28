import Phaser from 'phaser';
import { QuestManager, type QuestSnapshot } from '../systems/QuestManager';
import { CHRONICLE_THEME, drawChronicleFrame } from './theme';

export class QuestTracker {
  private readonly root: Phaser.GameObjects.Container;
  private readonly background: Phaser.GameObjects.Graphics;
  private readonly seal: Phaser.GameObjects.Graphics;
  private readonly heading: Phaser.GameObjects.Text;
  private readonly title: Phaser.GameObjects.Text;
  private readonly objective: Phaser.GameObjects.Text;
  private readonly progress: Phaser.GameObjects.Text;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly unsubscribe: () => void;
  private snapshot?: QuestSnapshot;

  constructor(private readonly scene: Phaser.Scene, manager: QuestManager) {
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.hud);
    this.background = scene.add.graphics();
    this.seal = scene.add.graphics();
    this.heading = scene.add.text(0, 0, 'CURRENT OATH', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '9px',
      color: '#c4aa70',
      letterSpacing: 1.2,
      fontStyle: 'bold',
    });
    this.title = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '15px',
      color: '#f0e5d2',
      fontStyle: 'bold',
    });
    this.objective = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '12px',
      color: '#d2c7b1',
      lineSpacing: 2,
      wordWrap: { width: 180 },
    });
    this.progress = scene.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '11px',
      color: '#ddc17e',
    }).setOrigin(1, 0);
    this.bar = scene.add.graphics();
    this.root.add([
      this.background,
      this.seal,
      this.heading,
      this.title,
      this.objective,
      this.progress,
      this.bar,
    ]);

    this.unsubscribe = manager.subscribe((snapshot) => {
      this.snapshot = snapshot;
      this.render();
    });
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.render, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe();
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.render, this);
    });
    this.render();
  }

  private render(): void {
    if (!this.snapshot) {
      this.root.setVisible(false);
      return;
    }

    const width = Math.max(220, Math.min(288, this.scene.scale.width - 32));
    const compact = this.scene.scale.width < 620;
    const x = Math.max(16, this.scene.scale.width - width - 16);
    const y = compact ? 68 : 14;
    const completed = this.snapshot.completedObjectives.length;
    const total = this.snapshot.objectives.length;
    const currentObjective = this.snapshot.objectives.find(
      (item) => !this.snapshot?.completedObjectives.includes(item.id),
    );

    this.heading.setPosition(50, 9);
    this.title.setPosition(50, 22)
      .setFontSize(width < 250 ? '13px' : '15px')
      .setText(this.snapshot.title);
    this.progress.setPosition(width - 12, 11)
      .setText(`${completed}/${total}`);
    this.objective.setPosition(50, 43)
      .setWordWrapWidth(width - 64)
      .setFontSize(width < 250 ? '10px' : '12px')
      .setText(
        this.snapshot.completed
          ? 'The oath is fulfilled.'
          : currentObjective?.title ?? 'Awaiting the next command.',
      );

    const height = Math.max(88, Math.ceil(43 + this.objective.height + 22));

    this.root.setPosition(x, y).setVisible(true);
    drawChronicleFrame(
      this.background,
      0,
      0,
      width,
      height,
      CHRONICLE_THEME.colors.charcoal,
      0.94,
    );
    this.seal.clear();
    drawRoyalTrackerSeal(this.seal);

    this.bar.clear();
    const barX = 50;
    const barY = height - 12;
    const barWidth = width - 64;
    this.bar.fillStyle(0x75634a, 0.8).fillRect(barX, barY, barWidth, 2);
    if (total > 0) {
      this.bar.fillStyle(CHRONICLE_THEME.colors.gold, 0.95)
        .fillRect(barX, barY, barWidth * (completed / total), 2);
    }
  }
}

function drawRoyalTrackerSeal(graphics: Phaser.GameObjects.Graphics): void {
  const gold = CHRONICLE_THEME.colors.gold;
  graphics.fillStyle(0x44202b, 0.98).fillRect(12, 18, 27, 46);
  graphics.lineStyle(1, gold, 0.95).strokeRect(12, 18, 27, 46);
  graphics.fillStyle(CHRONICLE_THEME.colors.paleGold);
  graphics.fillRect(18, 28, 15, 2);
  graphics.fillRect(19, 24, 3, 5);
  graphics.fillRect(25, 21, 3, 8);
  graphics.fillRect(31, 24, 3, 5);
  graphics.fillRect(19, 34, 13, 2);
  graphics.fillStyle(CHRONICLE_THEME.colors.parchment, 0.9).fillRect(21, 43, 9, 2);
}
