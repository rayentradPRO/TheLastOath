import Phaser from 'phaser';

export class QueenSprite extends Phaser.Physics.Arcade.Sprite {
  private readonly fallbackTexture = 'queen';
  private moving = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    QueenSprite.ensureFallbackTexture(scene);
    super(scene, x, y, 'queen', '0');

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(2.5);
    this.setCollideWorldBounds(true);
    this.body?.setSize(14, 17).setOffset(5, 13);

    this.play('queen-idle', true);
  }

  setMovement(velocityX: number, velocityY: number): void {
    this.moving = velocityX !== 0 || velocityY !== 0;
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    body?.setVelocity(velocityX, velocityY);

    if (velocityX < 0) this.setFlipX(true);
    if (velocityX > 0) this.setFlipX(false);

    if (this.moving) {
      this.play('queen-walk', true);
    } else {
      this.play('queen-idle', true);
    }
  }

  stop(): this {
    this.moving = false;
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    body?.setVelocity(0, 0);
    this.play('queen-idle', true);
    return this;
  }

  get isMoving(): boolean {
    return this.moving;
  }

  get textureKey(): string {
    return this.fallbackTexture;
  }

  static ensureFallbackTexture(scene: Phaser.Scene): void {
    if (scene.anims.exists('queen-idle')) scene.anims.remove('queen-idle');
    if (scene.anims.exists('queen-walk')) scene.anims.remove('queen-walk');
    if (!scene.textures.exists('queen')) {
      const frameW = 24;
      const frameH = 32;
      const frames = 4; // 0: idle1, 1: walkA, 2: idle2/pass, 3: walkB
      const art = scene.make.graphics({ x: 0, y: 0 });

      for (let f = 0; f < frames; f += 1) {
        const ox = f * frameW;
        const bobY = f === 1 || f === 3 ? -1 : f === 2 ? 1 : 0;
        const leftStep = f === 1 ? -1 : f === 3 ? 1 : 0;
        const rightStep = f === 1 ? 1 : f === 3 ? -1 : 0;
        const hemSway = f === 1 ? -1 : f === 3 ? 1 : 0;

        // Ground contact shadow
        art.fillStyle(0x100e17, 0.55).fillEllipse(ox + 12, 30, 15, 4);

        // Dark royal cloak behind shoulders & skirt
        art.fillStyle(0x1f1826, 1).fillRoundedRect(ox + 4 + hemSway, 14 + bobY, 16, 15, 2);

        // Boots (animated stride)
        art.fillStyle(0x2b2233, 1).fillRect(ox + 7, 27 + leftStep, 4, 4);
        art.fillStyle(0x2b2233, 1).fillRect(ox + 13, 27 + rightStep, 4, 4);

        // Burgundy royal gown & lighter crimson center panel
        art.fillStyle(0x7c293e, 1).fillRect(ox + 6 + hemSway, 15 + bobY, 12, 13);
        art.fillStyle(0xb84052, 1).fillRect(ox + 8 + hemSway, 16 + bobY, 8, 12);
        art.fillStyle(0xd15666, 1).fillRect(ox + 10 + hemSway, 17 + bobY, 4, 10);

        // Gold bodice trim, belt & skirt hem
        art.fillStyle(0xe3c170, 1).fillRect(ox + 8, 15 + bobY, 8, 1);
        art.fillStyle(0xd8b462, 1).fillRect(ox + 7, 19 + bobY, 10, 1);
        art.fillStyle(0xc99f4f, 1).fillRect(ox + 6 + hemSway, 27 + bobY, 12, 1);

        // Sleeves & hands
        art.fillStyle(0x6e2336, 1).fillRect(ox + 4, 15 + bobY, 3, 7);
        art.fillStyle(0x6e2336, 1).fillRect(ox + 17, 15 + bobY, 3, 7);
        art.fillStyle(0xf2cca6, 1).fillRect(ox + 4, 21 + bobY, 2, 2);
        art.fillStyle(0xf2cca6, 1).fillRect(ox + 18, 21 + bobY, 2, 2);

        // Flowing chestnut hair (back locks framing shoulders)
        art.fillStyle(0x3b2124, 1).fillRect(ox + 6, 5 + bobY, 12, 12);
        art.fillStyle(0x543033, 1).fillRect(ox + 7, 4 + bobY, 10, 11);

        // Face & expressive eyes
        art.fillStyle(0xf5d0aa, 1).fillRect(ox + 8, 7 + bobY, 8, 8);
        art.fillStyle(0xe3b48c, 1).fillRect(ox + 8, 13 + bobY, 8, 2); // chin shadow
        art.fillStyle(0x231b29, 1).fillRect(ox + 9, 10 + bobY, 2, 2);
        art.fillStyle(0x231b29, 1).fillRect(ox + 13, 10 + bobY, 2, 2);
        art.fillStyle(0xffffff, 0.85).fillRect(ox + 9, 10 + bobY, 1, 1);
        art.fillStyle(0xffffff, 0.85).fillRect(ox + 13, 10 + bobY, 1, 1);

        // Hair fringe
        art.fillStyle(0x4a292c, 1).fillRect(ox + 7, 5 + bobY, 10, 3);
        art.fillStyle(0x693c3f, 1).fillRect(ox + 8, 5 + bobY, 8, 1);

        // Symmetric golden crown with crimson gem
        art.fillStyle(0xd9b35f, 1).fillRect(ox + 7, 3 + bobY, 10, 2);
        art.fillStyle(0xf5d889, 1)
          .fillRect(ox + 7, 1 + bobY, 2, 2)
          .fillRect(ox + 11, 0 + bobY, 2, 3)
          .fillRect(ox + 15, 1 + bobY, 2, 2);
        art.fillStyle(0xb83548, 1).fillRect(ox + 11, 3 + bobY, 2, 1);
      }

      art.generateTexture('queen', frameW * frames, frameH);
      art.destroy();
    }

    const texture = scene.textures.get('queen');
    for (let f = 0; f < 4; f += 1) {
      texture.add(String(f), 0, f * 24, 0, 24, 32);
    }


    if (!scene.anims.exists('queen-idle')) {
      scene.anims.create({
        key: 'queen-idle',
        frames: [
          { key: 'queen', frame: 0 },
          { key: 'queen', frame: 2 },
        ],
        frameRate: 2.5,
        repeat: -1,
      });
    }

    if (!scene.anims.exists('queen-walk')) {
      scene.anims.create({
        key: 'queen-walk',
        frames: [
          { key: 'queen', frame: 1 },
          { key: 'queen', frame: 0 },
          { key: 'queen', frame: 3 },
          { key: 'queen', frame: 2 },
        ],
        frameRate: 8,
        repeat: -1,
      });
    }
  }
}