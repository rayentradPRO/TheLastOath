import Phaser from 'phaser';
import { InteractionPrompt } from '../ui/InteractionPrompt';

export type InteractionTarget = {
  id: string;
  label: string;
  x: number;
  y: number;
  range: number;
  activate: () => void;
};

export class InteractionManager {
  private readonly targets: InteractionTarget[] = [];
  private nearest?: InteractionTarget;
  private interactionPending = false;
  private enabled = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly prompt: InteractionPrompt,
    keyboard: Phaser.Input.Keyboard.KeyboardPlugin,
    private readonly startDialogue: (id: string) => void,
    private readonly isDialogueActive: () => boolean,
  ) {
    scene.events.on('interact', this.startDialogue, this);
    keyboard.on('keydown', this.handleKeyDown, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown', this.handleKeyDown, this);
      scene.events.off('interact', this.startDialogue, this);
    });
  }

  register(target: InteractionTarget): void {
    this.targets.push(target);
  }

  unregister(id: string): void {
    const index = this.targets.findIndex((target) => target.id === id);
    if (index < 0) return;
    this.targets.splice(index, 1);
    if (this.nearest?.id === id) {
      this.nearest = undefined;
      this.prompt.hide();
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.interactionPending = false;
      this.nearest = undefined;
      this.prompt.hide();
    }
  }

  activateNearest(): void {
    if (!this.enabled || this.isDialogueActive() || this.interactionPending || !this.nearest) return;
    const target = this.nearest;
    this.interactionPending = true;
    this.prompt.hide();
    this.scene.time.delayedCall(0, () => {
      this.interactionPending = false;
      if (!this.isDialogueActive()) target.activate();
    });
  }

  update(playerX: number, playerY: number, enabled: boolean): void {
    if (!enabled || !this.enabled) {
      this.nearest = undefined;
      this.prompt.hide();
      return;
    }

    let nearest: InteractionTarget | undefined;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const target of this.targets) {
      const distance = Phaser.Math.Distance.Between(playerX, playerY, target.x, target.y);
      if (distance <= target.range && distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }
    this.nearest = nearest;
    if (nearest) this.prompt.show(playerX, playerY, nearest.label);
    else this.prompt.hide();
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (
      !this.enabled ||
      event.key.toLowerCase() !== 'e' ||
      this.isDialogueActive() ||
      this.interactionPending ||
      !this.nearest
    ) return;

    const target = this.nearest;
    this.interactionPending = true;
    this.prompt.hide();
    this.scene.time.delayedCall(0, () => {
      this.interactionPending = false;
      if (!this.isDialogueActive()) target.activate();
    });
  }
}
