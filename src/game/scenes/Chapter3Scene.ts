
import Phaser from 'phaser';
import { AudioManager } from '../../systems/AudioManager';
import { SaveManager, type GameSave } from '../../systems/SaveManager';
import { ChapterHeader } from '../../ui/ChapterHeader';
import { HudControlsBar } from '../../ui/HudControlsBar';
import { MobileControls } from '../../ui/MobileControls';
import { PauseMenu } from '../../ui/PauseMenu';
import { CHRONICLE_THEME, drawChronicleFrame } from '../../ui/theme';
import { KnightSprite } from '../../entities/KnightSprite';

type QuestStatus = 'locked' | 'active' | 'completed';

interface Quest {
  id: string;
  title: string;
  description: string;
  objective: string;
  status: QuestStatus;
  optional: boolean;
}

interface Character {
  id: string;
  name: string;
  x: number;
  y: number;
  color: number;
  role: string;
  portrait: PortraitKey;
  sprite: Phaser.GameObjects.Container;
  marker: Phaser.GameObjects.Text;
  interact: () => void;
}

interface WorldPickup {
  id: 'bread-basket' | 'borin-hammer';
  label: string;
  x: number;
  y: number;
  collected: boolean;
  unlocked: boolean;
  container: Phaser.GameObjects.Container;
  onCollect: () => void;
}

interface PatrolGuard {
  container: Phaser.GameObjects.Container;
  alertRing: Phaser.GameObjects.Arc;
  lastWarnTime: number;
}

type PortraitKey =
  | 'knight'
  | 'commander'
  | 'royal-guard'
  | 'traveler'
  | 'object';

export class Chapter3Scene extends Phaser.Scene {
  private readonly TILE = 32;
  private readonly MAP_WIDTH = 40;
  private readonly MAP_HEIGHT = 28;
  private readonly speed = 175;

  private player!: KnightSprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<
    'W' | 'A' | 'S' | 'D' | 'Z' | 'Q' | 'E' | 'J' | 'P',
    Phaser.Input.Keyboard.Key
  >;

  private pauseMenu!: PauseMenu;
  private mobileControls!: MobileControls;
  private hudControlsBar!: HudControlsBar;

  private characters: Character[] = [];
  private pickups: WorldPickup[] = [];
  private guards: PatrolGuard[] = [];

  private obstacles: Phaser.Physics.Arcade.StaticGroup | null = null;
  private sewerGateBar?: Phaser.GameObjects.Graphics;
  private palaceGateGlow?: Phaser.GameObjects.Rectangle;

  private embers: Phaser.GameObjects.Arc[] = [];

  private dialogueBox!: Phaser.GameObjects.Container;
  private dialoguePortrait!: Phaser.GameObjects.Image;
  private dialogueText!: Phaser.GameObjects.Text;
  private speakerText!: Phaser.GameObjects.Text;
  private dialogueBackBtn!: Phaser.GameObjects.Text;
  private dialogueSkipBtn!: Phaser.GameObjects.Text;

  private dialogueLines: string[] = [];
  private dialogueIndex = 0;
  private dialogueCallback?: () => void;
  private dialogueOpen = false;

  private questPanel!: Phaser.GameObjects.Container;
  private journalOpen = false;

  private objectiveBox!: Phaser.GameObjects.Container;
  private objectiveText!: Phaser.GameObjects.Text;
  private interactionBox!: Phaser.GameObjects.Container;
  private interactionText!: Phaser.GameObjects.Text;

  private quests: Quest[] = [];
  private nearestTarget: { label: string; interact: () => void } | null = null;

  private lastFootstepTime = 0;
  private lastSaveTime = 0;
  private continueSave?: GameSave;

  private state = {
    enteredCity: false,
    metGarrick: false,
    sewerGuardCleared: false,

    rescuedAlden: false,
    rescuedTomas: false,
    rescuedSeris: false,

    resistanceOrganized: false,

    breadFound: false,
    breadDelivered: false,
    hammerRequested: false,
    blacksmithHelped: false,
    soldierConvinced: false,
    messengerFound: false,

    emblemMarket: false,
    emblemForge: false,
    emblemPlaza: false,

    palaceUnlocked: false,
    palaceEntered: false,
    discoveredStarfall: false,
    crownMissing: false,

    chapterCompleted: false,
  };

  private currentObjective = 'Find Captain Garrick at the Grand Tavern.';

  constructor() {
    super({ key: 'Chapter3Scene' });
  }

  init(data?: { continueSave?: GameSave }): void {
    this.continueSave = data?.continueSave;

    this.characters = [];
    this.pickups = [];
    this.guards = [];
    this.embers = [];

    this.dialogueOpen = false;
    this.journalOpen = false;
    this.nearestTarget = null;

    this.lastFootstepTime = 0;
    this.lastSaveTime = 0;
  }

  preload(): void {
    const SS = { frameWidth: 160, frameHeight: 192 };

    this.load.spritesheet(
      'portrait-knight',
      'assets/portraits/knight.png',
      SS,
    );

    this.load.image(
      'portrait-commander',
      'assets/images/menu/thetraitor.jpg',
    );

    this.load.image(
      'portrait-traveler',
      'assets/images/menu/theForestTraveler.jpg',
    );

    this.load.spritesheet(
      'portrait-royal-guard',
      'assets/portraits/portrait-royal-guard.png',
      SS,
    );

    this.load.spritesheet(
      'portrait-object',
      'assets/portraits/portrait-object.png',
      SS,
    );
  }

  create(): void {
    const worldW = this.MAP_WIDTH * this.TILE;
    const worldH = this.MAP_HEIGHT * this.TILE;

    this.physics.world.setBounds(0, 0, worldW, worldH);

    AudioManager.forGame(this.game).playMusic(this, 'city');

    this.createBackground();
    this.createDistricts();
    this.createBuildings();
    this.createDecorations();
    this.createObstacles();

    this.createPlayer();
    this.createCharacters();
    this.createPickups();
    this.createGuards();

    this.createQuests();
    this.createDialogueUI();
    this.createHUD();
    this.createJournal();

    new ChapterHeader(this, 3);

    this.pauseMenu = new PauseMenu(this);
    this.mobileControls = new MobileControls(this);

    this.hudControlsBar = new HudControlsBar(this, {
      onJournal: () => {
        if (this.dialogueOpen || this.pauseMenu.isOpen) return;
        this.toggleJournal();
      },
      onPause: () => {
        if (this.dialogueOpen || this.journalOpen) return;
        this.pauseMenu.toggle();
      },
    });

    this.setupControls();
    this.setupCamera();
    this.updateHUD();

    this.cameras.main.fadeIn(400, 10, 8, 12);

    if (
      this.continueSave?.scene === 'Chapter3Scene' &&
      this.continueSave.player
    ) {
      this.player.setPosition(
        this.continueSave.player.x,
        this.continueSave.player.y,
      );

      this.state.enteredCity = true;
    } else {
      this.persistSave();

      this.showDialogue(
        'Narrator',
        'object',
        [
          'AURELION — THE OCCUPIED CAPITAL',
          'The once-great city of Aurelion is now under the control of the Ashen Order.',
          'Black banners hang from every tower. Soldiers patrol the scorched streets.',
          'Rayen: This is where it happened... This is where the kingdom fell.',
          'Rayen: I need to find Captain Garrick at the Grand Tavern in the northeast.',
        ],
        () => {
          this.state.enteredCity = true;
          this.activateQuest('main_gate');
          this.setObjective('Find Captain Garrick at the Grand Tavern.');
        },
      );
    }

    this.scale.on(
      Phaser.Scale.Events.RESIZE,
      this.handleResize,
      this,
    );

    this.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      this.cleanup,
      this,
    );
  }

  // ==================================================
  // MAP VISUALS
  // ==================================================

  private createBackground(): void {
    const width = this.MAP_WIDTH * this.TILE;
    const height = this.MAP_HEIGHT * this.TILE;

    this.add.rectangle(
      width / 2,
      height / 2,
      width,
      height,
      0x392a25,
    ).setDepth(0);

    const ground = this.add.graphics().setDepth(0.1);

    // Organic ground texture.
    for (let i = 0; i < 850; i++) {
      const x = Phaser.Math.Between(8, width - 8);
      const y = Phaser.Math.Between(8, height - 8);
      const radius = Phaser.Math.Between(2, 8);

      const tones = [
        0x574034,
        0x4a352c,
        0x30231f,
        0x654b3a,
        0x45342c,
        0x211b1a,
      ];

      ground.fillStyle(
        Phaser.Utils.Array.GetRandom(tones),
        Phaser.Math.FloatBetween(0.12, 0.3),
      );

      ground.fillEllipse(
        x,
        y,
        radius * 2,
        radius * Phaser.Math.FloatBetween(0.5, 1.2),
      );
    }

    // Grass and moss patches.
    for (let i = 0; i < 180; i++) {
      const x = Phaser.Math.Between(20, width - 20);
      const y = Phaser.Math.Between(20, height - 20);

      ground.fillStyle(0x52603a, 0.13);
      ground.fillEllipse(x, y, 15, 7);
    }

    // Irregular dirt road network.
    this.drawRoad(640, 510, 180, 780);
    this.drawRoad(100, 450, 1080, 120);
    this.drawRoad(180, 250, 100, 430);
    this.drawRoad(1015, 250, 105, 450);

    // Smaller connecting paths.
    this.drawRoad(640, 285, 310, 65);
    this.drawRoad(640, 700, 290, 70);
    this.drawRoad(280, 450, 180, 75);
    this.drawRoad(880, 450, 170, 75);

    // Natural road texture.
    const roadTexture = this.add.graphics().setDepth(0.22);

    for (let i = 0; i < 260; i++) {
      const x = Phaser.Math.Between(70, width - 70);
      const y = Phaser.Math.Between(100, height - 50);

      roadTexture.fillStyle(
        Phaser.Math.RND.pick([
          0x967057,
          0x765442,
          0x5c4134,
          0xb18a68,
        ]),
        0.12,
      );

      roadTexture.fillEllipse(
        x,
        y,
        Phaser.Math.Between(5, 20),
        Phaser.Math.Between(3, 10),
      );
    }

    // Cobblestone paving around the palace plaza.
    this.drawCobblestoneArea(640, 295, 340, 165);

    // Cobblestone details along the main avenue.
    this.drawCobblestoneArea(640, 500, 150, 500);

    // Atmospheric vignette.
    this.add.rectangle(
      width / 2,
      height / 2,
      width,
      height,
      0x160b10,
      0.25,
    ).setDepth(0.35);

    // Darkened perimeter.
    const edges = this.add.graphics().setDepth(0.36);

    edges.fillStyle(0x100c0d, 0.42);
    edges.fillRect(0, 0, width, 14);
    edges.fillRect(0, height - 14, width, 14);
    edges.fillRect(0, 0, 14, height);
    edges.fillRect(width - 14, 0, 14, height);
  }

  private drawRoad(
    centerX: number,
    centerY: number,
    roadWidth: number,
    roadHeight: number,
  ): void {
    const g = this.add.graphics().setDepth(0.18);

    // Soft road shadow.
    g.fillStyle(0x17100f, 0.42);
    g.fillEllipse(
      centerX,
      centerY + 5,
      roadWidth + 25,
      roadHeight + 20,
    );

    // Main road surface.
    g.fillStyle(0x73513f, 0.96);
    g.fillEllipse(centerX, centerY, roadWidth, roadHeight);

    // Lighter road center.
    g.fillStyle(0x927057, 0.22);
    g.fillEllipse(
      centerX,
      centerY,
      roadWidth * 0.82,
      roadHeight * 0.82,
    );

    // Irregular stones and dirt.
    for (let i = 0; i < 90; i++) {
      const x = Phaser.Math.Between(
        centerX - roadWidth / 2,
        centerX + roadWidth / 2,
      );

      const y = Phaser.Math.Between(
        centerY - roadHeight / 2,
        centerY + roadHeight / 2,
      );

      g.fillStyle(
        Phaser.Utils.Array.GetRandom([
          0x49352c,
          0x9a765a,
          0x604638,
          0x3f302a,
        ]),
        Phaser.Math.FloatBetween(0.12, 0.3),
      );

      g.fillEllipse(
        x,
        y,
        Phaser.Math.Between(5, 15),
        Phaser.Math.Between(3, 9),
      );
    }
  }

  private drawCobblestoneArea(
    centerX: number,
    centerY: number,
    areaWidth: number,
    areaHeight: number,
  ): void {
    const g = this.add.graphics().setDepth(0.25);

    for (
      let y = centerY - areaHeight / 2 + 9;
      y < centerY + areaHeight / 2;
      y += 18
    ) {
      for (
        let x = centerX - areaWidth / 2 + 9;
        x < centerX + areaWidth / 2;
        x += 23
      ) {
        const offset = Math.floor(y / 18) % 2 === 0 ? 0 : 11;
        const px = x + offset;

        g.fillStyle(0x211a18, 0.5);
        g.fillEllipse(px + 2, y + 2, 21, 13);

        g.fillStyle(
          Phaser.Utils.Array.GetRandom([
            0x827064,
            0x71635a,
            0x65564d,
            0x99816b,
          ]),
          0.85,
        );

        g.fillEllipse(
          px,
          y,
          Phaser.Math.Between(17, 21),
          Phaser.Math.Between(10, 14),
        );

        g.lineStyle(1, 0xc0a58a, 0.16);
        g.lineBetween(px - 5, y - 3, px + 4, y - 3);
      }
    }
  }

  private createDistricts(): void {
    // Palace grounds.
    this.drawDistrict(640, 95, 440, 150, 0x454044, 0x171316);
    this.add.text(640, 34, 'ROYAL PALACE', this.titleStyle(22))
      .setOrigin(0.5)
      .setDepth(5);

    // Palace gate.
    this.palaceGateGlow = this.add.rectangle(
      640,
      178,
      92,
      30,
      0x241719,
    )
      .setStrokeStyle(3, 0xb88f4a)
      .setDepth(5);

    this.drawStoneArch(640, 173, 108, 54);

    // Royal Plaza.
    this.drawDistrict(640, 295, 340, 165, 0x766253, 0x34261e);

    this.add.text(640, 232, 'ROYAL PLAZA', this.labelStyle(14))
      .setOrigin(0.5)
      .setDepth(5);

    // Central gallows.
    const gallows = this.add.graphics().setDepth(5);

    gallows.fillStyle(0x17100d, 0.55);
    gallows.fillEllipse(640, 326, 115, 23);

    gallows.fillStyle(0x37261b, 1);
    gallows.fillRect(600, 285, 80, 42);

    gallows.lineStyle(3, 0x160f0c, 1);
    gallows.strokeRect(600, 285, 80, 42);

    gallows.fillStyle(0x493020, 1);
    gallows.fillRect(608, 250, 7, 38);
    gallows.fillRect(666, 250, 7, 38);
    gallows.fillRect(604, 248, 72, 7);

    gallows.lineStyle(2, 0xa38a68, 0.8);
    gallows.lineBetween(640, 255, 640, 273);

    // Old Market.
    this.drawDistrict(170, 285, 240, 195, 0x66503d, 0x291b14);

    this.add.text(170, 206, 'OLD MARKET', this.labelStyle(15))
      .setOrigin(0.5)
      .setDepth(5);

    // Market stall roofs.
    this.drawMarketStall(105, 285, 65, 45);
    this.drawMarketStall(220, 305, 65, 45);

    // Grand Tavern.
    this.drawDistrict(1020, 275, 270, 205, 0x654334, 0x281711);

    this.add.text(1020, 192, 'GRAND TAVERN', this.titleStyle(16))
      .setOrigin(0.5)
      .setDepth(5);

    this.drawTavernSign(1020, 242);

    // Blacksmith.
    this.drawDistrict(170, 630, 220, 160, 0x56453b, 0x241914);

    this.add.text(170, 566, 'BLACKSMITH', this.labelStyle(15))
      .setOrigin(0.5)
      .setDepth(5);

    this.drawForge(170, 640);

    // Sewer prison.
    this.drawDistrict(1020, 650, 270, 190, 0x35353b, 0x111115);

    this.add.text(1020, 570, 'SEWER PRISON', this.labelStyle(15))
      .setOrigin(0.5)
      .setDepth(5);

    this.drawSewerEntrance(1020, 650);

    this.sewerGateBar = this.add.graphics().setDepth(7);
    this.drawSewerBars(true);

    // Southern gate.
    this.drawStoneArch(640, 850, 130, 55);

    this.add.text(640, 862, 'SOUTHERN GATE', this.labelStyle(16))
      .setOrigin(0.5)
      .setDepth(6);
  }

  private drawDistrict(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
    borderColor: number,
  ): void {
    const g = this.add.graphics().setDepth(0.6);

    g.fillStyle(0x100b0a, 0.48);
    g.fillRoundedRect(
      x - width / 2 + 6,
      y - height / 2 + 8,
      width,
      height,
      12,
    );

    g.fillStyle(borderColor, 1);
    g.fillRoundedRect(
      x - width / 2,
      y - height / 2,
      width,
      height,
      12,
    );

    g.fillStyle(color, 1);
    g.fillRoundedRect(
      x - width / 2 + 5,
      y - height / 2 + 5,
      width - 10,
      height - 10,
      10,
    );

    g.lineStyle(2, 0xb49a78, 0.28);
    g.strokeRoundedRect(
      x - width / 2 + 8,
      y - height / 2 + 8,
      width - 16,
      height - 16,
      8,
    );

    // Small stones around the district border.
    for (let i = 0; i < 24; i++) {
      const px = x - width / 2 + 12 + i * (width - 24) / 24;

      g.fillStyle(0x29201c, 0.4);
      g.fillEllipse(px, y - height / 2 + 5, 12, 6);
      g.fillEllipse(px, y + height / 2 - 5, 12, 6);
    }
  }

  private drawStoneArch(
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const g = this.add.graphics().setDepth(5);

    g.fillStyle(0x151112, 0.7);
    g.fillEllipse(x, y + 10, width + 18, 28);

    g.fillStyle(0x57483e, 1);
    g.fillRoundedRect(
      x - width / 2,
      y - height / 2,
      width,
      height,
      16,
    );

    g.fillStyle(0x1c1515, 1);
    g.fillRoundedRect(
      x - width / 2 + 15,
      y - height / 2 + 14,
      width - 30,
      height - 14,
      12,
    );

    g.lineStyle(3, 0xa88c62, 0.7);
    g.strokeRoundedRect(
      x - width / 2 + 4,
      y - height / 2 + 4,
      width - 8,
      height - 8,
      14,
    );
  }

  private drawMarketStall(
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const g = this.add.graphics().setDepth(4);

    g.fillStyle(0x130d0a, 0.45);
    g.fillEllipse(x, y + 27, width + 18, 15);

    g.fillStyle(0x4a2d20, 1);
    g.fillRect(x - 3, y - 5, 5, height);
    g.fillRect(x + width - 2, y - 5, 5, height);

    g.fillStyle(0x8c382d, 1);
    g.fillTriangle(
      x - 10, y - height / 2,
      x + width / 2, y - height / 2 - 17,
      x + width + 10, y - height / 2,
    );

    g.fillStyle(0xb58a5a, 1);
    g.fillRect(x - 9, y - height / 2, width + 18, 6);

    g.fillStyle(0x493021, 1);
    g.fillRect(x - 4, y + 7, width + 8, 8);
  }

  private drawTavernSign(x: number, y: number): void {
    const g = this.add.graphics().setDepth(6);

    g.fillStyle(0x342017, 1);
    g.fillRect(x - 4, y - 5, 8, 34);

    g.fillStyle(0x81522f, 1);
    g.fillRoundedRect(x - 28, y - 13, 56, 25, 5);

    g.lineStyle(2, 0xd1a45f, 1);
    g.strokeRoundedRect(x - 28, y - 13, 56, 25, 5);

    this.add.text(x, y, 'TAVERN', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '9px',
      color: '#f4d9a1',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(7);
  }

  private drawForge(x: number, y: number): void {
    const g = this.add.graphics().setDepth(4);

    g.fillStyle(0x1d1512, 0.9);
    g.fillEllipse(x, y + 20, 90, 25);

    g.fillStyle(0x29201d, 1);
    g.fillRoundedRect(x - 34, y - 13, 68, 45, 8);

    g.fillStyle(0x171211, 1);
    g.fillEllipse(x, y + 3, 42, 22);

    g.fillStyle(0xf07832, 0.85);
    g.fillEllipse(x, y + 2, 25, 12);

    g.fillStyle(0xffc05c, 0.8);
    g.fillEllipse(x, y + 2, 12, 7);

    g.lineStyle(3, 0x60452f, 1);
    g.lineBetween(x - 38, y - 16, x + 38, y - 16);
  }

  private drawSewerEntrance(x: number, y: number): void {
    const g = this.add.graphics().setDepth(5);

    g.fillStyle(0x161719, 1);
    g.fillRoundedRect(x - 80, y - 45, 160, 90, 30);

    g.lineStyle(5, 0x68666b, 1);
    g.strokeRoundedRect(x - 80, y - 45, 160, 90, 30);

    g.fillStyle(0x080a0d, 1);
    g.fillEllipse(x, y, 115, 55);

    g.lineStyle(2, 0x86838b, 0.65);
    g.strokeEllipse(x, y, 115, 55);
  }

  private drawSewerBars(locked: boolean): void {
    if (!this.sewerGateBar) return;

    this.sewerGateBar.clear();

    if (!locked) return;

    this.sewerGateBar.lineStyle(3, 0x858b96, 0.95);

    for (let x = 935; x <= 1105; x += 14) {
      this.sewerGateBar.lineBetween(x, 654, x, 668);
    }

    this.sewerGateBar.lineStyle(2, 0x3b3e47, 1);
    this.sewerGateBar.lineBetween(930, 660, 1110, 660);
  }

  private createBuildings(): void {
    const buildings = [
      { x: 70, y: 90, width: 185, height: 135, roof: 0x39251e },
      { x: 315, y: 90, width: 120, height: 135, roof: 0x493029 },
      { x: 945, y: 90, width: 145, height: 135, roof: 0x39251e },
      { x: 1190, y: 95, width: 155, height: 145, roof: 0x35231e },
      { x: 75, y: 465, width: 125, height: 135, roof: 0x493029 },
      { x: 390, y: 650, width: 140, height: 145, roof: 0x493029 },
      { x: 840, y: 650, width: 115, height: 135, roof: 0x39251e },
      { x: 1195, y: 700, width: 145, height: 170, roof: 0x35231e },
      { x: 350, y: 810, width: 130, height: 90, roof: 0x493029 },
      { x: 895, y: 820, width: 120, height: 85, roof: 0x39251e },
    ];

    buildings.forEach((b) => {
      this.drawDetailedBuilding(
        b.x,
        b.y,
        b.width,
        b.height,
        b.roof,
      );
    });
  }

  private drawDetailedBuilding(
    x: number,
    y: number,
    width: number,
    height: number,
    roofColor: number,
  ): void {
    const g = this.add.graphics().setDepth(2);

    // Building shadow.
    g.fillStyle(0x0b0808, 0.52);
    g.fillRoundedRect(
      x - width / 2 + 7,
      y - height / 2 + 12,
      width,
      height,
      8,
    );

    // Stone walls.
    g.fillStyle(0x4c4038, 1);
    g.fillRoundedRect(
      x - width / 2,
      y - height / 2,
      width,
      height,
      8,
    );

    g.lineStyle(3, 0x211917, 1);
    g.strokeRoundedRect(
      x - width / 2,
      y - height / 2,
      width,
      height,
      8,
    );

    // Wall texture.
    for (let row = 0; row < Math.floor(height / 18); row++) {
      for (let col = 0; col < Math.floor(width / 25); col++) {
        const bx = x - width / 2 + 12 + col * 25;
        const by = y - height / 2 + 12 + row * 18;

        g.lineStyle(1, 0x211a17, 0.35);
        g.lineBetween(bx, by, bx + 18, by);

        g.lineStyle(1, 0xb4a08b, 0.16);
        g.lineBetween(bx + 2, by + 2, bx + 15, by + 2);
      }
    }

    // Roof body.
    g.fillStyle(roofColor, 1);
    g.fillTriangle(
      x - width / 2 - 12,
      y - height / 2 + 15,
      x,
      y - height / 2 - 24,
      x + width / 2 + 12,
      y - height / 2 + 15,
    );

    g.fillStyle(0x1c1412, 0.5);
    g.fillTriangle(
      x - width / 2 - 12,
      y - height / 2 + 15,
      x,
      y - height / 2 - 24,
      x,
      y - height / 2 + 15,
    );

    // Roof outline.
    g.lineStyle(3, 0x211411, 1);
    g.lineBetween(
      x - width / 2 - 12,
      y - height / 2 + 15,
      x,
      y - height / 2 - 24,
    );
    g.lineBetween(
      x,
      y - height / 2 - 24,
      x + width / 2 + 12,
      y - height / 2 + 15,
    );

    // Roof tiles.
    for (let row = 0; row < 4; row++) {
      const yy = y - height / 2 - 12 + row * 9;
      const half = (row + 1) * (width / 9);

      g.lineStyle(1, 0xc29a72, 0.2);
      g.lineBetween(x - half, yy, x + half, yy);
    }

    // Timber beams.
    g.lineStyle(5, 0x211511, 1);
    g.lineBetween(
      x - width / 2 + 9,
      y - height / 2 + 23,
      x - width / 2 + 9,
      y + height / 2 - 5,
    );
    g.lineBetween(
      x + width / 2 - 9,
      y - height / 2 + 23,
      x + width / 2 - 9,
      y + height / 2 - 5,
    );

    g.lineStyle(4, 0x251711, 1);
    g.lineBetween(
      x - width / 2 + 9,
      y + height / 2 - 9,
      x + width / 2 - 9,
      y + height / 2 - 9,
    );

    // Windows.
    this.drawWindow(
      x - width * 0.22,
      y + height * 0.12,
    );

    this.drawWindow(
      x + width * 0.22,
      y + height * 0.12,
    );

    // Door.
    g.fillStyle(0x23150f, 1);
    g.fillRoundedRect(
      x - 12,
      y + height / 2 - 38,
      24,
      38,
      { tl: 10, tr: 10, bl: 0, br: 0 },
    );

    g.lineStyle(2, 0x91643c, 1);
    g.strokeRoundedRect(
      x - 12,
      y + height / 2 - 38,
      24,
      38,
      { tl: 10, tr: 10, bl: 0, br: 0 },
    );

    g.fillStyle(0xd3a45c, 1);
    g.fillCircle(x + 6, y + height / 2 - 18, 2);
  }

  private drawWindow(x: number, y: number): void {
    const g = this.add.graphics().setDepth(2.3);

    g.fillStyle(0x17100d, 1);
    g.fillRoundedRect(x - 9, y - 12, 18, 25, 4);

    g.fillStyle(0xe8a44e, 0.9);
    g.fillRoundedRect(x - 6, y - 9, 12, 19, 3);

    g.fillStyle(0xffd27b, 0.22);
    g.fillEllipse(x, y, 25, 32);

    g.lineStyle(2, 0x241711, 1);
    g.lineBetween(x, y - 9, x, y + 9);
    g.lineBetween(x - 6, y, x + 6, y);
  }

  private createDecorations(): void {
    // Ashen Order banners.
    const bannerPositions = [
      [475, 170],
      [805, 170],
      [460, 385],
      [820, 385],
      [525, 695],
      [755, 695],
    ];

    bannerPositions.forEach(([x, y]) => {
      const g = this.add.graphics().setDepth(3);

      g.fillStyle(0x171011, 1);
      g.fillRect(x - 2, y - 29, 4, 60);

      g.fillStyle(0x161316, 1);
      g.fillPoints([
        new Phaser.Math.Vector2(x - 13, y - 22),
        new Phaser.Math.Vector2(x + 13, y - 22),
        new Phaser.Math.Vector2(x + 12, y + 15),
        new Phaser.Math.Vector2(x, y + 8),
        new Phaser.Math.Vector2(x - 12, y + 15),
      ], true);

      g.fillStyle(0x7b202a, 1);
      g.fillPoints([
        new Phaser.Math.Vector2(x - 9, y - 17),
        new Phaser.Math.Vector2(x + 9, y - 17),
        new Phaser.Math.Vector2(x + 8, y + 9),
        new Phaser.Math.Vector2(x, y + 4),
        new Phaser.Math.Vector2(x - 8, y + 9),
      ], true);

      this.add.text(x, y - 5, '✦', {
        fontSize: '14px',
        color: '#d8ad68',
      }).setOrigin(0.5).setDepth(3.2);
    });

    // Flickering street torches.
    const torches = [
      [430, 260],
      [850, 260],
      [430, 550],
      [850, 550],
      [920, 445],
      [1115, 445],
      [250, 380],
      [250, 535],
    ];

    torches.forEach(([x, y]) => {
      const g = this.add.graphics().setDepth(3);

      g.fillStyle(0x25150e, 1);
      g.fillRoundedRect(x - 4, y - 4, 8, 28, 3);

      g.fillStyle(0x795032, 1);
      g.fillCircle(x, y - 5, 6);

      const glow = this.add.circle(
        x,
        y - 18,
        28,
        0xd96828,
        0.12,
      ).setDepth(2.9);

      const flame = this.add.ellipse(
        x,
        y - 18,
        10,
        15,
        0xff8238,
      ).setDepth(3.1);

      this.tweens.add({
        targets: [flame, glow],
        scale: { from: 0.85, to: 1.25 },
        alpha: { from: 0.6, to: 1 },
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
    });

    // Dead trees.
    const treeSpots = [
      [210, 85],
      [395, 55],
      [880, 55],
      [1070, 85],
      [55, 210],
      [45, 575],
      [1235, 250],
      [1235, 530],
    ];

    treeSpots.forEach(([x, y]) => {
      this.drawDeadTree(x, y);
    });

    // Rubble and scattered stones.
    const rubble = this.add.graphics().setDepth(0.45);

    for (let i = 0; i < 100; i++) {
      const x = Phaser.Math.Between(30, 1240);
      const y = Phaser.Math.Between(30, 860);

      rubble.fillStyle(
        Phaser.Utils.Array.GetRandom([
          0x27201d,
          0x5d5149,
          0x827363,
          0x352824,
        ]),
        Phaser.Math.FloatBetween(0.3, 0.7),
      );

      rubble.fillEllipse(
        x,
        y,
        Phaser.Math.Between(5, 17),
        Phaser.Math.Between(3, 9),
      );
    }

    // Barrels around the market.
    this.drawBarrel(80, 330);
    this.drawBarrel(240, 355);
    this.drawBarrel(300, 270);
    this.drawBarrel(940, 300);

    // Wooden crates.
    this.drawCrate(280, 325);
    this.drawCrate(1080, 315);
    this.drawCrate(1100, 690);

    // Floating embers.
    for (let i = 0; i < 28; i++) {
      const mote = this.add.circle(
        Phaser.Math.Between(20, this.MAP_WIDTH * this.TILE - 20),
        Phaser.Math.Between(20, this.MAP_HEIGHT * this.TILE - 20),
        Phaser.Math.Between(1, 2),
        i % 2 === 0 ? 0xe07a32 : 0xb83b3b,
        Phaser.Math.FloatBetween(0.2, 0.55),
      ).setDepth(40);

      this.embers.push(mote);

      this.tweens.add({
        targets: mote,
        alpha: { from: 0.15, to: 0.65 },
        duration: Phaser.Math.Between(900, 1800),
        yoyo: true,
        repeat: -1,
      });
    }
  }

  private drawDeadTree(x: number, y: number): void {
    const g = this.add.graphics().setDepth(2.4);

    g.fillStyle(0x100c0d, 0.5);
    g.fillEllipse(x, y + 17, 55, 18);

    g.lineStyle(9, 0x211817, 1);
    g.lineBetween(x, y + 12, x - 3, y - 28);

    g.lineStyle(6, 0x211817, 1);
    g.lineBetween(x - 2, y - 10, x - 22, y - 29);
    g.lineBetween(x - 5, y - 18, x - 16, y - 43);
    g.lineBetween(x - 2, y - 9, x + 20, y - 31);
    g.lineBetween(x + 9, y - 21, x + 22, y - 43);

    g.lineStyle(3, 0x49352a, 0.8);
    g.lineBetween(x - 2, y + 3, x - 4, y - 25);
    g.lineBetween(x - 5, y - 15, x - 18, y - 29);
    g.lineBetween(x + 4, y - 12, x + 18, y - 30);
  }

  private drawBarrel(x: number, y: number): void {
    const g = this.add.graphics().setDepth(4);

    g.fillStyle(0x1a100d, 0.45);
    g.fillEllipse(x, y + 12, 29, 10);

    g.fillStyle(0x70432b, 1);
    g.fillEllipse(x, y, 23, 29);

    g.fillStyle(0x8e5b37, 1);
    g.fillEllipse(x, y - 2, 18, 23);

    g.lineStyle(3, 0x362219, 1);
    g.strokeEllipse(x, y, 23, 29);
    g.lineBetween(x - 10, y - 7, x + 10, y - 7);
    g.lineBetween(x - 10, y + 7, x + 10, y + 7);
  }

  private drawCrate(x: number, y: number): void {
    const g = this.add.graphics().setDepth(4);

    g.fillStyle(0x17100c, 0.4);
    g.fillEllipse(x, y + 15, 35, 12);

    g.fillStyle(0x67402a, 1);
    g.fillRect(x - 15, y - 12, 30, 27);

    g.lineStyle(3, 0x332017, 1);
    g.strokeRect(x - 15, y - 12, 30, 27);

    g.lineStyle(2, 0xb07c4a, 0.65);
    g.lineBetween(x - 12, y - 9, x + 12, y + 11);
    g.lineBetween(x + 12, y - 9, x - 12, y + 11);
  }

  private createObstacles(): void {
    this.obstacles = this.physics.add.staticGroup();

    const walls = [
      { x: 430, y: 95, width: 32, height: 180 },
      { x: 850, y: 95, width: 32, height: 180 },
      { x: 65, y: 285, width: 32, height: 200 },
      { x: 275, y: 285, width: 32, height: 200 },
      { x: 880, y: 275, width: 32, height: 210 },
      { x: 1160, y: 275, width: 32, height: 210 },
      { x: 65, y: 630, width: 28, height: 160 },
      { x: 275, y: 630, width: 28, height: 160 },
      { x: 900, y: 650, width: 28, height: 190 },
      { x: 1140, y: 650, width: 28, height: 190 },
    ];

    walls.forEach((wall) => {
      const rect = this.add.rectangle(
        wall.x,
        wall.y,
        wall.width,
        wall.height,
        0x000000,
        0,
      );

      this.physics.add.existing(rect, true);
      this.obstacles!.add(rect);
    });
  }

  // ==================================================
  // PLAYER, NPCS, PICKUPS & GUARDS
  // ==================================================

  private createPlayer(): void {
    this.player = new KnightSprite(this, 640, 790);
    this.player.setDepth(20);

    if (this.obstacles) {
      this.physics.add.collider(this.player, this.obstacles);
    }
  }

  private createCharacters(): void {
    this.addCharacter('garrick', 'Captain Garrick', 1020, 330, 0x9b342d, 'Resistance leader', 'knight');
    this.addCharacter('alden', 'Ismail', 1080, 695, 0x8b9d72, 'Royal scout', 'traveler');
    this.addCharacter('tomas', 'Kazdar', 1020, 725, 0xa28b68, 'Blacksmith apprentice', 'traveler');
    this.addCharacter('seris', 'Yadh', 960, 695, 0x9167a8, 'Royal archivist', 'traveler');
    this.addCharacter('merchant', 'Mira', 170, 325, 0xc69a54, 'Market merchant', 'traveler');
    this.addCharacter('blacksmith', 'Borin', 170, 675, 0xb1a09b, 'Royal blacksmith', 'traveler');
    this.addCharacter('soldier', 'Edric', 775, 450, 0x8e3636, 'Ashen Order soldier', 'royal-guard');
    this.addCharacter('messenger', 'Lio', 550, 575, 0x8e9a76, 'Missing messenger', 'traveler');
    this.addCharacter('beggar', 'Old Mara', 350, 355, 0xa18c76, 'Starving citizen', 'traveler');
    this.addCharacter('odran', 'Lord Odran Vale', 640, 105, 0x24202b, 'Lord of the Ashen Order', 'commander');
    this.addCharacter('prisoner', 'Prison Guard', 1020, 618, 0x5c2424, 'Sewer prison guard', 'royal-guard');
  }

  private ensureNpcTexture(id: string, color: number): string {
    const key = `npc-${id}`;
    const frameW = 32;
    const frameH = 40;
    const frameCount = 2;

    if (!this.textures.exists(key)) {
      const art = this.make.graphics({ x: 0, y: 0 });
      for (let frame = 0; frame < frameCount; frame += 1) {
        const offsetX = frame * frameW;
        const bob = frame === 1 ? 1 : 0;
        const px = (x: number, y: number, w: number, h: number, col: number): void => {
          art.fillStyle(col, 1).fillRect(offsetX + x, y + bob, w, h);
        };

        // Ground shadow
        art.fillStyle(0x0c090b, 0.55).fillEllipse(offsetX + 16, 37, 19, 5);

        if (id === 'odran') {
          // Lord Odran Vale — dark obsidian armor, fur mantle, crimson Ankh crest
          px(6, 17, 20, 16, 0x141016);
          px(8, 18, 16, 13, 0x26161d);
          px(10, 30, 5, 6, 0x191a20);
          px(18, 30, 5, 6, 0x191a20);
          px(10, 17, 12, 13, 0x2d303b);
          px(11, 17, 9, 12, 0x4b4f5e);
          px(8, 16, 4, 6, 0x3b3f4d);
          px(20, 16, 4, 6, 0x3b3f4d);
          // Fur collar & fiery chest emblem
          px(10, 15, 12, 3, 0x766e73);
          px(15, 20, 3, 5, 0xd85a2a);
          px(14, 22, 5, 1, 0xe89a48);
          // Pale stern face & dark swept hair
          px(12, 8, 9, 8, 0xd4b299);
          px(13, 11, 2, 1, 0x1c1417);
          px(18, 11, 2, 1, 0x1c1417);
          px(10, 4, 13, 5, 0x241816);
          px(10, 8, 2, 6, 0x241816);
          px(21, 8, 2, 6, 0x241816);
        } else if (id === 'garrick') {
          // Captain Garrick — veteran steel & crimson captain armor, bearded
          px(7, 18, 18, 14, 0x45151e);
          px(10, 30, 5, 6, 0x242630);
          px(18, 30, 5, 6, 0x242630);
          px(10, 17, 12, 13, 0x4e5566);
          px(11, 17, 4, 12, 0x7b8499);
          px(8, 17, 4, 5, 0x61697c);
          px(20, 17, 4, 5, 0x4a5161);
          px(14, 19, 5, 8, 0x8f2432);
          px(10, 28, 12, 2, 0x38241d);
          px(15, 28, 3, 2, 0xd8b45c);
          // Face + beard + grey-streaked hair
          px(12, 8, 9, 8, 0xdfaf89);
          px(12, 13, 9, 3, 0x4d3a32);
          px(13, 10, 2, 1, 0x1e191c);
          px(18, 10, 2, 1, 0x1e191c);
          px(10, 5, 12, 4, 0x4d3a32);
          px(13, 5, 3, 2, 0x7d7674);
        } else if (id === 'soldier' || id === 'prisoner') {
          // Armored Ashen Order soldier / prison guard
          px(7, 18, 18, 14, id === 'prisoner' ? 0x291015 : 0x3b151c);
          px(10, 30, 5, 6, 0x1d1e24);
          px(18, 30, 5, 6, 0x1d1e24);
          px(10, 17, 12, 13, 0x343844);
          px(11, 17, 4, 12, 0x5c6273);
          px(14, 19, 4, 8, color);
          px(10, 7, 12, 9, 0x3e4250);
          px(11, 11, 10, 2, 0x14151a);
          px(13, 11, 2, 1, 0xe0b28c);
          px(17, 11, 2, 1, 0xe0b28c);
          px(24, 8, 2, 27, 0x462f21);
          px(23, 4, 4, 5, 0x9aa3b2);
        } else if (id === 'blacksmith') {
          // Borin — stout smith, leather apron, beard, hammer
          px(9, 30, 5, 6, 0x2a1f1a);
          px(18, 30, 5, 6, 0x2a1f1a);
          px(9, 17, 14, 13, 0x5e4a3f);
          px(11, 18, 10, 12, 0x3d281c); // leather apron
          px(8, 18, 3, 8, 0xd39d78);
          px(21, 18, 3, 8, 0xd39d78);
          px(12, 8, 9, 8, 0xd9a27c);
          px(11, 13, 11, 4, 0x5e3422); // thick beard
          px(13, 10, 2, 1, 0x211a18);
          px(18, 10, 2, 1, 0x211a18);
          px(10, 5, 12, 4, 0x5e3422);
          // Hammer in hand
          px(23, 21, 2, 8, 0x4b3222);
          px(21, 19, 6, 3, 0x7c8492);
        } else if (id === 'merchant' || id === 'beggar' || id === 'seris') {
          // Robed / dressed citizens & archivist
          const robeDark = id === 'seris' ? 0x56396b : id === 'merchant' ? 0x8f6b32 : 0x5c4d3e;
          const trimCol = id === 'seris' ? 0xd9b762 : id === 'merchant' ? 0xe5c887 : 0x877461;
          px(9, 18, 14, 17, robeDark);
          px(11, 18, 10, 15, color);
          px(14, 19, 4, 13, trimCol);
          px(12, 8, 8, 8, 0xe4b28a);
          px(13, 11, 2, 1, 0x221b1e);
          px(17, 11, 2, 1, 0x221b1e);
          if (id === 'beggar') {
            // Hood & walking staff
            px(10, 5, 12, 6, 0x4f4135);
            px(24, 14, 2, 22, 0x4d3524);
          } else {
            const hair = id === 'seris' ? 0x3b2a42 : 0x4f2e1f;
            px(10, 5, 12, 5, hair);
            px(10, 9, 2, 7, hair);
            px(20, 9, 2, 7, hair);
          }
        } else {
          // Scout / apprentice / messenger (alden, tomas, lio)
          px(10, 30, 5, 6, 0x28211b);
          px(18, 30, 5, 6, 0x28211b);
          px(8, 17, 16, 13, color);
          px(11, 18, 10, 11, 0x453528);
          px(10, 27, 12, 2, 0x2a1d16);
          if (id === 'messenger') {
            // Diagonal satchel strap
            px(11, 19, 3, 2, 0x7a5430);
            px(14, 21, 3, 2, 0x7a5430);
            px(17, 23, 3, 2, 0x7a5430);
          }
          px(12, 8, 8, 8, 0xe3b18a);
          px(13, 11, 2, 1, 0x211a1d);
          px(17, 11, 2, 1, 0x211a1d);
          if (id === 'alden') {
            // Scout hood
            px(10, 5, 12, 6, 0x435736);
          } else {
            px(11, 5, 10, 4, id === 'tomas' ? 0x5e3d28 : 0x3a281d);
          }
        }
      }
      art.generateTexture(key, frameW * frameCount, frameH);
      art.destroy();
    }

    const texture = this.textures.get(key);
    for (let frame = 0; frame < frameCount; frame += 1) {
      const name = String(frame);
      if (!texture.has(name)) {
        texture.add(name, 0, frame * frameW, 0, frameW, frameH);
      }
    }

    const animKey = `${key}-idle`;
    if (!this.anims.exists(animKey)) {
      this.anims.create({
        key: animKey,
        frames: [
          { key, frame: '0' },
          { key, frame: '1' },
        ],
        frameRate: 2.0,
        repeat: -1,
      });
    }

    return key;
  }

  private addCharacter(
    id: string,
    name: string,
    x: number,
    y: number,
    color: number,
    role: string,
    portrait: PortraitKey,
  ): void {
    const container = this.add.container(x, y);
    const texKey = this.ensureNpcTexture(id, color);

    const sprite = this.add.sprite(0, -2, texKey, '0');
    sprite.play(`${texKey}-idle`);

    const marker = this.add.text(0, -34, '!', {
      fontSize: '18px',
      color: '#e7c76e',
      fontStyle: 'bold',
      stroke: '#1b1514',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.tweens.add({
      targets: marker,
      y: -38,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const nameLabel = this.add.text(0, 26, name, {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '10px',
      color: '#f3e7ce',
      backgroundColor: '#191418d9',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5);

    container.add([
      sprite,
      marker,
      nameLabel,
    ]);

    container.setDepth(15);

    this.characters.push({
      id,
      name,
      x,
      y,
      color,
      role,
      portrait,
      sprite: container,
      marker,
      interact: () => this.interactWith(id),
    });
  }

  private createPickups(): void {
    const createPickupVisual = (
      id: WorldPickup['id'],
      label: string,
      x: number,
      y: number,
      iconColor: number,
      onCollect: () => void,
    ): void => {
      const container = this.add.container(x, y)
        .setDepth(14)
        .setVisible(false);

      const glow = this.add.circle(0, 0, 18, 0xe2b66b, 0.2);

      const box = this.add.rectangle(
        0, 0, 18, 14, iconColor,
      ).setStrokeStyle(2, 0xe8c97a);

      const tag = this.add.text(0, -22, label, {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '10px',
        color: '#f2d39a',
        backgroundColor: '#17141ad9',
        padding: { x: 4, y: 2 },
      }).setOrigin(0.5);

      this.tweens.add({
        targets: glow,
        scale: { from: 0.9, to: 1.25 },
        alpha: { from: 0.15, to: 0.35 },
        duration: 850,
        yoyo: true,
        repeat: -1,
      });

      container.add([glow, box, tag]);

      this.pickups.push({
        id,
        label,
        x,
        y,
        collected: false,
        unlocked: false,
        container,
        onCollect,
      });
    };

    createPickupVisual(
      'bread-basket',
      'Bakery Bread',
      115,
      250,
      0xc79248,
      () => {
        this.state.breadFound = true;

        AudioManager.forGame(this.game).playSfx(this, 'collect');

        this.showDialogue(
          'Narrator',
          'object',
          [
            'You recover a warm basket of bread hidden behind the abandoned bakery ovens.',
            'Take it to Old Mara near the western edge of the Old Market.',
          ],
          () => {
            this.setObjective('Deliver the bread to Old Mara.');
          },
        );
      },
    );

    createPickupVisual(
      'borin-hammer',
      "Borin's Hammer",
      510,
      260,
      0x8fa1b5,
      () => {
        this.state.blacksmithHelped = true;
        this.state.emblemForge = true;

        AudioManager.forGame(this.game).playSfx(this, 'collect');

        this.completeQuest('forge');

        this.showDialogue(
          'Narrator',
          'object',
          [
            'Inside the Ashen Order supply chest, you recover Borin’s Royal Hammer.',
            'Wrapped beside it is the Forge Emblem!',
          ],
          () => {
            this.checkEmblems();
          },
        );
      },
    );
  }

  private ensureAshenGuardTexture(): void {
    const key = 'ashen-guard';
    const frameW = 32;
    const frameH = 40;
    const frameCount = 4;

    if (!this.textures.exists(key)) {
      const art = this.make.graphics({ x: 0, y: 0 });
      for (let frame = 0; frame < frameCount; frame += 1) {
        const offsetX = frame * frameW;
        const bob = frame === 1 || frame === 3 ? -1 : frame === 2 ? 1 : 0;
        const leftStep = frame === 1 ? -1 : frame === 3 ? 1 : 0;
        const rightStep = -leftStep;
        const cloakSway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
        const px = (x: number, y: number, w: number, h: number, color: number): void => {
          art.fillStyle(color, 1).fillRect(offsetX + x, y + bob, w, h);
        };

        // Ground shadow
        art.fillStyle(0x0c090b, 0.58).fillEllipse(offsetX + 16, 37, 20, 5);

        // Boots & iron greaves
        px(10, 30 + leftStep, 5, 6, 0x1b1c22);
        px(18, 30 + rightStep, 5, 6, 0x1b1c22);
        px(11, 30 + leftStep, 2, 5, 0x525763);
        px(19, 30 + rightStep, 2, 5, 0x525763);
        px(9, 35 + leftStep, 7, 2, 0x111217);
        px(17, 35 + rightStep, 7, 2, 0x111217);

        // Dark crimson Ashen Order cloak
        px(6 + cloakSway, 17, 19, 15, 0x260d13);
        px(8 + cloakSway, 18, 15, 12, 0x4f1722);

        // Dark iron breastplate & pauldrons
        px(10, 17, 12, 13, 0x262933);
        px(11, 17, 9, 12, 0x454a59);
        px(11, 17, 3, 11, 0x737b8f);
        px(8, 17, 4, 6, 0x353945);
        px(20, 17, 4, 6, 0x2c303a);
        // Crimson tabard & ash emblem
        px(14, 19, 5, 10, 0x7a1d28);
        px(15, 21, 3, 4, 0xd49b52);
        // Leather belt
        px(10, 28, 12, 2, 0x2a1b17);
        px(15, 28, 3, 2, 0xb8924c);

        // Iron war-helm with visor slit & crimson plume
        px(10, 6, 12, 10, 0x333742);
        px(11, 6, 10, 9, 0x575d6e);
        px(11, 6, 3, 8, 0x878fa3);
        // Visor slit & faint amber glare
        px(11, 11, 10, 2, 0x121318);
        px(13, 11, 2, 1, 0xd46a38);
        px(17, 11, 2, 1, 0xd46a38);
        // Helm plume
        px(14, 2, 4, 4, 0x7a1d28);
        px(15, 1, 3, 3, 0xa82a38);

        // Halberd / spear held on right side
        px(24, 6, 2, 30, 0x3d281c);
        px(23, 2, 4, 6, 0x8e98a8);
        px(24, 1, 2, 5, 0xc8d0dc);
        px(21, 5, 3, 3, 0x6f7887);
      }
      art.generateTexture(key, frameW * frameCount, frameH);
      art.destroy();
    }

    const texture = this.textures.get(key);
    for (let frame = 0; frame < frameCount; frame += 1) {
      const name = String(frame);
      if (!texture.has(name)) {
        texture.add(name, 0, frame * frameW, 0, frameW, frameH);
      }
    }

    if (!this.anims.exists('ashen-guard-walk')) {
      this.anims.create({
        key: 'ashen-guard-walk',
        frames: [
          { key, frame: '1' },
          { key, frame: '0' },
          { key, frame: '3' },
          { key, frame: '2' },
        ],
        frameRate: 6.5,
        repeat: -1,
      });
    }
  }

  private createGuards(): void {
    this.ensureAshenGuardTexture();

    const guardCoords = [
      [485, 315],
      [795, 315],
      [485, 515],
      [795, 515],
      [640, 610],
      [1105, 505],
    ];

    guardCoords.forEach(([x, y], index) => {
      const container = this.add.container(x, y).setDepth(14);

      const alertRing = this.add.circle(
        0, 0, 32, 0xb83030, 0.08,
      ).setStrokeStyle(1, 0xb83030, 0.24);

      const sprite = this.add.sprite(0, -2, 'ashen-guard', '0');
      sprite.play('ashen-guard-walk');

      const badge = this.add.text(0, -34, '⚔', {
        fontSize: '12px',
        color: '#e0c1a1',
      }).setOrigin(0.5);

      container.add([alertRing, sprite, badge]);

      const deltaX = index % 2 === 0 ? 40 : -40;
      sprite.setFlipX(deltaX < 0);

      this.tweens.add({
        targets: container,
        x: x + deltaX,
        duration: 1800 + index * 200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        onYoyo: () => {
          sprite.setFlipX(deltaX > 0);
        },
        onRepeat: () => {
          sprite.setFlipX(deltaX < 0);
        },
      });

      this.guards.push({
        container,
        alertRing,
        lastWarnTime: 0,
      });
    });
  }

  // ==================================================
  // QUESTS
  // ==================================================

  private createQuests(): void {
    this.quests = [
      {
        id: 'main_gate',
        title: 'The Gates of Aurelion',
        description: 'Enter the occupied capital and evade enemy patrols.',
        objective: 'Find Captain Garrick at the Grand Tavern.',
        status: 'active',
        optional: false,
      },
      {
        id: 'garrick',
        title: 'A Familiar Face',
        description: 'Reconnect with the resistance leader.',
        objective: 'Speak with Captain Garrick.',
        status: 'locked',
        optional: false,
      },
      {
        id: 'sewers',
        title: 'Beneath the Streets',
        description: 'Break into the sewer prison and free Ismail, Kazdar, and Yadh.',
        objective: 'Rescue Ismail, Kazdar and Yadh.',
        status: 'locked',
        optional: false,
      },
      {
        id: 'resistance',
        title: 'The Resistance',
        description: 'Return to Garrick after freeing the prisoners.',
        objective: 'Return to Garrick after the rescue.',
        status: 'locked',
        optional: false,
      },
      {
        id: 'emblems',
        title: 'The Three Emblems',
        description: 'Recover the Market, Forge, and Plaza royal emblems.',
        objective: 'Find the Market, Forge and Plaza emblems.',
        status: 'locked',
        optional: false,
      },
      {
        id: 'palace',
        title: "The Traitor's Throne",
        description: 'Infiltrate the Royal Palace and confront Lord Odran Vale.',
        objective: 'Confront Lord Odran.',
        status: 'locked',
        optional: false,
      },
      {
        id: 'crown',
        title: 'The Missing Crown',
        description: 'Report the truth of Starfall and the missing crown to Garrick.',
        objective: 'Return to Captain Garrick.',
        status: 'locked',
        optional: false,
      },
      {
        id: 'bread',
        title: 'Bread for the Forgotten',
        description: 'Help Mira feed Old Mara in the Old Market.',
        objective: 'Deliver bread to Old Mara.',
        status: 'active',
        optional: true,
      },
      {
        id: 'forge',
        title: "The Blacksmith's Promise",
        description: "Recover Borin's stolen royal hammer near the plaza.",
        objective: 'Recover the stolen hammer.',
        status: 'active',
        optional: true,
      },
      {
        id: 'soldier',
        title: "A Soldier's Conscience",
        description: 'Convince Edric to turn against the Ashen Order.',
        objective: 'Speak with Edric.',
        status: 'active',
        optional: true,
      },
      {
        id: 'messenger',
        title: 'The Missing Messenger',
        description: 'Find Lio and learn where the crown was sent.',
        objective: 'Find Lio and his message.',
        status: 'active',
        optional: true,
      },
    ];
  }

  private activateQuest(id: string): void {
    const quest = this.quests.find((q) => q.id === id);

    if (quest && quest.status !== 'completed') {
      quest.status = 'active';
    }

    this.updateHUD();
  }

  private completeQuest(id: string): void {
    const quest = this.quests.find((q) => q.id === id);

    if (quest) {
      quest.status = 'completed';
    }

    this.updateHUD();
  }

  private setObjective(text: string): void {
    this.currentObjective = text;
    this.updateHUD();
  }

  // ==================================================
  // INTERACTIONS
  // ==================================================

  private interactWith(id: string): void {
    if (
      this.dialogueOpen ||
      this.journalOpen ||
      this.pauseMenu.isOpen
    ) return;

    AudioManager.forGame(this.game).playSfx(this, 'interact');

    switch (id) {
      case 'garrick': {
        if (this.state.crownMissing) {
          this.showDialogue(
            'Captain Garrick',
            'knight',
            [
              'Garrick: The crown... it was taken to the Highlands?',
              'Rayen: That is what Odran and the royal message revealed.',
              'Garrick: Then this city is only the beginning.',
              'Rayen: I must find it before Odran completes his Starfall ceremony.',
              'Garrick: The resistance will hold Aurelion. Go, Rayen. Find the crown.',
              'Rayen: I will return.',
            ],
            () => this.finishChapter(),
          );
          break;
        }

        if (!this.state.metGarrick) {
          this.showDialogue(
            'Captain Garrick',
            'knight',
            [
              'Garrick: Rayen? By the old gods... I thought you were dead.',
              'Rayen: Not yet. I came to find out what happened to the kingdom.',
              'Garrick: Odran Vale took the capital. His Ashen Order controls the palace.',
              'Garrick: Three of our people are imprisoned beneath the city in the Sewer Prison.',
              'Garrick: Ismail, Kazdar, and Yadh. Rescue them and we may have a chance.',
              'Rayen: I will bring them back.',
              'Garrick: Head south to the Sewer Prison — and trust no one in royal colors.',
            ],
            () => {
              this.state.metGarrick = true;
              this.completeQuest('main_gate');
              this.completeQuest('garrick');
              this.activateQuest('sewers');

              this.setObjective(
                'Clear the Sewer Guard and rescue Ismail, Kazdar, and Yadh.',
              );
            },
          );
        } else if (
          this.state.rescuedAlden &&
          this.state.rescuedTomas &&
          this.state.rescuedSeris &&
          !this.state.resistanceOrganized
        ) {
          this.showDialogue(
            'Captain Garrick',
            'knight',
            [
              'Garrick: You did it. All three are alive!',
              'Ismail: We learned the palace vault is sealed by three royal emblems.',
              'Garrick: One lies in the Old Market, one with Borin at the Forge, and one near the Royal Plaza.',
              'Garrick: Recover all three emblems while we rally the resistance.',
            ],
            () => {
              this.state.resistanceOrganized = true;

              this.completeQuest('sewers');
              this.completeQuest('resistance');
              this.activateQuest('emblems');

              this.setObjective(
                'Recover all three royal emblems (Market, Forge, Plaza).',
              );
            },
          );
        } else if (
          this.state.resistanceOrganized &&
          !this.state.palaceUnlocked
        ) {
          this.showDialogue('Captain Garrick', 'knight', [
            'Garrick: The people are ready, Rayen.',
            'Garrick: Once you recover all three emblems (Market, Forge, Plaza), the palace gates will open.',
          ]);
        } else if (this.state.palaceUnlocked) {
          this.showDialogue('Captain Garrick', 'knight', [
            'Garrick: The palace gates are open. Confront Lord Odran Vale at the northern throne.',
          ]);
        }

        break;
      }

      case 'prisoner': {
        if (!this.state.metGarrick) {
          this.showDialogue('Prison Guard', 'royal-guard', [
            'Guard: No one enters the Sewer Prison. Speak with your betters and move along.',
          ]);
        } else if (!this.state.sewerGuardCleared) {
          this.showDialogue(
            'Prison Guard',
            'royal-guard',
            [
              'Guard: You should not be down here, knight!',
              'Rayen: Step aside. This city has suffered enough.',
              'Guard: ...Take the keys and leave me out of this!',
            ],
            () => {
              this.state.sewerGuardCleared = true;
              this.drawSewerBars(false);

              AudioManager.forGame(this.game).playSfx(this, 'puzzle');

              this.moveCharacter('prisoner', 1100, 600);
            },
          );
        } else {
          this.showDialogue('Prison Guard', 'royal-guard', [
            'Guard: The cells are open. Do not let Odran know I let you pass.',
          ]);
        }

        break;
      }

      case 'alden': {
        if (!this.state.sewerGuardCleared) {
          this.showDialogue('Ismail', 'traveler', [
            'Ismail: Deal with the Prison Guard first — the cell bars are locked!',
          ]);
          return;
        }

        if (!this.state.rescuedAlden) {
          this.showDialogue(
            'Ismail',
            'traveler',
            [
              'Ismail: You... you came for us?',
              'Rayen: Garrick sent me. Get to the Grand Tavern.',
              'Ismail: Wait — I overheard guards whispering about an ancient power called Starfall.',
            ],
            () => {
              this.state.rescuedAlden = true;

              AudioManager.forGame(this.game).playSfx(this, 'rescue');

              this.checkRescueProgress();
              this.moveCharacter('alden', 960, 355);
            },
          );
        }

        break;
      }

      case 'tomas': {
        if (!this.state.sewerGuardCleared) {
          this.showDialogue('Kazdar', 'traveler', [
            'Kazdar: The gate is barred! Clear the Prison Guard first.',
          ]);
          return;
        }

        if (!this.state.rescuedTomas) {
          this.showDialogue(
            'Kazdar',
            'traveler',
            [
              'Kazdar: Thank the heavens! My master Borin hid one of the royal emblems near the Forge.',
              'Rayen: Go to Garrick. I will speak with Borin.',
            ],
            () => {
              this.state.rescuedTomas = true;

              AudioManager.forGame(this.game).playSfx(this, 'rescue');

              this.checkRescueProgress();
              this.moveCharacter('tomas', 1005, 365);
            },
          );
        }

        break;
      }

      case 'seris': {
        if (!this.state.sewerGuardCleared) {
          this.showDialogue('Yadh', 'traveler', [
            'Yadh: Unlock the cell gate by confronting the Prison Guard!',
          ]);
          return;
        }

        if (!this.state.rescuedSeris) {
          this.showDialogue(
            'Yadh',
            'traveler',
            [
              'Yadh: Odran plans to perform the Starfall ceremony during the coming eclipse.',
              'Yadh: He needs the crown and the three emblems. We must stop him.',
            ],
            () => {
              this.state.rescuedSeris = true;

              AudioManager.forGame(this.game).playSfx(this, 'rescue');

              this.checkRescueProgress();
              this.moveCharacter('seris', 1055, 355);
            },
          );
        }

        break;
      }

      case 'merchant': {
        if (this.state.breadDelivered) {
          this.showDialogue('Mira', 'traveler', [
            'Mira: Thank you. You have given these people hope.',
          ]);
        } else if (!this.state.breadFound) {
          this.showDialogue(
            'Mira — Market Merchant',
            'traveler',
            [
              'Mira: Please... the soldiers confiscated all our food.',
              'Mira: There is a basket of bread hidden behind the bakery just northwest of here.',
              'Mira: Pick it up and bring it to Old Mara.',
            ],
            () => {
              this.unlockPickup('bread-basket');

              this.setObjective(
                'Pick up the Bakery Bread and give it to Old Mara.',
              );
            },
          );
        } else {
          this.showDialogue('Mira', 'traveler', [
            'Mira: You have the bread! Please take it to Old Mara east of the market.',
          ]);
        }

        break;
      }

      case 'beggar': {
        if (this.state.breadDelivered) {
          this.showDialogue('Old Mara', 'traveler', [
            'Mara: May the kingdom rise again, young knight.',
          ]);
        } else if (!this.state.breadFound) {
          this.showDialogue('Old Mara', 'traveler', [
            'Mara: Another day... another empty stomach. Speak with Mira in the Old Market.',
          ]);
        } else {
          this.showDialogue(
            'Old Mara',
            'traveler',
            [
              'Mara: You... you brought bread?',
              'Mara: Bless you, young knight. Take this crest I found by the old fountain.',
              'Mara: It belongs to the royal family.',
            ],
            () => {
              this.state.breadDelivered = true;
              this.state.emblemMarket = true;

              AudioManager.forGame(this.game).playSfx(this, 'collect');

              this.completeQuest('bread');
              this.checkEmblems();
            },
          );
        }

        break;
      }

      case 'blacksmith': {
        if (this.state.blacksmithHelped) {
          this.showDialogue('Borin', 'traveler', [
            'Borin: My royal hammer... and the Forge Emblem is yours. Use it wisely.',
          ]);
        } else if (!this.state.hammerRequested) {
          this.showDialogue(
            'Borin — Blacksmith',
            'traveler',
            [
              'Borin: They took my tools and burned my workshop.',
              'Borin: The guards left a supply chest near the northwest edge of the Royal Plaza.',
              'Borin: Recover my royal hammer from that chest!',
            ],
            () => {
              this.state.hammerRequested = true;
              this.unlockPickup('borin-hammer');

              this.setObjective(
                "Recover Borin's Hammer near the Royal Plaza.",
              );
            },
          );
        } else {
          this.showDialogue('Borin', 'traveler', [
            'Borin: Look near the northwest corner of the Royal Plaza for the supply chest.',
          ]);
        }

        break;
      }

      case 'soldier': {
        if (!this.state.soldierConvinced) {
          this.showDialogue(
            'Edric — Ashen Order Soldier',
            'royal-guard',
            [
              'Edric: Keep your distance, knight.',
              'Rayen: You wear the enemy colors, yet you hesitate. Your family lives here, does it not?',
              'Edric: ...I followed orders to keep them safe.',
              'Rayen: Help us stop the man destroying their home.',
              'Edric: Take the Plaza Emblem I was ordered to guard. May the gods forgive me.',
            ],
            () => {
              this.state.soldierConvinced = true;
              this.state.emblemPlaza = true;

              AudioManager.forGame(this.game).playSfx(this, 'collect');

              this.completeQuest('soldier');
              this.checkEmblems();
            },
          );
        } else {
          this.showDialogue('Edric', 'royal-guard', [
            'Edric: Go. Before I change my mind.',
          ]);
        }

        break;
      }

      case 'messenger': {
        if (!this.state.messengerFound) {
          this.showDialogue(
            'Lio — Royal Messenger',
            'traveler',
            [
              'Lio: Please... I thought they had caught me.',
              'Lio: I carry a royal message meant for the queen.',
              'Lio: Before the palace fell, the crown was moved to... the Highlands.',
              'Rayen: The Highlands? Thank you, Lio.',
            ],
            () => {
              this.state.messengerFound = true;
              this.completeQuest('messenger');
            },
          );
        } else {
          this.showDialogue('Lio', 'traveler', [
            'Lio: The crown was sent to the Highlands. Stay safe, Sir Rayen.',
          ]);
        }

        break;
      }

      case 'odran': {
        if (!this.state.palaceUnlocked) {
          this.showDialogue('Narrator', 'object', [
            'The palace gates remain sealed. You need all three royal emblems (Market, Forge, Plaza).',
          ]);
          return;
        }

        if (!this.state.discoveredStarfall) {
          this.showDialogue(
            'Lord Odran Vale',
            'commander',
            [
              'Odran: So... the kingdom sends its little knight.',
              'Rayen: You betrayed the crown and imprisoned Aurelion.',
              'Odran: The people need a ruler, not legends. Where is the crown? Gone — to the Highlands.',
              'Odran: When the Starfall eclipse arrives, everything will change.',
              'Rayen: I will stop you.',
              'Odran: You are already too late.',
            ],
            () => {
              this.state.discoveredStarfall = true;
              this.state.crownMissing = true;
              this.state.palaceEntered = true;

              this.completeQuest('palace');
              this.activateQuest('crown');

              this.setObjective(
                'The crown is in the Highlands. Return to Captain Garrick.',
              );
            },
          );
        } else {
          this.showDialogue('Lord Odran Vale', 'commander', [
            'Odran: The Highlands are waiting, knight.',
          ]);
        }

        break;
      }
    }
  }

  private unlockPickup(id: WorldPickup['id']): void {
    const pickup = this.pickups.find((p) => p.id === id);

    if (!pickup || pickup.collected) return;

    pickup.unlocked = true;
    pickup.container.setVisible(true);
  }

  private checkRescueProgress(): void {
    if (
      this.state.rescuedAlden &&
      this.state.rescuedTomas &&
      this.state.rescuedSeris
    ) {
      this.activateQuest('resistance');
      this.setObjective('Return to Captain Garrick at the Grand Tavern.');
    } else {
      const rescued = [
        this.state.rescuedAlden,
        this.state.rescuedTomas,
        this.state.rescuedSeris,
      ].filter(Boolean).length;

      this.setObjective(`Rescue the prisoners: ${rescued}/3`);
    }

    this.updateHUD();
  }

  private checkEmblems(): void {
    const count = [
      this.state.emblemMarket,
      this.state.emblemForge,
      this.state.emblemPlaza,
    ].filter(Boolean).length;

    if (count === 3 && !this.state.palaceUnlocked) {
      this.state.palaceUnlocked = true;

      this.completeQuest('emblems');
      this.activateQuest('palace');

      this.palaceGateGlow
        ?.setFillStyle(0x4b3520)
        .setStrokeStyle(3, 0xffd27a);

      AudioManager.forGame(this.game).playSfx(this, 'puzzle');

      this.showDialogue(
        'Narrator',
        'object',
        [
          'The three royal emblems glow in unison.',
          'The Royal Palace gates groan open — the resistance stands ready.',
          'Your path to Lord Odran Vale is clear.',
        ],
        () => {
          this.setObjective(
            'Enter the Royal Palace and confront Lord Odran Vale.',
          );
        },
      );
    } else if (!this.state.palaceUnlocked) {
      this.setObjective(
        `Collect the three royal emblems: ${count}/3`,
      );
    }

    this.updateHUD();
  }

  private moveCharacter(
    id: string,
    x: number,
    y: number,
  ): void {
    const character = this.characters.find((c) => c.id === id);

    if (!character) return;

    character.x = x;
    character.y = y;

    this.tweens.add({
      targets: character.sprite,
      x,
      y,
      duration: 1200,
      ease: 'Power2',
    });
  }

  // ==================================================
  // DIALOGUE & JOURNAL UI
  // ==================================================

  private createDialogueUI(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const boxW = Math.min(860, width - 32);
    const boxH = 166;

    this.dialogueBox = this.add.container(
      width / 2,
      height - boxH / 2 - 14,
    )
      .setDepth(CHRONICLE_THEME.depth.dialogue)
      .setScrollFactor(0)
      .setVisible(false);

    const frame = this.add.graphics();

    drawChronicleFrame(
      frame,
      -boxW / 2,
      -boxH / 2,
      boxW,
      boxH,
      CHRONICLE_THEME.colors.charcoal,
      0.97,
    );

    const portH = boxH - 26;
    const portW = Math.round(portH * (160 / 192));
    const portX = -boxW / 2 + portW / 2 + 14;

    const portFrame = this.add.graphics();

    drawChronicleFrame(
      portFrame,
      portX - portW / 2 - 3,
      -portH / 2 - 3,
      portW + 6,
      portH + 6,
      CHRONICLE_THEME.colors.charcoal,
      1,
    );

    this.dialoguePortrait = this.add.image(
      portX,
      0,
      'portrait-knight',
      2,
    ).setOrigin(0.5);

    const textStartX = -boxW / 2 + portW + 30;

    this.speakerText = this.add.text(
      textStartX,
      -boxH / 2 + 16,
      '',
      {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '17px',
        color: '#e5cc91',
        fontStyle: 'bold',
      },
    );

    this.dialogueText = this.add.text(
      textStartX,
      -boxH / 2 + 44,
      '',
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '15px',
        color: '#f0e6d2',
        wordWrap: {
          width: Math.max(200, boxW - portW - 52),
        },
        lineSpacing: 5,
      },
    );

    const hint = this.add.text(
      boxW / 2 - 18,
      boxH / 2 - 18,
      'E / SPACE / CLICK  ·  CONTINUE',
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '10px',
        color: '#c4aa70',
        letterSpacing: 0.8,
      },
    ).setOrigin(1, 0.5);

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

    this.dialogueSkipBtn = makeNavPill('SKIP ▸▸', () => this.skipDialogue())
      .setPosition(boxW / 2 - 16, -boxH / 2 + 14);
    this.dialogueBackBtn = makeNavPill('◂ BACK', () => this.goBackDialogue())
      .setPosition(this.dialogueSkipBtn.x - this.dialogueSkipBtn.width - 8, -boxH / 2 + 14);

    this.dialogueBox.add([
      frame,
      portFrame,
      this.dialoguePortrait,
      this.speakerText,
      this.dialogueText,
      hint,
      this.dialogueBackBtn,
      this.dialogueSkipBtn,
    ]);
  }

  private showDialogue(
    speaker: string,
    portrait: PortraitKey,
    lines: string[],
    callback?: () => void,
  ): void {
    this.dialogueLines = lines;
    this.dialogueIndex = 0;
    this.dialogueCallback = callback;
    this.dialogueOpen = true;

    const texKey = `portrait-${portrait}`;

    if (this.textures.exists(texKey)) {
      if (portrait === 'commander' || portrait === 'traveler') {
        this.dialoguePortrait.setTexture(texKey);
      } else {
        this.dialoguePortrait.setTexture(
          texKey,
          portrait === 'object' ? 0 : 2,
        );
      }

      const scale = Math.min(
        112 / Math.max(1, this.dialoguePortrait.width),
        134 / Math.max(1, this.dialoguePortrait.height),
      );

      this.dialoguePortrait
        .setScale(scale)
        .setVisible(true);
    } else {
      this.dialoguePortrait.setVisible(false);
    }

    this.speakerText.setText(speaker);
    this.dialogueBox.setVisible(true);
    this.dialogueText.setText(this.dialogueLines[0]);
    this.dialogueBackBtn.setAlpha(0.35);
  }

  private advanceDialogue(): void {
    if (!this.dialogueOpen) return;

    AudioManager.forGame(this.game).playSfx(this, 'dialogue');

    this.dialogueIndex++;

    if (this.dialogueIndex >= this.dialogueLines.length) {
      this.finishDialogue();
      return;
    }

    this.dialogueBackBtn.setAlpha(this.dialogueIndex > 0 ? 1 : 0.35);
    this.dialogueText.setText(
      this.dialogueLines[this.dialogueIndex],
    );
  }

  private goBackDialogue(): void {
    if (!this.dialogueOpen || this.dialogueIndex <= 0) return;
    AudioManager.forGame(this.game).playSfx(this, 'ui');
    this.dialogueIndex -= 1;
    this.dialogueBackBtn.setAlpha(this.dialogueIndex > 0 ? 1 : 0.35);
    this.dialogueText.setText(this.dialogueLines[this.dialogueIndex]);
  }

  private skipDialogue(): void {
    if (!this.dialogueOpen) return;
    AudioManager.forGame(this.game).playSfx(this, 'ui');
    this.finishDialogue();
  }

  private finishDialogue(): void {
    this.dialogueOpen = false;
    this.dialogueBox.setVisible(false);

    const callback = this.dialogueCallback;
    this.dialogueCallback = undefined;

    callback?.();
    this.persistSave();
  }

  private createHUD(): void {
    const w = this.scale.width;

    this.objectiveBox = this.add.container(w - 16, 16)
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.hud);

    const frame = this.add.graphics();

    drawChronicleFrame(
      frame,
      -270,
      0,
      270,
      88,
      CHRONICLE_THEME.colors.charcoal,
      0.92,
    );

    this.objectiveText = this.add.text(-256, 12, '', {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: '12px',
      color: '#f0e6d2',
      wordWrap: { width: 244 },
      lineSpacing: 3,
    });

    this.objectiveBox.add([frame, this.objectiveText]);

    this.interactionBox = this.add.container(
      w / 2,
      this.scale.height - 62,
    )
      .setScrollFactor(0)
      .setDepth(CHRONICLE_THEME.depth.hud)
      .setVisible(false);

    const intBg = this.add.rectangle(
      0, 0, 290, 32, 0x151219, 0.94,
    ).setStrokeStyle(
      1.5,
      CHRONICLE_THEME.colors.gold,
      0.85,
    );

    this.interactionText = this.add.text(0, 0, '', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '12px',
      color: '#f2d99a',
      letterSpacing: 0.8,
    }).setOrigin(0.5);

    this.interactionBox.add([intBg, this.interactionText]);
  }

  private updateHUD(): void {
    if (!this.objectiveText) return;

    const mainDone = this.quests.filter(
      (q) => !q.optional && q.status === 'completed',
    ).length;

    this.objectiveText.setText(
      `CURRENT OBJECTIVE (${mainDone}/7)\n${this.currentObjective}`,
    );
  }

  private createJournal(): void {
    const width = this.scale.width;
    const height = this.scale.height;

    const panelW = Math.min(680, width - 36);
    const panelH = Math.min(540, height - 36);

    this.questPanel = this.add.container(
      width / 2,
      height / 2,
    )
      .setDepth(CHRONICLE_THEME.depth.modal)
      .setScrollFactor(0)
      .setVisible(false);

    const frame = this.add.graphics();

    drawChronicleFrame(
      frame,
      -panelW / 2,
      -panelH / 2,
      panelW,
      panelH,
      CHRONICLE_THEME.colors.charcoal,
      0.98,
    );

    const title = this.add.text(
      0,
      -panelH / 2 + 26,
      'ROYAL CHRONICLE — CHAPTER III',
      {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '19px',
        color: '#e8c17f',
        fontStyle: 'bold',
        letterSpacing: 1.5,
      },
    ).setOrigin(0.5);

    const content = this.add.text(
      -panelW / 2 + 26,
      -panelH / 2 + 56,
      '',
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '12px',
        color: '#eee7df',
        lineSpacing: 5,
        wordWrap: { width: panelW - 52 },
      },
    );

    const hint = this.add.text(
      0,
      panelH / 2 - 22,
      'PRESS J OR ESC TO CLOSE',
      {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '11px',
        color: '#d4b477',
        letterSpacing: 1,
      },
    ).setOrigin(0.5);

    this.questPanel.add([
      frame,
      title,
      content,
      hint,
    ]);

    this.questPanel.setData('content', content);
  }

  private toggleJournal(): void {
    if (this.dialogueOpen || this.pauseMenu.isOpen) return;

    this.journalOpen = !this.journalOpen;

    this.questPanel.setVisible(this.journalOpen);

    AudioManager.forGame(this.game).playSfx(this, 'ui');

    if (this.journalOpen) {
      const content = this.questPanel.getData(
        'content',
      ) as Phaser.GameObjects.Text;

      const lines = this.quests.map((q) => {
        const symbol =
          q.status === 'completed'
            ? '✓'
            : q.status === 'active'
              ? '●'
              : '○';

        return `${symbol} ${q.title}${q.optional ? ' [SIDE]' : ''} — ${q.status.toUpperCase()} (${q.objective})`;
      });

      content.setText(lines.join('\n'));
    }
  }

  // ==================================================
  // CONTROLS & UPDATE LOOP
  // ==================================================

  private setupControls(): void {
    if (!this.input.keyboard) return;

    this.cursors = this.input.keyboard.createCursorKeys();

    this.keys = this.input.keyboard.addKeys(
      'W,A,S,D,Z,Q,E,J,P',
    ) as typeof this.keys;

    this.input.keyboard.on('keydown-E', () => {
      if (this.dialogueOpen) {
        this.advanceDialogue();
        return;
      }

      if (this.journalOpen || this.pauseMenu.isOpen) return;

      this.nearestTarget?.interact();
    });

    this.input.keyboard.on('keydown-SPACE', () => {
      if (this.dialogueOpen) {
        this.advanceDialogue();
      }
    });

    this.input.keyboard.on('keydown-BACKSPACE', () => {
      if (this.dialogueOpen) this.goBackDialogue();
    });

    this.input.keyboard.on('keydown-LEFT', () => {
      if (this.dialogueOpen) this.goBackDialogue();
    });

    this.input.keyboard.on('keydown-X', () => {
      if (this.dialogueOpen) this.skipDialogue();
    });

    this.input.keyboard.on('keydown-TAB', (event: KeyboardEvent) => {
      if (this.dialogueOpen) {
        event.preventDefault();
        this.skipDialogue();
      }
    });

    this.input.keyboard.on('keydown-J', () => {
      this.toggleJournal();
    });

    this.input.keyboard.on('keydown-P', () => {
      if (this.dialogueOpen || this.journalOpen) return;

      this.pauseMenu.toggle();
    });

    this.input.keyboard.on('keydown-ESCAPE', () => {
      if (this.journalOpen) {
        this.toggleJournal();
        return;
      }

      if (!this.dialogueOpen) {
        this.pauseMenu.toggle();
      }
    });

    this.input.on('pointerdown', () => {
      if (this.dialogueOpen) {
        this.advanceDialogue();
      }
    });
  }

  private setupCamera(): void {
    this.cameras.main.setBounds(
      0,
      0,
      this.MAP_WIDTH * this.TILE,
      this.MAP_HEIGHT * this.TILE,
    );

    this.cameras.main.startFollow(
      this.player,
      true,
      0.08,
      0.08,
    );

    this.cameras.main.setDeadzone(100, 72);
  }

  update(time: number, delta: number): void {
    if (!this.player || !this.player.body) return;

    const dt = delta / 1000;

    // Floating embers.
    for (let i = 0; i < this.embers.length; i++) {
      const mote = this.embers[i];

      mote.y -= (10 + (i % 4) * 3) * dt;
      mote.x += Math.sin(mote.y * 0.03 + i) * 6 * dt;

      if (mote.y < 10) {
        mote.y = this.MAP_HEIGHT * this.TILE - 10;
      }
    }

    const inputLocked =
      this.dialogueOpen ||
      this.journalOpen ||
      this.pauseMenu.isOpen ||
      this.state.chapterCompleted;

    this.mobileControls.setEnabled(!inputLocked);
    this.hudControlsBar.setVisible(!inputLocked);

    if (inputLocked) {
      this.player.stop();
      this.interactionBox.setVisible(false);
      return;
    }

    if (this.mobileControls.consumeInteraction()) {
      this.nearestTarget?.interact();
    }

    const touch = this.mobileControls.getMovement();

    const left =
      this.cursors.left.isDown ||
      this.keys.Q.isDown ||
      this.keys.A.isDown ||
      touch.x < -0.25;

    const right =
      this.cursors.right.isDown ||
      this.keys.D.isDown ||
      touch.x > 0.25;

    const up =
      this.cursors.up.isDown ||
      this.keys.Z.isDown ||
      this.keys.W.isDown ||
      touch.y < -0.25;

    const down =
      this.cursors.down.isDown ||
      this.keys.S.isDown ||
      touch.y > 0.25;

    let vx = 0;
    let vy = 0;

    if (left !== right) {
      vx = left ? -this.speed : this.speed;
    }

    if (up !== down) {
      vy = up ? -this.speed : this.speed;
    }

    const dir = new Phaser.Math.Vector2(vx, vy);

    if (dir.length() > 0) {
      dir.normalize().scale(this.speed);
    }

    this.player.setMovement(dir.x, dir.y);

    if (this.player.isMoving) {
      this.hudControlsBar.notifyPlayerMoved();

      if (time - this.lastFootstepTime > 360) {
        this.lastFootstepTime = time;

        AudioManager.forGame(this.game).playSfx(
          this,
          'step',
        );
      }
    }

    this.checkGuardPatrols(time);
    this.checkNearbyTargets();

    if (time - this.lastSaveTime > 3500) {
      this.lastSaveTime = time;
      this.persistSave();
    }
  }

  private checkGuardPatrols(time: number): void {
    for (const guard of this.guards) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        guard.container.x,
        guard.container.y,
      );

      if (dist < 34 && time - guard.lastWarnTime > 1500) {
        guard.lastWarnTime = time;

        this.cameras.main.shake(110, 0.004);

        const angle = Phaser.Math.Angle.Between(
          guard.container.x,
          guard.container.y,
          this.player.x,
          this.player.y,
        );

        this.player.setPosition(
          this.player.x + Math.cos(angle) * 28,
          this.player.y + Math.sin(angle) * 28,
        );
      }
    }
  }

  private checkNearbyTargets(): void {
    this.nearestTarget = null;

    let closest = 76;

    for (const pickup of this.pickups) {
      if (!pickup.unlocked || pickup.collected) continue;

      const d = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        pickup.x,
        pickup.y,
      );

      if (d < closest) {
        closest = d;

        this.nearestTarget = {
          label: `E  PICK UP ${pickup.label.toUpperCase()}`,
          interact: () => {
            pickup.collected = true;
            pickup.container.destroy();
            pickup.onCollect();
          },
        };
      }
    }

    for (const ch of this.characters) {
      const d = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        ch.x,
        ch.y,
      );

      if (d < closest) {
        closest = d;

        this.nearestTarget = {
          label: `E  TALK TO ${ch.name.toUpperCase()}`,
          interact: ch.interact,
        };
      }
    }

    if (this.nearestTarget) {
      this.interactionText.setText(
        this.nearestTarget.label,
      );

      this.interactionBox.setVisible(true);
    } else {
      this.interactionBox.setVisible(false);
    }
  }

  // ==================================================
  // SAVE & CHAPTER COMPLETION
  // ==================================================

  private persistSave(): void {
    const completedIds = this.quests
      .filter((q) => q.status === 'completed')
      .map((q) => q.id);

    SaveManager.save({
      version: 1,
      chapter: 3,
      scene: 'Chapter3Scene',
      playerCharacter: 'knight',

      player: {
        x: this.player.x,
        y: this.player.y,
      },

      completedObjectives: completedIds,

      inventory: [
        ...(this.state.breadFound ? ['bread-basket'] : []),
        ...(this.state.blacksmithHelped ? ['borin-hammer'] : []),
      ],

      puzzles: {
        emblemMarket: this.state.emblemMarket,
        emblemForge: this.state.emblemForge,
        emblemPlaza: this.state.emblemPlaza,
      },

      updatedAt: Date.now(),
    });
  }

  private finishChapter(): void {
    if (this.state.chapterCompleted) return;

    this.state.chapterCompleted = true;
    this.completeQuest('crown');

    this.showDialogue(
      'Narrator',
      'object',
      [
        'CHAPTER III COMPLETE',
        'The people of Aurelion have begun to rise, and Odran’s plans for Starfall are exposed.',
        'The royal crown lies far north in the Highlands — Chapter IV awaits.',
      ],
      () => {
        this.events.emit('chapter-completed', {
          chapter: 3,
          nextChapter: 4,
          crownMissing: true,
          destination: 'The Highlands',
        });

        this.cameras.main.fadeOut(
          500,
          8,
          8,
          12,
        );

        this.cameras.main.once(
          Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
          () => {
            this.scene.start('Ending');
          },
        );
      },
    );
  }

  private handleResize(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    this.objectiveBox?.setPosition(w - 16, 16);
    this.interactionBox?.setPosition(w / 2, h - 62);
    this.dialogueBox?.setPosition(w / 2, h - 97);
    this.questPanel?.setPosition(w / 2, h / 2);
  }

  private titleStyle(
    size: number,
  ): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: `${size}px`,
      color: '#e4bd7d',
      fontStyle: 'bold',
      stroke: '#1b1412',
      strokeThickness: 4,
    };
  }

  private labelStyle(
    size: number,
  ): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: CHRONICLE_THEME.bodyFont,
      fontSize: `${size}px`,
      color: '#f2e5d0',
      fontStyle: 'bold',
      stroke: '#1b1412',
      strokeThickness: 3,
    };
  }

  private cleanup(): void {
    this.scale.off(
      Phaser.Scale.Events.RESIZE,
      this.handleResize,
      this,
    );

    this.tweens.killAll();
    this.input.keyboard?.removeAllListeners();
  }
}
