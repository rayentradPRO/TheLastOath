import Phaser from 'phaser';

const TEXTURE_KEY = 'rayen-player';
const FRAME_WIDTH = 32;
const FRAME_HEIGHT = 40;
const FRAME_COUNT = 4;

export class KnightSprite extends Phaser.Physics.Arcade.Sprite {
  private moving = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    KnightSprite.ensureTextureAndAnimations(scene);
    super(scene, x, y, TEXTURE_KEY, '0');

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(y + 2);
    this.setCollideWorldBounds(true);
    this.body?.setSize(14, 18).setOffset(9, 20);
    this.play('rayen-idle', true);
  }

  setMovement(velocityX: number, velocityY: number): void {
    this.moving = velocityX !== 0 || velocityY !== 0;
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    body?.setVelocity(velocityX, velocityY);

    if (velocityX < 0) this.setFlipX(true);
    else if (velocityX > 0) this.setFlipX(false);

    this.play(this.moving ? 'rayen-walk' : 'rayen-idle', true);
  }

  stop(): this {
    this.moving = false;
    const body = this.body as Phaser.Physics.Arcade.Body | undefined;
    body?.setVelocity(0, 0);
    this.play('rayen-idle', true);
    return this;
  }

  get isMoving(): boolean {
    return this.moving;
  }

  get textureKey(): string {
    return TEXTURE_KEY;
  }

  private static ensureTextureAndAnimations(scene: Phaser.Scene): void {
    if (!scene.textures.exists(TEXTURE_KEY)) {
      const art = scene.make.graphics({ x: 0, y: 0 });
      for (let frame = 0; frame < FRAME_COUNT; frame += 1) {
        this.drawFrame(art, frame * FRAME_WIDTH, frame);
      }
      art.generateTexture(TEXTURE_KEY, FRAME_WIDTH * FRAME_COUNT, FRAME_HEIGHT);
      art.destroy();
    }

    const texture = scene.textures.get(TEXTURE_KEY);
    for (let frame = 0; frame < FRAME_COUNT; frame += 1) {
      const name = String(frame);
      if (!texture.has(name)) {
        texture.add(name, 0, frame * FRAME_WIDTH, 0, FRAME_WIDTH, FRAME_HEIGHT);
      }
    }

    if (!scene.anims.exists('rayen-idle')) {
      scene.anims.create({
        key: 'rayen-idle',
        frames: [
          { key: TEXTURE_KEY, frame: '0' },
          { key: TEXTURE_KEY, frame: '2' },
        ],
        frameRate: 2.2,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('rayen-walk')) {
      scene.anims.create({
        key: 'rayen-walk',
        frames: [
          { key: TEXTURE_KEY, frame: '1' },
          { key: TEXTURE_KEY, frame: '0' },
          { key: TEXTURE_KEY, frame: '3' },
          { key: TEXTURE_KEY, frame: '2' },
        ],
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  private static drawFrame(
    art: Phaser.GameObjects.Graphics,
    offsetX: number,
    frame: number,
  ): void {
    const bob = frame === 1 || frame === 3 ? -1 : frame === 2 ? 1 : 0;
    const leftStep = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const rightStep = -leftStep;
    const capeSway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const px = (x: number, y: number, width: number, height: number, color: number): void => {
      art.fillStyle(color, 1).fillRect(offsetX + x, y + bob, width, height);
    };

    art.fillStyle(0x100d12, 0.58).fillEllipse(offsetX + 16, 37, 19, 5);

    // Boots and articulated greaves.
    px(10, 30 + leftStep, 5, 6, 0x242630);
    px(18, 30 + rightStep, 5, 6, 0x242630);
    px(11, 30 + leftStep, 2, 5, 0x727c8a);
    px(19, 30 + rightStep, 2, 5, 0x727c8a);
    px(9, 35 + leftStep, 7, 2, 0x161820);
    px(17, 35 + rightStep, 7, 2, 0x161820);

    // Dark crimson cape and shaded silver armor.
    px(7 + capeSway, 17, 18, 15, 0x431620);
    px(9 + capeSway, 18, 14, 12, 0x782637);
    px(21 + capeSway, 20, 3, 10, 0x9b3444);
    px(10, 18, 12, 13, 0x343b49);
    px(11, 18, 9, 12, 0x5c6678);
    px(11, 18, 3, 11, 0x929bad);
    px(18, 18, 2, 11, 0x252a34);
    px(10, 16, 13, 3, 0x9ca6b7);
    px(11, 16, 11, 1, 0xd0d5dc);
    px(8, 18, 4, 6, 0x424957);
    px(20, 18, 4, 6, 0x353b47);
    px(14, 20, 5, 8, 0x9b293a);
    px(15, 21, 3, 5, 0xd9b762);
    px(14, 23, 5, 1, 0xd9b762);
    px(10, 28, 12, 2, 0x33231f);
    px(15, 28, 3, 2, 0xe0c36d);

    // Face, composed expression, and chestnut hair.
    px(12, 8, 9, 8, 0xe8b58c);
    px(12, 14, 9, 2, 0xc98e69);
    px(13, 11, 2, 1, 0x211c20);
    px(18, 11, 2, 1, 0x211c20);
    px(10, 4, 13, 5, 0x341e1c);
    px(11, 4, 11, 4, 0x523025);
    px(12, 4, 3, 2, 0x754736);
    px(18, 4, 3, 2, 0x754736);
    px(11, 8, 11, 2, 0x40241f);
    px(10, 8, 2, 7, 0x321d1b);
    px(21, 8, 2, 7, 0x321d1b);
  }
}
