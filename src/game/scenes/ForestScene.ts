import Phaser from 'phaser';
import { getDialogue, type DialogueSequence } from '../../data/dialogues';
import { secondQuest } from '../../data/quests';
import { InteractiveObject } from '../../entities/InteractiveObject';
import { KnightSprite } from '../../entities/KnightSprite';
import { QueenSprite } from '../../entities/QueenSprite';
import {
  forestLandmarks,
  forestMapItems,
  forestObstacles,
  forestPaths,
  forestSpawns,
  forestZones,
  MAP_COLUMNS,
  MAP_ROWS,
  TILE_SIZE,
} from '../maps/forest';
import { DialogueManager } from '../../systems/DialogueManager';
import { InteractionManager } from '../../systems/InteractionManager';
import { QuestManager } from '../../systems/QuestManager';
import { SaveManager, type GameSave } from '../../systems/SaveManager';
import { ChapterHeader } from '../../ui/ChapterHeader';
import { DialogueBox } from '../../ui/DialogueBox';
import { InteractionPrompt } from '../../ui/InteractionPrompt';
import { MobileControls } from '../../ui/MobileControls';
import { PauseMenu } from '../../ui/PauseMenu';
import { HudControlsBar } from '../../ui/HudControlsBar';
import { QuestJournal } from '../../ui/QuestJournal';
import { QuestTracker } from '../../ui/QuestTracker';
import { AudioManager } from '../../systems/AudioManager';

const WORLD_WIDTH = MAP_COLUMNS * TILE_SIZE;
const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE;

type ForestObjectId =
  | 'forest-map-north'
  | 'forest-map-south'
  | 'forest-map-ruins'
  | 'forest-traveler'
  | 'traveler-pack'
  | 'chapel-inscription'
  | 'chapel-puzzle'
  | 'rayen-secret-letter';

export class ForestScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'Z' | 'Q', Phaser.Input.Keyboard.Key>;
  private knight!: KnightSprite;
  private queen!: QueenSprite;
  private queenWard?: Phaser.GameObjects.Graphics;
  private dialogueManager!: DialogueManager;
  private interactionManager!: InteractionManager;
  private questManager!: QuestManager;
  private questJournal!: QuestJournal;
  private pauseMenu!: PauseMenu;
  private mobileControls!: MobileControls;
  private hudControlsBar!: HudControlsBar;
  private continueSave?: GameSave;
  private readonly inventory = new Set<string>();
  private readonly worldObjects: InteractiveObject[] = [];
  private lastSaveTime = 0;
  private lastFootstepTime = 0;
  private transitionStarted = false;
  private chapelSolved = false;
  private chapelInscriptionRead = false;
  private travelerMet = false;
  private queenRescued = false;
  private chapterIntro = false;
  private exitDialogueStarted = false;
  private readonly speed = 155;

  constructor() {
    super('Forest');
  }

  init(data?: { continueSave?: GameSave; chapterIntro?: boolean }): void {
    this.continueSave = data?.continueSave;
    this.chapterIntro = data?.chapterIntro ?? false;
    this.lastSaveTime = 0;
    this.lastFootstepTime = 0;
    this.transitionStarted = false;
    this.queenRescued = Boolean(
      data?.continueSave?.completedObjectives.includes('rescue-queen-aicha'),
    );
    this.exitDialogueStarted = Boolean(
      data?.continueSave?.completedObjectives.includes('escort-queen-to-safety'),
    );
    this.chapelSolved = Boolean(data?.continueSave?.puzzles['forest-chapel']);
    this.chapelInscriptionRead = Boolean(
      data?.continueSave?.puzzles['chapel-inscription-read'],
    );
    this.travelerMet = Boolean(
      data?.continueSave?.puzzles['forest-traveler-met'],
    );
    this.inventory.clear();
    for (const id of data?.continueSave?.inventory ?? []) this.inventory.add(id);
    this.worldObjects.length = 0;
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
    this.load.image('portrait-commander', 'assets/images/menu/thetraitor.jpg');
    this.load.image('portrait-traveler', 'assets/images/menu/theForestTraveler.jpg');
    this.load.spritesheet('portrait-royal-guard', 'assets/portraits/portrait-royal-guard.png', { frameWidth: 160, frameHeight: 192 });
    this.load.spritesheet('portrait-guardian', 'assets/portraits/portrait-guardian.png', { frameWidth: 160, frameHeight: 192 });
    this.load.spritesheet('portrait-object', 'assets/portraits/portrait-object.png', { frameWidth: 160, frameHeight: 192 });
  }

  create(): void {
    AudioManager.forGame(this.game).playMusic(this, 'forest');
    this.drawForest();
    this.createCharacters();
    if (this.continueSave?.player) {
      this.knight.setPosition(this.continueSave.player.x, this.continueSave.player.y);
    }
    if (this.queenRescued) {
      this.queen.setPosition(this.knight.x - 30, this.knight.y);
    }
    this.createWorldCollisions();
    this.createSystems();
    this.createLandmarks();
    this.createInteractiveObjects();
    if (!this.queenRescued) this.registerQueenRescueTarget();

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.knight, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 72);

    new ChapterHeader(this, 2);
    this.pauseMenu = new PauseMenu(this);
    this.mobileControls = new MobileControls(this);
    this.hudControlsBar = new HudControlsBar(this, {
      onJournal: () => {
        if (this.dialogueManager.isActive || this.pauseMenu.isOpen) return;
        this.questJournal.toggle();
      },
      onPause: () => {
        if (this.dialogueManager.isActive || this.questJournal.isOpen) return;
        this.pauseMenu.toggle();
      },
    });
    this.cameras.main.fadeIn(350, 8, 8, 12);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,Z,Q') as typeof this.keys;
    this.input.keyboard!.on('keydown', this.handleJournalKey, this);
    this.input.keyboard!.on('keydown', this.handlePauseKey, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', this.handleJournalKey, this);
      this.input.keyboard?.off('keydown', this.handlePauseKey, this);
      this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
      for (const object of this.worldObjects) object.destroy();
      this.worldObjects.length = 0;
    });
    this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
    if (this.chapterIntro) {
      const intro = getDialogue('rayen-forest-opening');
      if (intro) this.dialogueManager.start(intro);
    }
  }

  update(time: number): void {
    const inputLocked =
      this.dialogueManager.isActive ||
      this.questJournal.isOpen ||
      this.pauseMenu.isOpen;
    this.mobileControls.setEnabled(!inputLocked);
    this.hudControlsBar.setVisible(!inputLocked && !this.transitionStarted);

    if (inputLocked || this.transitionStarted) {
      this.knight.stop();
      this.queen.stop();
      this.interactionManager.update(this.knight.x, this.knight.y, false);
      this.interactionManager.setEnabled(false);
      return;
    }
    this.interactionManager.setEnabled(true);

    const touch = this.mobileControls.getMovement();
    const left = this.cursors.left.isDown || this.keys.Q.isDown || this.keys.A.isDown || touch.x < -0.25;
    const right = this.cursors.right.isDown || this.keys.D.isDown || touch.x > 0.25;
    const up = this.cursors.up.isDown || this.keys.Z.isDown || this.keys.W.isDown || touch.y < -0.25;
    const down = this.cursors.down.isDown || this.keys.S.isDown || touch.y > 0.25;
    if (this.mobileControls.consumeInteraction()) this.interactionManager.activateNearest();

    let velocityX = 0;
    let velocityY = 0;
    if (left !== right) velocityX = left ? -this.speed : this.speed;
    if (up !== down) velocityY = up ? -this.speed : this.speed;
    const velocity = new Phaser.Math.Vector2(velocityX, velocityY);
    if (velocity.length() > 0) velocity.normalize().scale(this.speed);
    this.knight.setMovement(velocity.x, velocity.y);
    if (this.knight.isMoving) {
      this.hudControlsBar.notifyPlayerMoved();
      if (time - this.lastFootstepTime > 360) {
        this.lastFootstepTime = time;
        AudioManager.forGame(this.game).playSfx(this, 'step');
      }
    }
    this.knight.setDepth(this.knight.y + 2);
    this.updateQueenCompanion();

    const glade = forestZones.enchantedGlade;
    if (
      this.knight.x >= glade.x &&
      this.knight.x <= glade.x + glade.width &&
      this.knight.y >= glade.y &&
      this.knight.y <= glade.y + glade.height
    ) {
      this.questManager.completeObjective('explore-enchanted-forest');
    }

    this.checkQueenEscort();
    this.interactionManager.update(this.knight.x, this.knight.y, true);
    if (time - this.lastSaveTime > 3000) {
      this.lastSaveTime = time;
      this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
    }
  }

  private createCharacters(): void {
    this.knight = new KnightSprite(this, forestSpawns.knight.x, forestSpawns.knight.y);
    this.queen = new QueenSprite(
      this,
      forestSpawns.queenRescue.x,
      forestSpawns.queenRescue.y,
    );
    this.queen.setMovement(0, 0);
    this.queen.setAlpha(this.queenRescued ? 1 : 0.82);
    this.queen.setDepth(this.queen.y + 2);
    if (!this.queenRescued && !this.chapelSolved) {
      this.queen.setTint(0xaaa8bd);
      const body = this.queen.body as Phaser.Physics.Arcade.Body | undefined;
      if (body) body.enable = false;
      this.queenWard = this.add.graphics().setDepth(forestSpawns.queenRescue.y + 3);
      this.queenWard.lineStyle(2, 0xd7b968, 0.75)
        .strokeCircle(forestSpawns.queenRescue.x, forestSpawns.queenRescue.y, 26);
      this.queenWard.lineStyle(1, 0x97a4c4, 0.65)
        .strokeCircle(forestSpawns.queenRescue.x, forestSpawns.queenRescue.y, 33);
      this.queenWard.fillStyle(0x9ca5c8, 0.1)
        .fillCircle(forestSpawns.queenRescue.x, forestSpawns.queenRescue.y, 28);
    }
  }

  private createWorldCollisions(): void {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (const obstacle of forestObstacles) {
      const x = obstacle.x * TILE_SIZE;
      const y = obstacle.y * TILE_SIZE;
      const collider = this.add.rectangle(
        x + (obstacle.width * TILE_SIZE) / 2,
        y + (obstacle.height * TILE_SIZE) / 2,
        obstacle.width * TILE_SIZE,
        obstacle.height * TILE_SIZE,
      ).setVisible(false);
      this.physics.add.existing(collider, true);
      this.physics.add.collider(this.knight, collider);
      this.physics.add.collider(this.queen, collider);
    }
  }

  private createSystems(): void {
    this.questManager = new QuestManager([secondQuest]);
    this.questJournal = new QuestJournal(this, this.questManager, 2);
    new QuestTracker(this, this.questManager);
    this.dialogueManager = new DialogueManager(this, new DialogueBox(this));
    this.interactionManager = new InteractionManager(
      this,
      new InteractionPrompt(this),
      this.input.keyboard!,
      (id: string) => this.startInteractionDialogue(id as ForestObjectId),
      () => this.dialogueManager?.isActive ?? false,
    );

    if (this.continueSave) {
      this.questManager.restore(secondQuest.id, this.continueSave.completedObjectives);
    } else {
      this.questManager.activate(secondQuest.id);
    }
    this.questManager.subscribe((snapshot) => {
      this.persistSave(snapshot.completedObjectives);
      if (snapshot.completed && !this.dialogueManager.isActive) {
        this.beginChapterThreeTransition();
      }
    });
  }

  private createLandmarks(): void {
    for (const landmark of forestLandmarks) {
      const x = landmark.x * TILE_SIZE;
      const y = landmark.y * TILE_SIZE;
      const art = this.add.graphics().setDepth(y - 2);
      if (landmark.kind === 'lantern') {
        art.fillStyle(0x19171e, 0.55).fillEllipse(x, y + 9, 20, 7);
        art.fillStyle(0x654b31, 1).fillRect(x - 2, y - 10, 4, 17);
        art.fillStyle(0xd39b4e, 0.8).fillRect(x - 4, y - 12, 8, 6);
        art.fillStyle(0xffcc68, 0.22).fillCircle(x, y - 8, 16);
      } else if (landmark.kind === 'camp') {
        art.fillStyle(0x1a1618, 0.6).fillEllipse(x, y + 3, 25, 10);
        art.lineStyle(3, 0x68452d, 1).lineBetween(x - 8, y + 1, x + 8, y - 4);
        art.lineBetween(x - 8, y - 4, x + 8, y + 1);
        art.fillStyle(0xe38b36, 0.9).fillTriangle(x, y - 14, x - 5, y, x + 5, y);
        art.fillStyle(0xffd26f, 0.9).fillTriangle(x, y - 9, x - 2, y, x + 3, y);
      } else if (landmark.kind === 'chapel-pillar') {
        art.fillStyle(0x27252d, 0.45).fillEllipse(x, y + 7, 27, 9);
        art.fillStyle(0x706b73, 1).fillRect(x - 8, y - 16, 16, 23);
        art.fillStyle(0x9a9297, 1).fillRect(x - 10, y - 18, 20, 4);
        art.fillStyle(0x4a474f, 1).fillRect(x + 4, y - 15, 4, 21);
      } else {
        art.fillStyle(0x29262d, 0.5).fillEllipse(x, y + 8, 28, 8);
        art.fillStyle(0x69636e, 1).fillTriangle(x - 12, y + 6, x, y - 19, x + 13, y + 6);
        art.fillStyle(0x8c858e, 1).fillRect(x - 11, y + 4, 22, 4);
        art.fillStyle(0x211f27, 1).fillRect(x - 3, y - 2, 6, 10);
      }
    }
  }

  private createInteractiveObjects(): void {
    const definitions: Array<{
      id: ForestObjectId;
      label: string;
      dialogueId: string;
      x: number;
      y: number;
      kind: 'traveler' | 'map' | 'chapel' | 'letter' | 'shrine';
      objective?: string;
      item?: string;
    }> = [
      {
        id: 'forest-map-north',
        label: 'Recover the northern map piece',
        dialogueId: 'forest-map-north',
        x: forestMapItems.mapPieceNorth.x,
        y: forestMapItems.mapPieceNorth.y,
        kind: 'map',
        objective: 'map-piece-north',
        item: 'forest-map-piece-north',
      },
      {
        id: 'forest-map-south',
        label: 'Recover the southern map piece',
        dialogueId: 'forest-map-south',
        x: forestMapItems.mapPieceSouth.x,
        y: forestMapItems.mapPieceSouth.y,
        kind: 'map',
        objective: 'map-piece-south',
        item: 'forest-map-piece-south',
      },
      {
        id: 'forest-map-ruins',
        label: 'Recover the ruins map piece',
        dialogueId: 'forest-map-ruins',
        x: forestMapItems.mapPieceRuins.x,
        y: forestMapItems.mapPieceRuins.y,
        kind: 'map',
        objective: 'map-piece-ruins',
        item: 'forest-map-piece-ruins',
      },
      {
        id: 'forest-traveler',
        label: 'Help the Forest Traveler',
        dialogueId: 'forest-traveler',
        x: forestSpawns.traveler.x,
        y: forestSpawns.traveler.y,
        kind: 'traveler',
        objective: 'help-forest-traveler',
      },
      {
        id: 'chapel-inscription',
        label: 'Read the chapel inscription',
        dialogueId: 'chapel-inscription',
        x: forestSpawns.chapelAltar.x - 56,
        y: forestSpawns.chapelAltar.y,
        kind: 'shrine',
      },
      {
        id: 'chapel-puzzle',
        label: 'Examine the Sunken Chapel altar',
        dialogueId: 'chapel-puzzle',
        x: forestSpawns.chapelAltar.x,
        y: forestSpawns.chapelAltar.y,
        kind: 'chapel',
        objective: 'solve-chapel-puzzle',
      },
      {
        id: 'rayen-secret-letter',
        label: 'Read Rayenâ€™s secret letter',
        dialogueId: 'rayen-secret-letter',
        x: forestMapItems.secretLetter.x,
        y: forestMapItems.secretLetter.y,
        kind: 'letter',
        objective: 'find-rayen-letter',
        item: 'rayen-secret-letter',
      },
    ];

    const completed = new Set(this.continueSave?.completedObjectives ?? []);
    for (const definition of definitions) {
      if (definition.id === 'chapel-inscription' && this.chapelInscriptionRead) continue;
      if (definition.item && this.inventory.has(definition.item)) continue;
      if (
        definition.objective &&
        completed.has(definition.objective) &&
        definition.id !== 'chapel-puzzle'
      ) {
        continue;
      }
      const object = new InteractiveObject(this, {
        id: definition.id,
        label: definition.label,
        dialogueId: definition.dialogueId,
        x: definition.x,
        y: definition.y,
        kind: definition.kind,
      });
      this.worldObjects.push(object);
      this.interactionManager.register({
        id: definition.id,
        label: definition.label,
        x: definition.x,
        y: definition.y,
        range: object.range,
        activate: () => object.activate(),
      });
    }
    if (this.travelerMet) this.registerTravelerPack();
  }

  private startInteractionDialogue(id: ForestObjectId): void {
    if (id === 'chapel-puzzle') {
      this.startChapelPuzzle();
      return;
    }
    if (id === 'traveler-pack') {
      this.collectTravelerPack();
      return;
    }
    const dialogueId =
      id === 'forest-traveler' && this.inventory.has('forest-traveler-pack')
        ? 'forest-traveler-return'
        : id;
    const dialogue = getDialogue(dialogueId);
    if (!dialogue) return;
    AudioManager.forGame(this.game).playSfx(this, 'interact');
    this.dialogueManager.start(dialogue, () => {
      if (id === 'forest-traveler') {
        if (this.inventory.has('forest-traveler-pack')) {
          this.questManager.completeObjective('help-forest-traveler');
          this.removeInteractionTarget(id);
        } else if (!this.travelerMet) {
          this.travelerMet = true;
          this.registerTravelerPack();
          this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
        }
      }
      if (id === 'chapel-inscription') {
        this.chapelInscriptionRead = true;
        this.removeInteractionTarget(id);
        this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
      }
      if (id === 'rayen-secret-letter') {
        this.collectItem('rayen-secret-letter', 'find-rayen-letter', id);
      }
      if (id === 'forest-map-north') {
        this.collectItem('forest-map-piece-north', 'map-piece-north', id);
      }
      if (id === 'forest-map-south') {
        this.collectItem('forest-map-piece-south', 'map-piece-south', id);
      }
      if (id === 'forest-map-ruins') {
        this.collectItem('forest-map-piece-ruins', 'map-piece-ruins', id);
      }
    });
  }

  private registerTravelerPack(): void {
    if (
      !this.travelerMet ||
      this.inventory.has('forest-traveler-pack') ||
      this.questManager.getSnapshot()?.completedObjectives.includes('help-forest-traveler')
    ) {
      return;
    }
    const id = 'traveler-pack';
    const x = forestSpawns.traveler.x + 52;
    const y = forestSpawns.traveler.y;
    const object = new InteractiveObject(this, {
      id,
      label: 'Recover the Travelerâ€™s lost pack',
      dialogueId: id,
      x,
      y,
      kind: 'chest',
    });
    this.worldObjects.push(object);
    this.interactionManager.register({
      id,
      label: object.label,
      x,
      y,
      range: object.range,
      activate: () => object.activate(),
    });
  }

  private collectTravelerPack(): void {
    const dialogue = getDialogue('traveler-pack');
    if (!dialogue) return;
    this.dialogueManager.start(dialogue, () => {
      AudioManager.forGame(this.game).playSfx(this, 'collect');
      this.inventory.add('forest-traveler-pack');
      this.removeInteractionTarget('traveler-pack');
      this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
    });
  }

  private registerQueenRescueTarget(): void {
    this.interactionManager.register({
      id: 'queen-aicha',
      label: 'Reach Queen Aicha',
      x: this.queen.x,
      y: this.queen.y,
      range: 82,
      activate: () => this.startQueenRescueDialogue(),
    });
  }

  private startQueenRescueDialogue(): void {
    if (this.queenRescued) return;
    AudioManager.forGame(this.game).playSfx(this, 'interact');
    this.questManager.completeObjective('find-queen-aicha');
    const dialogue = getDialogue(
      this.chapelSolved ? 'queen-rescue' : 'queen-ward-blocked',
    );
    if (!dialogue) return;

    this.dialogueManager.start(dialogue, () => {
      if (!this.chapelSolved) return;
      this.queenRescued = true;
      AudioManager.forGame(this.game).playSfx(this, 'rescue');
      this.queen.clearTint().setAlpha(1);
      this.queen.setPosition(this.knight.x - 30, this.knight.y);
      const body = this.queen.body as Phaser.Physics.Arcade.Body | undefined;
      if (body) {
        body.enable = true;
        body.setVelocity(0, 0);
      }
      this.queen.setCollideWorldBounds(true);
      this.queenWard?.destroy();
      this.queenWard = undefined;
      this.interactionManager.unregister('queen-aicha');
      this.questManager.completeObjective('rescue-queen-aicha');
    });
  }

  private startChapelPuzzle(): void {
    AudioManager.forGame(this.game).playSfx(this, 'interact');
    if (!this.chapelInscriptionRead) {
      const readInscription: DialogueSequence = {
        lines: [{
          speaker: 'Knight Rayen',
          portrait: 'knight',
          expression: 'serious',
          text: 'The altarâ€™s symbols are dormant. I should read the inscription beside it before choosing their order.',
        }],
      };
      this.dialogueManager.start(readInscription);
      return;
    }
    if (this.chapelSolved) {
      const solved: DialogueSequence = {
        lines: [{
          speaker: 'Knight Rayen',
          portrait: 'knight',
          expression: 'happy',
          text: 'The ward is open. Now I can reach Aicha.',
        }],
      };
      this.dialogueManager.start(solved);
      return;
    }

    const correctChoice = (): void => {
      this.chapelSolved = true;
      AudioManager.forGame(this.game).playSfx(this, 'puzzle');
      this.queen.clearTint().setAlpha(1);
      this.queenWard?.destroy();
      this.queenWard = undefined;
      this.questManager.completeObjective('solve-chapel-puzzle');
      this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
    };
    const sequence: DialogueSequence = {
      lines: [{
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'serious',
        text: 'The inscription names three signs. Which order will release the ward around Aicha?',
      }],
      choices: [
        {
          label: 'Moon â†’ Thorn â†’ Stag',
          onSelect: correctChoice,
          lines: [{
            speaker: 'Knight Rayen',
            portrait: 'knight',
            expression: 'surprised',
            text: 'The symbols align. The ward releases with a low stone groan.',
          }],
        },
        {
          label: 'Stag â†’ Moon â†’ Thorn',
          lines: [{
            speaker: 'Knight Rayen',
            portrait: 'knight',
            expression: 'sad',
            text: 'Nothing moves. I should follow the order written in the inscription.',
          }],
        },
        {
          label: 'Thorn â†’ Stag â†’ Moon',
          lines: [{
            speaker: 'Knight Rayen',
            portrait: 'knight',
            expression: 'sad',
            text: 'The symbols remain dark. The inscription must be read from its beginning.',
          }],
        },
      ],
    };
    this.dialogueManager.start(sequence, () => {
      if (this.questManager.getSnapshot()?.completed) this.beginChapterThreeTransition();
    });
  }

  private collectItem(item: string, objective: string, targetId: string): void {
    AudioManager.forGame(this.game).playSfx(this, 'collect');
    this.inventory.add(item);
    this.removeInteractionTarget(targetId);
    this.questManager.completeObjective(objective);
    this.persistSave(this.questManager.getSnapshot()?.completedObjectives ?? []);
  }

  private removeInteractionTarget(id: string): void {
    this.interactionManager.unregister(id);
    const index = this.worldObjects.findIndex((object) => object.id === id);
    if (index < 0) return;
    this.worldObjects[index].destroy();
    this.worldObjects.splice(index, 1);
  }

  private updateQueenCompanion(): void {
    if (!this.queenRescued) return;
    const dx = this.knight.x - this.queen.x;
    const dy = this.knight.y - this.queen.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= 42) {
      this.queen.stop();
    } else {
      const speed = 115;
      this.queen.setMovement((dx / distance) * speed, (dy / distance) * speed);
    }
    this.queen.setDepth(this.queen.y + 1);
  }

  private checkQueenEscort(): void {
    if (!this.queenRescued || this.exitDialogueStarted) return;
    const exit = forestZones.chapterExit;
    const atExit =
      this.knight.x >= exit.x &&
      this.knight.x <= exit.x + exit.width &&
      this.knight.y >= exit.y &&
      this.knight.y <= exit.y + exit.height;
    if (!atExit || Phaser.Math.Distance.Between(
      this.knight.x,
      this.knight.y,
      this.queen.x,
      this.queen.y,
    ) > 92) return;

    const dialogue = getDialogue('queen-safe-trail');
    if (!dialogue) return;
    this.exitDialogueStarted = true;
    this.dialogueManager.start(dialogue, () => {
      this.questManager.completeObjective('escort-queen-to-safety');
    });
  }

  private beginChapterThreeTransition(): void {
    if (this.transitionStarted) return;
    this.transitionStarted = true;
    const save: GameSave = {
      version: 1,
      chapter: 3,
      scene: 'Chapter3Scene',
      playerCharacter: 'knight',
      player: { x: 640, y: 790 },
      completedObjectives: [],
      inventory: [...this.inventory],
      puzzles: this.getPuzzleState(),
      updatedAt: Date.now(),
    };
    SaveManager.save(save);
    this.scene.start('ChapterTransition', {
      chapter: 3,
      title: 'The City of Traitors',
      location: 'Aurelion, the Occupied Capital',
      targetScene: 'Chapter3Scene',
    });
  }

  private persistSave(completedObjectives: string[]): void {
    if (!this.queen) return;
    SaveManager.save({
      version: 1,
      chapter: 2,
      scene: 'Forest',
      playerCharacter: 'knight',
      player: { x: this.knight.x, y: this.knight.y },
      completedObjectives,
      inventory: [...this.inventory],
      puzzles: this.getPuzzleState(),
      updatedAt: Date.now(),
    });
  }

  private getPuzzleState(): Record<string, boolean> {
    return {
      'forest-chapel': this.chapelSolved,
      'chapel-inscription-read': this.chapelInscriptionRead,
      'forest-traveler-met': this.travelerMet,
    };
  }

  private handleJournalKey(event: KeyboardEvent): void {
    if (event.key.toLowerCase() === 'j' && !event.repeat) {
      if (this.dialogueManager?.isActive || this.pauseMenu?.isOpen) return;
      this.questJournal.toggle();
    }
  }

  private handlePauseKey(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'p' && event.key !== 'Escape') return;
    if (event.repeat || this.dialogueManager?.isActive || this.questJournal?.isOpen) return;
    if (event.key.toLowerCase() === 'p' && this.pauseMenu.hasModalOpen) return;
    this.pauseMenu.toggle();
  }

  private drawForest(): void {
    const ground = this.add.graphics().setDepth(-20);
    ground.fillStyle(0x263628, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (let row = 0; row < MAP_ROWS; row += 1) {
      for (let column = 0; column < MAP_COLUMNS; column += 1) {
        const tint = ((column * 13 + row * 7) % 5) === 0 ? 0x354731 : 0x2d3c2e;
        ground.fillStyle(tint, 0.55).fillRect(
          column * TILE_SIZE + ((row + column) % 3) * 2,
          row * TILE_SIZE + ((column + row * 2) % 4) * 2,
          2,
          2,
        );
      }
    }
    for (const path of forestPaths) {
      const x = path.x * TILE_SIZE;
      const y = path.y * TILE_SIZE;
      const width = path.width * TILE_SIZE;
      const height = path.height * TILE_SIZE;
      ground.fillStyle(0x65563e, 0.7).fillRect(x, y, width, height);
      ground.fillStyle(0x88734e, 0.24).fillRect(x, y + 2, width, Math.min(5, height));
      for (let offset = 8; offset < width; offset += 23) {
        ground.fillStyle(0x9b865e, 0.22).fillRect(x + offset, y + height / 2, 5, 2);
      }
    }

    for (const obstacle of forestObstacles) {
      if (obstacle.x === 0 || obstacle.y === 0 ||
          obstacle.x + obstacle.width === MAP_COLUMNS ||
          obstacle.y + obstacle.height === MAP_ROWS) continue;
      const x = obstacle.x * TILE_SIZE;
      const y = obstacle.y * TILE_SIZE;
      const width = obstacle.width * TILE_SIZE;
      const height = obstacle.height * TILE_SIZE;
      const scenery = this.add.graphics().setDepth(y + height);
      if (obstacle.x >= 31) {
        scenery.fillStyle(0x171820, 0.42).fillRect(x + 4, y + 6, width, height);
        scenery.fillStyle(0x5c5861, 1).fillRect(x, y, width, height);
        scenery.fillStyle(0x827b80, 1).fillRect(x, y, width, 4);
        scenery.lineStyle(1, 0xaaa19b, 0.38).strokeRect(x + 2, y + 2, width - 4, height - 4);
      } else {
        scenery.fillStyle(0x121c18, 0.45).fillEllipse(x + width / 2, y + height - 2, width + 16, 15);
        scenery.fillStyle(0x382c23, 1).fillRect(x + width / 2 - 5, y + height / 2, 10, height / 2);
        scenery.fillStyle(0x183022, 1).fillEllipse(x + width / 2, y + height / 2, width + 22, height + 12);
        scenery.fillStyle(0x27452f, 1).fillEllipse(x + width / 2 - 5, y + height / 2 - 5, width, height - 3);
        scenery.fillStyle(0x45623b, 0.9).fillEllipse(x + width / 2 - 8, y + height / 2 - 10, width * 0.55, height * 0.42);
      }
    }
  }
}
