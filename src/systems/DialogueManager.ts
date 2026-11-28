import Phaser from 'phaser';
import type { DialogueChoice, DialogueSequence } from '../data/dialogues';
import { DialogueBox } from '../ui/DialogueBox';
import { AudioManager } from './AudioManager';

export class DialogueManager {
  private sequence?: DialogueSequence;
  private completion?: () => void;
  private lineIndex = 0;
  private choiceIndex = 0;
  private choosing = false;

  constructor(private readonly scene: Phaser.Scene, private readonly box: DialogueBox) {
    scene.input.keyboard!.on('keydown', this.handleKeyDown, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.keyboard!.off('keydown', this.handleKeyDown, this);
    });
  }

  get isActive(): boolean {
    return this.sequence !== undefined;
  }

  start(sequence: DialogueSequence, onComplete?: () => void): void {
    if (this.isActive) return;
    this.sequence = sequence;
    this.completion = onComplete;
    this.lineIndex = 0;
    this.choiceIndex = 0;
    this.choosing = false;
    this.showCurrentLine();
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.isActive) return;
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      this.close(false);
      return;
    }
    if (this.choosing) {
      if (key === 'arrowup' || key === 'arrowleft') this.moveChoice(-1);
      if (key === 'arrowdown' || key === 'arrowright') this.moveChoice(1);
      if (key === 'e' || key === ' ') this.selectChoice();
      return;
    }
    if (key !== 'e' && key !== ' ') return;
    if (this.box.isTyping) {
      this.box.finishTyping();
      return;
    }

    AudioManager.forGame(this.scene.game).playSfx(this.scene, 'dialogue');
    this.lineIndex += 1;
    if (this.lineIndex < (this.sequence?.lines.length ?? 0)) {
      this.showCurrentLine();
      return;
    }
    if (this.sequence?.choices?.length) {
      this.choosing = true;
      this.box.showChoices(this.sequence.choices, this.choiceIndex);
      return;
    }
    this.close();
  }

  private showCurrentLine(): void {
    const line = this.sequence?.lines[this.lineIndex];
    if (!line) {
      this.close();
      return;
    }
    this.box.showLine(line);
  }

  private moveChoice(delta: number): void {
    const choices = this.sequence?.choices;
    if (!choices?.length) return;
    this.choiceIndex = (this.choiceIndex + delta + choices.length) % choices.length;
    this.box.setSelectedChoice(this.choiceIndex);
  }

  private selectChoice(): void {
    const choices = this.sequence?.choices;
    const choice: DialogueChoice | undefined = choices?.[this.choiceIndex];
    if (!choice) return;
    choice.onSelect?.();
    if (choice.lines?.length) {
      this.sequence = { lines: choice.lines };
      this.lineIndex = 0;
      this.choosing = false;
      this.showCurrentLine();
      return;
    }
    this.close();
  }

  private close(completed = true): void {
    if (!this.sequence) return;
    this.sequence = undefined;
    this.choosing = false;
    this.box.hide();
    const completion = this.completion;
    this.completion = undefined;
    if (completed) completion?.();
  }
}
