import Phaser from 'phaser';
import type { DialogueChoice, DialogueSequence } from '../data/dialogues';
import { DialogueBox } from '../ui/DialogueBox';
import { AudioManager } from './AudioManager';

export class DialogueManager {
  private sequence?: DialogueSequence;
  private completion?: () => void;
  private cancellation?: () => void;
  private lineIndex = 0;
  private choiceIndex = 0;
  private choosing = false;

  constructor(private readonly scene: Phaser.Scene, private readonly box: DialogueBox) {
    this.box.setHandlers({
      onAdvance: () => this.advance(),
      onBack: () => this.goBack(),
      onSkip: () => this.skip(),
      onSelectChoice: (index) => {
        if (!this.isActive || !this.choosing) return;
        this.choiceIndex = index;
        this.selectChoice();
      },
    });
    scene.input.keyboard!.on('keydown', this.handleKeyDown, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.keyboard!.off('keydown', this.handleKeyDown, this);
    });
  }

  get isActive(): boolean {
    return this.sequence !== undefined;
  }

  start(
    sequence: DialogueSequence,
    onComplete?: () => void,
    onCancel?: () => void,
  ): void {
    if (this.isActive) return;
    this.sequence = sequence;
    this.completion = onComplete;
    this.cancellation = onCancel;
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
    if (key === 'backspace' || (!this.choosing && key === 'arrowleft')) {
      this.goBack();
      return;
    }
    if (key === 'x' || key === 'tab') {
      event.preventDefault();
      this.skip();
      return;
    }
    if (this.choosing) {
      if (key === 'arrowup' || key === 'arrowleft' || key === 'w' || key === 'z') {
        this.moveChoice(-1);
      }
      if (key === 'arrowdown' || key === 'arrowright' || key === 's') {
        this.moveChoice(1);
      }
      if (key === 'e' || key === ' ' || key === 'enter') this.selectChoice();
      return;
    }
    if (key !== 'e' && key !== ' ' && key !== 'enter') return;
    this.advance();
  }

  private advance(): void {
    if (!this.isActive || this.choosing) return;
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
      this.box.setNavigationState(this.lineIndex > 0, false);
      this.box.showChoices(this.sequence.choices, this.choiceIndex);
      return;
    }
    this.close();
  }

  private goBack(): void {
    if (!this.isActive) return;
    if (this.choosing) {
      this.choosing = false;
      this.lineIndex = Math.max(0, (this.sequence?.lines.length ?? 1) - 1);
      AudioManager.forGame(this.scene.game).playSfx(this.scene, 'ui');
      this.showCurrentLine();
      return;
    }
    if (this.lineIndex <= 0) return;
    this.lineIndex -= 1;
    AudioManager.forGame(this.scene.game).playSfx(this.scene, 'ui');
    this.showCurrentLine();
  }

  private skip(): void {
    if (!this.isActive || this.choosing) return;
    AudioManager.forGame(this.scene.game).playSfx(this.scene, 'ui');
    if (this.sequence?.choices?.length) {
      this.lineIndex = this.sequence.lines.length;
      this.choosing = true;
      this.box.setNavigationState(this.lineIndex > 0, false);
      this.box.showChoices(this.sequence.choices, this.choiceIndex);
      return;
    }
    this.close(true);
  }

  private showCurrentLine(): void {
    const line = this.sequence?.lines[this.lineIndex];
    if (!line) {
      this.close();
      return;
    }
    this.box.setNavigationState(this.lineIndex > 0, true);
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
    AudioManager.forGame(this.scene.game).playSfx(this.scene, 'ui');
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
    const cancellation = this.cancellation;
    this.completion = undefined;
    this.cancellation = undefined;
    if (completed) completion?.();
    else cancellation?.();
  }
}
