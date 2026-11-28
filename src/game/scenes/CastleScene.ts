import Phaser from 'phaser';
import {
  castleBanners,
  castlePillars,
  castleWalls,
  MAP_COLUMNS,
  MAP_ROWS,
  TILE_SIZE,
} from '../maps/castle';
import { getDialogue } from '../../data/dialogues';
import { firstQuest } from '../../data/quests';
import { DialogueManager } from '../../systems/DialogueManager';
import { InteractionManager } from '../../systems/InteractionManager';
import { QuestManager } from '../../systems/QuestManager';
import { InteractiveObject } from '../../entities/InteractiveObject';
import { KnightNPC } from '../../entities/KnightNPC';
import { DialogueBox } from '../../ui/DialogueBox';
import { InteractionPrompt } from '../../ui/InteractionPrompt';
import { ChapterHeader } from '../../ui/ChapterHeader';
import { QuestJournal } from '../../ui/QuestJournal';
import { QuestTracker } from '../../ui/QuestTracker';
import { PauseMenu } from '../../ui/PauseMenu';
import { MobileControls } from '../../ui/MobileControls';
import { SaveManager, type GameSave } from '../../systems/SaveManager';
import { QueenSprite } from '../../entities/QueenSprite';
import { forestSpawns } from '../maps/forest';
import { AudioManager } from '../../systems/AudioManager';

const WORLD_WIDTH = MAP_COLUMNS * TILE_SIZE;
const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE;

interface TorchLight {
  outerGlow: Phaser.GameObjects.Arc;
  innerGlow: Phaser.GameObjects.Arc;
  flame: Phaser.GameObjects.Rectangle;
  phase: number;
}

export class CastleScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'Z' | 'Q', Phaser.Input.Keyboard.Key>;
  private queen!: QueenSprite;
  private dialogueManager!: DialogueManager;
  private interactionManager!: InteractionManager;
  private questManager!: QuestManager;
  private questJournal!: QuestJournal;
  private pauseMenu!: PauseMenu;
  private mobileControls!: MobileControls;
  private torches: TorchLight[] = [];
  private continueSave?: GameSave;
  private lastSaveTime = 0;
  private lastFootstepTime = 0;
  private transitionStarted = false;
  private readonly speed = 155;

  constructor() {
    super('Castle');
  }

  init(data?: { continueSave?: GameSave }): void {
    this.continueSave = data?.continueSave;
    this.lastSaveTime = 0;
    this.transitionStarted = false;
    this.lastFootstepTime = 0;
    this.torches = [];
  }

  preload(): void {
    this.load.spritesheet('portrait-queen', 'assets/portraits/queen.png', {
      frameWidth: 160,
      frameHeight: 192,
    });
    this.load.spritesheet('portrait-knight', 'assets/portraits/knight.png', {
      frameWidth: 160,
      frameHeight: 192,
    });
    this.load.image('portrait-letter', 'assets/portraits/letter.png');
  }

  create(): void {
    AudioManager.forGame(this.game).playMusic(this, 'castle');
    this.createQueen();
    this.drawCastle();

    new ChapterHeader(this);
    this.pauseMenu = new PauseMenu(this);
    this.mobileControls = new MobileControls(this);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,Z,Q') as typeof this.keys;
    this.input.keyboard!.on('keydown', this.handleJournalKey, this);
    this.input.keyboard!.on('keydown', this.handlePauseKey, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', this.handleJournalKey, this);
      this.input.keyboard?.off('keydown', this.handlePauseKey, this);
    });

    this.createSystems();
    this.createInteractiveObjects();

    if (this.continueSave?.player) {
      this.queen.setPosition(
        this.continueSave.player.x,
        this.continueSave.player.y,
      );
    }

    const initialSnapshot = this.questManager.getSnapshot();
    this.persistSave(initialSnapshot?.completedObjectives ?? []);

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.queen, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 72);
  }

  update(time: number): void {
    this.updateTorches(time);

    const inputLocked =
      this.dialogueManager.isActive ||
      this.questJournal.isOpen ||
      this.pauseMenu.isOpen ||
      this.transitionStarted;

    this.mobileControls.setEnabled(!inputLocked);

    if (inputLocked) {
      this.queen.stop();
      this.interactionManager.update(this.queen.x, this.queen.y, false);
      this.interactionManager.setEnabled(false);
      return;
    }

    this.interactionManager.setEnabled(true);

    const touch = this.mobileControls.getMovement();
    const left = this.cursors.left.isDown || this.keys.Q.isDown || this.keys.A.isDown || touch.x < -0.25;
    const right = this.cursors.right.isDown || this.keys.D.isDown || touch.x > 0.25;
    const up = this.cursors.up.isDown || this.keys.Z.isDown || this.keys.W.isDown || touch.y < -0.25;
    const down = this.cursors.down.isDown || this.keys.S.isDown || touch.y > 0.25;

    if (this.mobileControls.consumeInteraction()) {
      this.interactionManager.activateNearest();
    }

    let velocityX = 0;
    let velocityY = 0;
    if (left !== right) velocityX = left ? -this.speed : this.speed;
    if (up !== down) velocityY = up ? -this.speed : this.speed;
    const velocity = new Phaser.Math.Vector2(velocityX, velocityY);
    if (velocity.length() > 0) velocity.normalize().scale(this.speed);
    this.queen.setMovement(velocity.x, velocity.y);
    if (this.queen.isMoving && time - this.lastFootstepTime > 360) {
      this.lastFootstepTime = time;
      AudioManager.forGame(this.game).playSfx(this, 'step');
    }

    if (
      this.queen.x >= 6 * TILE_SIZE &&
      this.queen.x <= 12 * TILE_SIZE &&
      this.queen.y >= 6 * TILE_SIZE &&
      this.queen.y <= 13 * TILE_SIZE
    ) {
      this.questManager.completeObjective('explore-chamber');
    }

    if (
      this.queen.x >= 30 * TILE_SIZE &&
      this.queen.x <= 35 * TILE_SIZE &&
      this.queen.y >= 14 * TILE_SIZE &&
      this.queen.y <= 22 * TILE_SIZE
    ) {
      this.questManager.completeObjective('find-courtyard');
    }

    this.interactionManager.update(this.queen.x, this.queen.y, true);

    if (time - this.lastSaveTime > 3000) {
      this.lastSaveTime = time;
      const snapshot = this.questManager.getSnapshot();
      this.persistSave(snapshot?.completedObjectives ?? []);
    }
  }

  private updateTorches(time: number): void {
    for (const torch of this.torches) {
      const wave = Math.sin(time * 0.008 + torch.phase);
      const jitter = Math.cos(time * 0.018 + torch.phase * 1.6) * 0.07;
      torch.outerGlow.setScale(1 + wave * 0.07 + jitter);
      torch.outerGlow.setAlpha(0.11 + wave * 0.02);
      torch.innerGlow.setScale(1 - wave * 0.05);
      torch.innerGlow.setAlpha(0.2 + wave * 0.03);
      torch.flame.setScale(1 + wave * 0.14, 1 - wave * 0.12);
    }
  }

  private createSystems(): void {
    this.questManager = new QuestManager([firstQuest]);
    this.questJournal = new QuestJournal(this, this.questManager);
    new QuestTracker(this, this.questManager);

    this.interactionManager = new InteractionManager(
      this,
      new InteractionPrompt(this),
      this.input.keyboard!,
      (id) => {
        const dialogue = getDialogue(id);
        if (!dialogue) return;
        AudioManager.forGame(this.game).playSfx(this, 'interact');
        this.dialogueManager.start(dialogue, () => {
          if (id === 'ancient-letter') this.questManager.completeObjective('read-letter');
          if (id === 'knight') {
            this.questManager.completeObjective('speak-knight');
            if (this.questManager.getSnapshot()?.completed) this.beginChapterTwoTransition();
          }
        });
      },
      () => this.dialogueManager?.isActive ?? false,
    );

    this.dialogueManager = new DialogueManager(this, new DialogueBox(this));

    this.questManager.subscribe((snapshot) => {
      this.persistSave(snapshot.completedObjectives);
    });

    if (this.continueSave) {
      this.questManager.restore(
        'the-lost-oath',
        this.continueSave.completedObjectives,
      );
    } else {
      this.questManager.activate('the-lost-oath');
    }
  }

  private handleJournalKey(event: KeyboardEvent): void {
    if (event.key.toLowerCase() === 'j' && !event.repeat) {
      if (this.dialogueManager?.isActive || this.pauseMenu?.isOpen) return;
      this.questJournal.toggle();
    }
  }

  private handlePauseKey(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'p' && event.key !== 'Escape') return;
    if (
      event.repeat ||
      this.dialogueManager?.isActive ||
      this.questJournal?.isOpen
    ) {
      return;
    }
    this.pauseMenu.toggle();
  }

  private persistSave(completedObjectives: string[]): void {
    const save: GameSave = {
      version: 1,
      chapter: 1,
      scene: 'Castle',
      playerCharacter: 'queen',
      player: { x: this.queen.x, y: this.queen.y },
      completedObjectives,
      inventory: this.continueSave?.inventory ?? [],
      puzzles: this.continueSave?.puzzles ?? {},
      updatedAt: Date.now(),
    };
    SaveManager.save(save);
  }

  private beginChapterTwoTransition(): void {
    if (this.transitionStarted) return;
    this.transitionStarted = true;
    const save: GameSave = {
      version: 1,
      chapter: 2,
      scene: 'Forest',
      playerCharacter: 'knight',
      player: { ...forestSpawns.knight },
      completedObjectives: [],
      inventory: this.continueSave?.inventory ?? [],
      puzzles: this.continueSave?.puzzles ?? {},
      updatedAt: Date.now(),
    };
    SaveManager.save(save);
    this.scene.start('ChapterTransition', {
      chapter: 2,
      title: 'The Forest of Forgotten Promises',
      location: 'The Enchanted Forest',
      targetScene: 'Forest',
      sceneData: { continueSave: save, chapterIntro: true },
    });
  }

  private createInteractiveObjects(): void {
    const objects = [
      new InteractiveObject(this, {
        id: 'royal-bookshelf',
        label: 'Examine the Royal Bookshelf',
        dialogueId: 'bookshelf',
        x: 7.5 * TILE_SIZE,
        y: 7 * TILE_SIZE,
        kind: 'bookshelf',
        blocksMovement: true,
      }),
      new InteractiveObject(this, {
        id: 'ancient-chest',
        label: 'Examine the Chest',
        dialogueId: 'chest',
        x: 10.2 * TILE_SIZE,
        y: 7.2 * TILE_SIZE,
        kind: 'chest',
        blocksMovement: true,
      }),
      new InteractiveObject(this, {
        id: 'royal-portrait',
        label: 'Inspect the Portrait',
        dialogueId: 'portrait',
        x: 6.5 * TILE_SIZE,
        y: 11 * TILE_SIZE,
        kind: 'portrait',
      }),
      new InteractiveObject(this, {
        id: 'locked-castle-door',
        label: 'Try the Castle Door',
        dialogueId: 'locked-door',
        x: 33 * TILE_SIZE,
        y: 21 * TILE_SIZE,
        kind: 'door',
        blocksMovement: true,
      }),
      new InteractiveObject(this, {
        id: 'ancient-letter',
        label: 'Read the Letter',
        dialogueId: 'ancient-letter',
        x: 10.3 * TILE_SIZE,
        y: 10.4 * TILE_SIZE,
        kind: 'letter',
      }),
    ];

    for (const object of objects) {
      this.interactionManager.register(object);
      if (object.blocker) this.physics.add.collider(this.queen, object.blocker);
    }

    const knight = new KnightNPC(this, 33 * TILE_SIZE, 17 * TILE_SIZE);
    this.interactionManager.register(knight);
  }

  private drawCastle(): void {
    const floor = this.add.graphics().setDepth(0);
    for (let row = 0; row < MAP_ROWS; row += 1) {
      for (let column = 0; column < MAP_COLUMNS; column += 1) {
        const variation = (column * 7 + row * 11) % 4;
        const shades = [0x454653, 0x494a57, 0x42434f, 0x4c4d59];
        const x = column * TILE_SIZE;
        const y = row * TILE_SIZE;

        floor.fillStyle(shades[variation], 1).fillRect(x, y, TILE_SIZE, TILE_SIZE);
        floor.fillStyle((column + row) % 2 === 0 ? 0x5a5b69 : 0x343640, 0.12)
          .fillRect(x + 2, y + 2, TILE_SIZE - 4, 3);
        floor.fillStyle(0x1d1e27, 0.20)
          .fillRect(x + 1, y + TILE_SIZE - 3, TILE_SIZE - 2, 2);
        floor.lineStyle(1, 0x585968, 0.22).lineBetween(x + 1, y + 1, x + TILE_SIZE - 1, y + 1);
        floor.lineStyle(1, 0x2b2c36, 0.72).strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        if ((column + row * 3) % 9 === 0) {
          floor.fillStyle(0x686773, 0.24).fillRect(x + 6, y + 7, 2, 2);
          floor.fillStyle(0x272832, 0.35).fillRect(x + 18, y + 19, 3, 1);
        }
      }
    }

    this.drawCarpet();
    this.drawDais();
    this.drawFurniture();
    this.drawWalls();
    this.drawPillars();
    this.drawBanners();
    this.drawTorches();
  }

  private drawWalls(): void {
    const wallsGfx = this.add.graphics().setDepth(1.5);

    for (const wall of castleWalls) {
      const x = wall.x * TILE_SIZE;
      const y = wall.y * TILE_SIZE;
      const width = wall.width * TILE_SIZE;
      const height = wall.height * TILE_SIZE;

      wallsGfx.fillStyle(0x0c0c13, 0.55).fillRect(x + 2, y + 6, width, height);
      wallsGfx.fillStyle(0x242530, 1).fillRect(x, y, width, height);
      wallsGfx.fillStyle(0x363847, 1).fillRect(x + 2, y + 2, width - 4, Math.min(8, height - 4));
      wallsGfx.fillStyle(0x13141d, 0.75).fillRect(x, y + height - 5, width, 5);
      wallsGfx.lineStyle(1.5, 0x525468, 0.65).strokeRect(x + 1, y + 1, width - 2, height - 2);

      wallsGfx.lineStyle(1, 0x181921, 0.7);
      for (let gx = x + TILE_SIZE; gx < x + width; gx += TILE_SIZE) {
        wallsGfx.lineBetween(gx, y + 2, gx, y + height - 2);
      }
      for (let gy = y + TILE_SIZE; gy < y + height; gy += TILE_SIZE) {
        wallsGfx.lineBetween(x + 2, gy, x + width - 2, gy);
      }

      const block = this.add.rectangle(x + width / 2, y + height / 2, width, height).setVisible(false);
      this.physics.add.existing(block, true);
      this.physics.add.collider(this.queen, block);
    }
  }

  private drawPillars(): void {
    const pillarsGfx = this.add.graphics().setDepth(1.7);

    for (const pillar of castlePillars) {
      const x = pillar.x * TILE_SIZE;
      const y = pillar.y * TILE_SIZE;

      // Shadow + stone column + capital/base trim
      pillarsGfx.fillStyle(0x0d0d14, 0.55).fillEllipse(x + 16, y + 29, 28, 10);
      pillarsGfx.fillStyle(0x292a36, 1).fillRect(x + 5, y + 4, 22, 24);
      pillarsGfx.fillStyle(0x464859, 1).fillRect(x + 7, y + 5, 16, 21);
      pillarsGfx.fillStyle(0x63667a, 1).fillRect(x + 8, y + 6, 5, 19);
      pillarsGfx.lineStyle(1.5, 0x8e92a8, 0.75).strokeRect(x + 5, y + 4, 22, 24);
      pillarsGfx.fillStyle(0xb8904c, 1).fillRect(x + 4, y + 3, 24, 3);
      pillarsGfx.fillStyle(0x7c6035, 1).fillRect(x + 4, y + 26, 24, 3);

      const block = this.add.rectangle(x + 16, y + 18, 22, 18).setVisible(false);
      this.physics.add.existing(block, true);
      this.physics.add.collider(this.queen, block);
    }
  }

  private drawBanners(): void {
    const bannersGfx = this.add.graphics().setDepth(1.6);

    for (const banner of castleBanners) {
      const x = banner.x * TILE_SIZE + 8;
      const y = banner.y * TILE_SIZE + 6;
      const w = 16;
      const h = 24;
      const mainColor = banner.accent === 'gold' ? 0x8c682e : 0x6b2030;
      const trimColor = banner.accent === 'gold' ? 0xe3be72 : 0xc89f54;

      // Rod & hanging banner cloth
      bannersGfx.fillStyle(0x3a2c22, 1).fillRect(x - 2, y - 2, w + 4, 3);
      bannersGfx.fillStyle(mainColor, 1).fillRect(x, y + 1, w, h - 4);
      bannersGfx.fillTriangle(x, y + h - 3, x + w, y + h - 3, x + w / 2, y + h + 4);
      bannersGfx.lineStyle(1.5, trimColor, 0.9).strokeRect(x, y + 1, w, h - 4);
      bannersGfx.fillStyle(trimColor, 0.85).fillRect(x + w / 2 - 1, y + 6, 2, 8);
    }
  }

  private drawCarpet(): void {
    const carpet = this.add.graphics().setDepth(0.2);
    const x = 18 * TILE_SIZE;
    const y = 2 * TILE_SIZE;
    const width = 4 * TILE_SIZE;
    const height = 22 * TILE_SIZE;

    carpet.fillStyle(0x161620, 0.45).fillRect(x + 3, y + 4, width, height);
    carpet.fillStyle(0x52202e, 1).fillRect(x, y, width, height);
    carpet.lineStyle(3, 0xb88b4a, 0.95).strokeRect(x + 5, y + 5, width - 10, height - 10);
    carpet.lineStyle(1, 0x7c3446, 0.9).strokeRect(x + 10, y + 10, width - 20, height - 20);

    for (let row = 0; row < 20; row += 1) {
      const ry = y + row * TILE_SIZE + 14;
      carpet.fillStyle(0x27151d, 0.38).fillRect(x + 11, ry + 3, width - 22, 4);
      carpet.fillStyle(row % 2 === 0 ? 0xa66b46 : 0x7a3b4e, 0.72);
      carpet.fillRect(x + 16, ry, width - 32, 2);
      carpet.fillStyle(0xd4ab62, 0.45).fillRect(x + width / 2 - 2, ry - 1, 4, 4);
    }

    // Center royal medallion
    const cx = x + width / 2;
    const cy = y + height / 2;
    carpet.lineStyle(2, 0xd4ab62, 0.85).strokeCircle(cx, cy, 18);
    carpet.lineStyle(1, 0x9c6e38, 0.75).strokeCircle(cx, cy, 12);
    carpet.fillStyle(0xc89f54, 0.75).fillCircle(cx, cy, 4);
  }

  private drawDais(): void {
    const dais = this.add.graphics().setDepth(0.4);
    const x = 17 * TILE_SIZE;
    const y = 2 * TILE_SIZE;
    const w = 6 * TILE_SIZE;
    const h = 2 * TILE_SIZE;

    // Lower step + main dais platform
    dais.fillStyle(0x14141c, 0.65).fillRect(x - 4, y + h - 2, w + 8, 8);
    dais.fillStyle(0x1b1b25, 1).fillRect(x, y, w, h);
    dais.lineStyle(2, 0x9c8b78, 0.85).strokeRect(x + 3, y + 3, w - 6, h - 6);
    dais.fillStyle(0x7c623a, 1).fillRect(x + 2 * TILE_SIZE, y + 10, 2 * TILE_SIZE, 34);
    dais.fillStyle(0x52222f, 1).fillRect(x + 2 * TILE_SIZE + 7, y + 17, 50, 29);
    dais.lineStyle(1.5, 0xc8a96e, 0.9).strokeRect(x + 2 * TILE_SIZE + 7, y + 17, 50, 29);
    dais.fillStyle(0xd4b46a, 1).fillRect(x + 2 * TILE_SIZE + 22, y + 5, 18, 8);
  }

  private drawFurniture(): void {
    const furniture = this.add.graphics().setDepth(0.5);
    const tables = [
      { x: 10, y: 15 },
      { x: 29, y: 15 },
      { x: 13, y: 20 },
      { x: 31, y: 20 },
    ];

    for (const table of tables) {
      const x = table.x * TILE_SIZE;
      const y = table.y * TILE_SIZE;
      furniture.fillStyle(0x101116, 0.48).fillEllipse(x + 29, y + 34, 58, 16);
      furniture.fillStyle(0x151319, 0.55).fillRect(x + 3, y + 8, 58, 34);
      furniture.fillStyle(0x3b281c, 1).fillRect(x + 4, y + 28, 6, 8);
      furniture.fillStyle(0x3b281c, 1).fillRect(x + 48, y + 28, 6, 8);
      furniture.fillStyle(0x6b4b35, 1).fillRect(x, y, 58, 30);
      furniture.fillStyle(0x835d42, 1).fillRect(x + 2, y + 2, 54, 5);
      furniture.lineStyle(1.5, 0xa88056, 0.85).strokeRect(x + 3, y + 3, 52, 24);
    }

    const benches = [
      { x: 14 * TILE_SIZE, y: 13 * TILE_SIZE },
      { x: 25 * TILE_SIZE, y: 13 * TILE_SIZE },
    ];
    for (const bench of benches) {
      furniture.fillStyle(0x14151d, 0.55).fillRect(bench.x + 2, bench.y + 5, 2 * TILE_SIZE, TILE_SIZE - 2);
      furniture.fillStyle(0x7c6143, 1).fillRect(bench.x + 5, bench.y + 5, 54, 20);
      furniture.lineStyle(1, 0xa88a60, 0.75).strokeRect(bench.x + 6, bench.y + 6, 52, 18);
    }
  }

  private drawTorches(): void {
    this.torches = [];
    const positions = [
      [8, 8], [16, 8], [24, 8], [32, 8],
      [8, 17], [16, 17], [24, 17], [32, 17],
      [3, 3], [36, 3], [3, 24], [36, 24],
    ];

    positions.forEach(([column, row], idx) => {
      const x = column * TILE_SIZE + TILE_SIZE / 2;
      const y = row * TILE_SIZE + TILE_SIZE / 2;

      const outerGlow = this.add.circle(x, y, 36, 0xe8993a, 0.11).setDepth(2.7);
      const innerGlow = this.add.circle(x, y, 16, 0xffcf78, 0.2).setDepth(2.8);
      const bracket = this.add.rectangle(x, y + 3, 8, 3, 0x3a3b47).setDepth(3);
      bracket.setStrokeStyle(1, 0x1a1a22);
      this.add.rectangle(x, y, 4, 8, 0xc97b32).setDepth(3);
      const flame = this.add.rectangle(x, y - 5, 5, 6, 0xffe8a3).setDepth(3.1);

      this.torches.push({ outerGlow, innerGlow, flame, phase: idx * 0.9 });
    });
  }

  private createQueen(): void {
    QueenSprite.ensureFallbackTexture(this);
    this.queen = new QueenSprite(
      this,
      20 * TILE_SIZE,
      15 * TILE_SIZE,
    );
  }
}