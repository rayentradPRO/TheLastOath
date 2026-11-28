import Phaser from 'phaser';

export class MobileControls {
  private readonly root: Phaser.GameObjects.Container;
  private readonly joystickBase: Phaser.GameObjects.Graphics;
  private readonly joystickKnob: Phaser.GameObjects.Graphics;
  private readonly interactButton: Phaser.GameObjects.Graphics;
  private readonly interactLabel: Phaser.GameObjects.Text;
  private vector = new Phaser.Math.Vector2();
  private joystickPointer?: number;
  private interactionPointer = false;
  private visible = false;
  private enabled = true;
  private interactionPointerId?: number;

  constructor(private readonly scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setScrollFactor(0)
      .setDepth(1400).setVisible(false);
    this.joystickBase = scene.add.graphics();
    this.joystickKnob = scene.add.graphics();
    this.interactButton = scene.add.graphics();
    this.interactLabel = scene.add.text(0, 0, 'E', {
      fontFamily: 'Georgia, serif',
      fontSize: '20px',
      color: '#e5cc91',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.root.add([
      this.joystickBase,
      this.joystickKnob,
      this.interactButton,
      this.interactLabel,
    ]);

    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', this.onPointerDown, this);
      scene.input.off('pointermove', this.onPointerMove, this);
      scene.input.off('pointerup', this.onPointerUp, this);
      scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
    this.layout();
  }

  getMovement(): Phaser.Math.Vector2 {
    return this.vector.clone();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.joystickPointer = undefined;
      this.interactionPointerId = undefined;
      this.interactionPointer = false;
      this.vector.set(0, 0);
    }
    this.layout();
  }

  consumeInteraction(): boolean {
    if (!this.enabled) return false;
    const result = this.interactionPointer;
    this.interactionPointer = false;
    return result;
  }

  private layout(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const coarse = this.scene.sys.game.device.input.touch;
    this.visible = this.enabled && (coarse || width < 700);
    this.root.setVisible(this.visible);
    if (!this.visible) return;

    const baseX = 70;
    const baseY = height - 70;
    const buttonX = width - 68;
    const buttonY = height - 72;
    this.joystickBase.clear();
    this.joystickBase.fillStyle(0x15141d, 0.82).fillCircle(baseX, baseY, 52);
    this.joystickBase.lineStyle(2, 0xb88f4a, 0.9).strokeCircle(baseX, baseY, 52);
    this.drawKnob(baseX, baseY);
    this.interactButton.clear();
    this.interactButton.fillStyle(0x15141d, 0.92).fillCircle(buttonX, buttonY, 38);
    this.interactButton.lineStyle(2, 0xb88f4a, 0.95).strokeCircle(buttonX, buttonY, 38);
    this.interactLabel.setPosition(buttonX, buttonY);
  }

  private drawKnob(centerX: number, centerY: number): void {
    const knobX = centerX + this.vector.x * 28;
    const knobY = centerY + this.vector.y * 28;
    this.joystickKnob.clear();
    this.joystickKnob.fillStyle(0x3b3036, 0.96).fillCircle(knobX, knobY, 19);
    this.joystickKnob.lineStyle(2, 0xd1b267, 0.9).strokeCircle(knobX, knobY, 19);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.visible || !this.enabled) return;
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const distanceToStick = Phaser.Math.Distance.Between(pointer.x, pointer.y, 70, height - 70);
    const distanceToButton = Phaser.Math.Distance.Between(pointer.x, pointer.y, width - 68, height - 72);
    if (distanceToStick <= 58) this.joystickPointer = pointer.id;
    if (distanceToButton <= 44) this.interactionPointerId = pointer.id;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.visible || !this.enabled || this.joystickPointer !== pointer.id) return;
    const height = this.scene.scale.height;
    const dx = pointer.x - 70;
    const dy = pointer.y - (height - 70);
    this.vector.set(dx, dy);
    if (this.vector.length() > 28) this.vector.normalize().scale(28);
    this.vector.scale(1 / 28);
    this.drawKnob(70, height - 70);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (this.interactionPointerId === pointer.id) {
      this.interactionPointer = true;
      this.interactionPointerId = undefined;
    }
    if (this.joystickPointer === pointer.id) {
      this.joystickPointer = undefined;
      this.vector.set(0, 0);
      this.drawKnob(70, this.scene.scale.height - 70);
    }
  }
}
