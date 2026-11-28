import Phaser from 'phaser';

export type KnightExpression = 'neutral' | 'calm' | 'serious' | 'sad' | 'surprised';

const EXPRESSION_FRAME: Record<KnightExpression, number> = {
  neutral: 0,
  calm: 1,
  serious: 2,
  sad: 3,
  surprised: 4,
};

const TEXTURE_KEY = 'knight-world';
const ANIM_KEY = 'knight-world-idle';
const FRAME_W = 32;
const FRAME_H = 40;

export class KnightNPC extends Phaser.GameObjects.Container {
  readonly id = 'sworn-knight';
  readonly label = 'Speak with Knight Rayen';
  readonly dialogueId = 'knight';
  readonly range = 82;

  private readonly highlightRing: Phaser.GameObjects.Graphics;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private isHighlighted = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.setSize(32, 40);

    this.highlightRing = scene.add.graphics();
    this.add(this.highlightRing);

    KnightNPC.ensureTextureAndAnim(scene);
    this.sprite = scene.add.sprite(0, 0, TEXTURE_KEY, 0);
    this.sprite.play(ANIM_KEY);
    this.add(this.sprite);

    this.setDepth(y + 1);
    scene.add.existing(this);
  }

  static getPortraitFrame(expression: KnightExpression = 'neutral'): number {
    return EXPRESSION_FRAME[expression] ?? 0;
  }

  setHighlighted(highlighted: boolean): void {
    if (this.isHighlighted === highlighted) return;
    this.isHighlighted = highlighted;
    this.highlightRing.clear();

    if (highlighted) {
      this.highlightRing.lineStyle(1.5, 0xe3ba6b, 0.85);
      this.highlightRing.strokeRoundedRect(-17, -21, 34, 43, 5);
    }
  }

  activate(): void {
    this.scene.tweens.add({
      targets: this,
      scaleX: 1.06,
      scaleY: 0.94,
      duration: 75,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
    this.scene.events.emit('interact', this.dialogueId);
  }

  private static ensureTextureAndAnim(scene: Phaser.Scene): void {
    if (!scene.textures.exists(TEXTURE_KEY)) {
      const canvas = scene.textures.createCanvas(TEXTURE_KEY, FRAME_W * 2, FRAME_H);
      if (!canvas) return;
      const ctx = canvas.context;
      ctx.imageSmoothingEnabled = false;

      this.drawKnightFrame(ctx, 0, 0);
      this.drawKnightFrame(ctx, FRAME_W, 1);

      canvas.refresh();
      const tex = scene.textures.get(TEXTURE_KEY);
      tex.add(0, 0, 0, 0, FRAME_W, FRAME_H);
      tex.add(1, 0, FRAME_W, 0, FRAME_W, FRAME_H);
    }

    if (!scene.anims.exists(ANIM_KEY)) {
      scene.anims.create({
        key: ANIM_KEY,
        frames: [
          { key: TEXTURE_KEY, frame: 0 },
          { key: TEXTURE_KEY, frame: 1 },
        ],
        frameRate: 2.2,
        repeat: -1,
      });
    }
  }

  private static drawKnightFrame(
    ctx: CanvasRenderingContext2D,
    ox: number,
    bob: number,
  ): void {
    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, y + bob, w, h);
    };

    // Soft ground shadow (unshifted by bob so feet stay planted)
    ctx.fillStyle = 'rgba(10, 9, 16, 0.55)';
    ctx.fillRect(ox + 9, 36, 14, 3);
    ctx.fillRect(ox + 11, 35, 10, 1);

    // Greaves & boots
    px(11, 30, 4, 5, '#262936');
    px(17, 30, 4, 5, '#262936');
    px(11, 30, 1, 5, '#687080');
    px(17, 30, 1, 5, '#687080');
    px(10, 34, 5, 2, '#1c1e28');
    px(17, 34, 5, 2, '#1c1e28');
    px(11, 34, 2, 1, '#8c95a6');
    px(18, 34, 2, 1, '#8c95a6');

    // Crimson cape flowing behind shoulders & right side
    px(8, 17, 16, 14, '#591624');
    px(9, 17, 14, 12, '#872438');
    px(20, 19, 5, 13, '#6e1c2d');
    px(21, 19, 1, 13, '#b8394d');
    px(10, 29, 12, 2, '#47101c');

    // Tapered silver armor torso + belt
    px(11, 17, 10, 13, '#3c4250');
    px(12, 17, 8, 12, '#5a6273');
    px(12, 17, 3, 12, '#8790a1'); // left metallic highlight
    px(19, 17, 2, 12, '#282c38'); // right shadow edge

    // Raised silver gorget collar
    px(11, 15, 10, 2, '#9aa3b5');
    px(12, 15, 8, 1, '#c4cddc');

    // Contoured shoulder pauldrons
    px(8, 17, 3, 7, '#2d313d');
    px(8, 18, 2, 4, '#7d8696');
    px(21, 17, 3, 7, '#2d313d');
    px(22, 18, 1, 4, '#596170');

    // Royal crimson surcoat & gold emblem
    px(14, 19, 4, 8, '#9e2a3c');
    px(15, 21, 2, 4, '#dec074');
    px(14, 22, 4, 1, '#dec074');

    // Leather belt & gold buckle
    px(11, 27, 10, 2, '#38241b');
    px(15, 27, 2, 2, '#d9b66a');

    // Face & expressive dark brows
    px(12, 8, 8, 7, '#ebb78e');
    px(12, 13, 8, 2, '#cf946b');
    px(12, 10, 3, 1, '#241917'); // left brow
    px(17, 10, 3, 1, '#241917'); // right brow
    px(13, 11, 1, 2, '#242e3b'); // left eye
    px(18, 11, 1, 2, '#242e3b'); // right eye

    // Wavy chestnut hair (layered crown, side locks & fringe)
    px(10, 3, 12, 5, '#361d17');
    px(11, 3, 10, 4, '#593225');
    px(12, 3, 3, 2, '#7d4937'); // crown highlight
    px(17, 3, 3, 2, '#7d4937');
    px(11, 7, 9, 2, '#47261c'); // brow fringe
    px(10, 7, 2, 7, '#3d2118'); // left lock
    px(20, 7, 2, 7, '#3d2118'); // right lock
  }
}