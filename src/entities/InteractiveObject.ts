import Phaser from 'phaser';

export type InteractiveObjectKind =
  | 'bookshelf'
  | 'chest'
  | 'portrait'
  | 'door'
  | 'letter'
  | 'traveler'
  | 'map'
  | 'shrine'
  | 'chapel';

export type InteractiveObjectConfig = {
  id: string;
  label: string;
  dialogueId: string;
  x: number;
  y: number;
  kind: InteractiveObjectKind;
  blocksMovement?: boolean;
};

export class InteractiveObject extends Phaser.GameObjects.Container {
  readonly range = 78;
  readonly blocksMovement: boolean;
  readonly blocker?: Phaser.GameObjects.Rectangle;
  private readonly highlightRing: Phaser.GameObjects.Graphics;
  private isHighlighted = false;

  constructor(scene: Phaser.Scene, readonly config: InteractiveObjectConfig) {
    super(scene, config.x, config.y);
    this.name = config.id;
    this.blocksMovement = config.blocksMovement ?? false;
    this.setSize(48, 42);

    this.highlightRing = scene.add.graphics();
    this.add(this.highlightRing);
    this.add(this.createArtwork(scene, config.kind));

    this.setDepth(config.y);
    scene.add.existing(this);

    if (this.blocksMovement) {
      this.blocker = scene.add
        .rectangle(config.x, config.y + 8, 38, 26)
        .setVisible(false);
      scene.physics.add.existing(this.blocker, true);
    }

    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.blocker?.destroy();
    });
  }

  get id(): string {
    return this.config.id;
  }

  get label(): string {
    return this.config.label;
  }

  setHighlighted(highlighted: boolean): void {
    if (this.isHighlighted === highlighted) return;
    this.isHighlighted = highlighted;
    this.highlightRing.clear();

    if (highlighted) {
      this.highlightRing.lineStyle(2, 0xe3ba6b, 0.85);
      this.highlightRing.strokeRoundedRect(-26, -25, 52, 48, 6);
      this.highlightRing.fillStyle(0xe3ba6b, 0.08);
      this.highlightRing.fillRoundedRect(-26, -25, 52, 48, 6);
    }
  }

  activate(): void {
    this.scene.tweens.add({
      targets: this,
      scaleX: 1.05,
      scaleY: 0.95,
      duration: 75,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
    this.scene.events.emit('interact', this.config.dialogueId);
  }

  private createArtwork(
    scene: Phaser.Scene,
    kind: InteractiveObjectKind,
  ): Phaser.GameObjects.Graphics {
    const art = scene.add.graphics();

    // Shared soft ground shadow under every object
    art.fillStyle(0x0b0a10, 0.52);
    art.fillEllipse(0, 17, 42, 10);

    switch (kind) {
      case 'bookshelf': {
        // Outer oak frame + top crown molding
        art.fillStyle(0x281b18, 1).fillRect(-22, -21, 44, 38);
        art.fillStyle(0x473028, 1).fillRect(-20, -19, 40, 34);
        art.fillStyle(0x9c754e, 1).fillRect(-23, -22, 46, 4); // top cornice
        art.lineStyle(1, 0xc79e6c, 0.7).lineBetween(-22, -21, 22, -21);

        // Shelves
        art.fillStyle(0x8b6846, 1).fillRect(-19, -17, 38, 3);
        art.fillStyle(0x8b6846, 1).fillRect(-19, -3, 38, 3);
        art.fillStyle(0x8b6846, 1).fillRect(-19, 12, 38, 3);

        // Top row books with spine highlights
        art.fillStyle(0x7b3941, 1).fillRect(-16, -13, 7, 10);
        art.fillStyle(0x9e4b55, 1).fillRect(-15, -13, 2, 10);

        art.fillStyle(0xc29d63, 1).fillRect(-7, -14, 6, 11);
        art.fillStyle(0xdec088, 1).fillRect(-6, -14, 2, 11);

        art.fillStyle(0x394250, 1).fillRect(2, -12, 8, 9);
        art.fillStyle(0x556275, 1).fillRect(3, -12, 2, 9);

        art.fillStyle(0x84714a, 1).fillRect(12, -15, 5, 12);
        art.fillStyle(0xa89265, 1).fillRect(13, -15, 1, 12);

        // Middle row books
        art.fillStyle(0x4d302a, 1).fillRect(-14, 1, 8, 11);
        art.fillStyle(0x6e473f, 1).fillRect(-13, 1, 2, 11);

        art.fillStyle(0x3e4950, 1).fillRect(-3, 1, 6, 11);
        art.fillStyle(0x5b6a73, 1).fillRect(-2, 1, 2, 11);

        art.fillStyle(0x9a7848, 1).fillRect(7, 1, 9, 11);
        art.fillStyle(0xbf9961, 1).fillRect(8, 1, 2, 11);
        break;
      }

      case 'chest': {
        // Base shadow & curved lid
        art.fillStyle(0x281c18, 1).fillRect(-22, -7, 44, 23);
        art.fillStyle(0x8c5f37, 1).fillRect(-20, -15, 40, 11);
        art.fillStyle(0xa67446, 1).fillRect(-19, -14, 38, 3); // lid top highlight
        art.fillStyle(0x573827, 1).fillRect(-20, -4, 40, 18);

        // Brass bands & rivets
        art.lineStyle(2.5, 0xc29a56, 0.95).strokeRect(-19, -14, 38, 28);
        art.lineStyle(1.5, 0x382319, 0.9).lineBetween(-19, -4, 19, -4);
        art.fillStyle(0xe0be6d, 1);
        art.fillCircle(-15, -9, 1.5);
        art.fillCircle(15, -9, 1.5);
        art.fillCircle(-15, 1, 1.5);
        art.fillCircle(15, 1, 1.5);

        // Ornate lock plate
        art.fillStyle(0xd6b66b, 1).fillRect(-4, -5, 8, 10);
        art.fillStyle(0x241916, 1).fillCircle(0, 0, 1.5);
        art.fillRect(-1, 0, 2, 3);
        break;
      }

      case 'portrait': {
        // Gilded frame with inner bevel
        art.fillStyle(0x2b1f19, 1).fillRect(-20, -22, 40, 40);
        art.lineStyle(3, 0xc9a86a, 1).strokeRect(-18, -20, 36, 36);
        art.lineStyle(1, 0x6e4d29, 0.9).strokeRect(-15, -17, 30, 30);

        // Canvas backdrop & royal figure
        art.fillStyle(0x3a2832, 1).fillRect(-14, -16, 28, 28);
        art.fillStyle(0x7d3444, 1).fillRect(-11, 2, 22, 10);
        art.fillStyle(0xa8485c, 1).fillRect(-5, 2, 10, 8); // collar trim
        art.fillStyle(0x2d2021, 1).fillRect(-7, -12, 14, 14);
        art.fillStyle(0xf0d4ad, 1).fillRect(-5, -11, 10, 9);
        art.fillStyle(0x24191d, 1).fillRect(-3, -8, 2, 2).fillRect(1, -8, 2, 2); // eyes
        art.fillStyle(0xdec07b, 1).fillRect(-8, -16, 16, 4); // crown accent
        break;
      }

      case 'door': {
        // Stone arch/frame + heavy timber door
        art.fillStyle(0x25222b, 1).fillRect(-22, -22, 44, 42);
        art.lineStyle(1.5, 0x565468, 0.75).strokeRect(-21, -21, 42, 40);
        art.fillStyle(0x6b4730, 1).fillRect(-17, -18, 34, 36);
        art.fillStyle(0x82573b, 1).fillRect(-16, -17, 32, 3); // top beam highlight

        // Recessed panels & brass trim
        art.lineStyle(2, 0xb89152, 0.9).strokeRect(-13, -13, 26, 30);
        art.lineStyle(1, 0x3d2719, 0.9).lineBetween(0, -13, 0, 17);

        // Keyhole & ring handle
        art.fillStyle(0x2b222b, 1).fillRect(-3, -4, 6, 13);
        art.fillStyle(0xdec076, 1).fillCircle(10, 2, 2.5);
        art.lineStyle(1.5, 0xb58d48, 0.95).strokeCircle(10, 5, 3);
        break;
      }

      case 'letter': {
        // Subtle shadow & curled parchment sheet
        art.fillStyle(0x1f1a22, 0.55).fillRect(-15, -13, 33, 29);
        art.fillStyle(0xe8d39e, 1).fillRect(-16, -16, 32, 28);
        art.fillStyle(0xf5e5bc, 1).fillRect(-15, -15, 30, 3); // top paper highlight
        art.lineStyle(1.5, 0xa38556, 0.95).strokeRect(-16, -16, 32, 28);

        // Ink script lines
        art.lineStyle(1, 0x7d6542, 0.85);
        art.lineBetween(-11, -9, 10, -9);
        art.lineBetween(-11, -4, 11, -4);
        art.lineBetween(-11, 1, 7, 1);
        art.lineBetween(-11, 6, 4, 6);

        // Crimson wax seal with gold rim
        art.fillStyle(0x6b2228, 1).fillCircle(7, 9, 5);
        art.fillStyle(0xa83b42, 1).fillCircle(7, 9, 4);
        art.lineStyle(1, 0xd9b66c, 0.85).strokeCircle(7, 9, 4);
        break;
      }

      case 'traveler': {
        art.fillStyle(0x28222b, 1).fillEllipse(0, 9, 24, 18);
        art.fillStyle(0x3e3542, 1).fillRoundedRect(-12, -1, 24, 20, 5);
        art.fillStyle(0x5c4c58, 1).fillRoundedRect(-10, -2, 20, 11, 5);
        art.fillStyle(0xb78a5b, 1).fillRect(-7, 3, 14, 2);
        art.fillStyle(0xe4c49b, 1).fillEllipse(0, -8, 13, 15);
        art.fillStyle(0x3c2b34, 1).fillTriangle(-10, -9, 0, -21, 10, -9);
        art.fillStyle(0x29212a, 1).fillRect(-5, -8, 2, 2).fillRect(3, -8, 2, 2);
        break;
      }

      case 'map': {
        art.fillStyle(0xe8d39e, 1).fillRect(-16, -14, 32, 27);
        art.lineStyle(1.5, 0xa38556, 1).strokeRect(-16, -14, 32, 27);
        art.lineStyle(2, 0x6c7553, 0.9);
        art.lineBetween(-10, 7, -4, 1);
        art.lineBetween(-4, 1, 3, 4);
        art.lineBetween(3, 4, 9, -7);
        art.fillStyle(0x8a352e, 1).fillCircle(9, -7, 3);
        art.fillStyle(0x6a4e2c, 1).fillRect(-12, -10, 7, 1);
        art.fillRect(-12, -7, 5, 1);
        break;
      }

      case 'shrine':
      case 'chapel': {
        art.fillStyle(0x282630, 1).fillRect(-20, -12, 40, 29);
        art.fillStyle(0x68616a, 1).fillRect(-18, -15, 36, 5);
        art.fillStyle(0x817983, 1).fillTriangle(-22, -13, 0, -24, 22, -13);
        art.fillStyle(0x171820, 1).fillRect(-6, -2, 12, 19);
        art.fillStyle(0xb88f4a, 1).fillRect(-1, -20, 2, 10);
        art.fillRect(-5, -17, 10, 2);
        art.lineStyle(1, 0xcbb27c, 0.55).lineBetween(-16, -9, 16, -9);
        break;
      }
    }

    return art;
  }
}