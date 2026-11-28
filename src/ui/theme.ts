import Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';

export const CHRONICLE_THEME = {
  depth: {
    hud: 1000,
    prompt: 1100,
    dialogue: 1200,
    toast: 1250,
    journal: 1300,
    modal: 1350,
    controls: 1400,
  },
  colors: {
    burgundy: 0x391b25,
    deepBurgundy: 0x27131b,
    charcoal: 0x15141d,
    obsidian: 0x0c0b10,
    walnut: 0x2a2021,
    parchment: 0xcbb88f,
    parchmentLight: 0xd8c8a4,
    ink: 0x352a25,
    gold: 0xb88f4a,
    paleGold: 0xe0c98e,
    mutedGold: 0x88754f,
    ivory: 0xe8dfce,
    mutedIvory: 0xbdb29e,
    completed: 0x66765c,
    knightSlate: 0x1b2333,
  },
  titleFont: 'Georgia, "Times New Roman", serif',
  bodyFont: 'Georgia, "Times New Roman", serif',
};

export function drawChronicleFrame(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: number,
  fillAlpha = 0.97,
): void {
  const { colors } = CHRONICLE_THEME;
  const inset = Math.min(5, Math.max(2, Math.floor(Math.min(width, height) / 18)));
  graphics.clear();
  graphics.fillStyle(0x08080b, 0.42).fillRect(x + 3, y + 4, width, height);
  graphics.fillStyle(0x211e24, 0.26).fillRect(x + 1, y + 1, width - 2, height - 2);
  graphics.fillStyle(fill, fillAlpha).fillRect(x, y, width, height);
  graphics.lineStyle(1, colors.gold, 0.96).strokeRect(x, y, width, height);
  graphics.lineStyle(1, colors.mutedGold, 0.82)
    .strokeRect(x + inset, y + inset, width - inset * 2, height - inset * 2);

  const corner = Math.min(10, Math.floor(Math.min(width, height) / 4));
  for (const [cx, cy, dx, dy] of [
    [x + 2, y + 2, 1, 1],
    [x + width - 2, y + 2, -1, 1],
    [x + 2, y + height - 2, 1, -1],
    [x + width - 2, y + height - 2, -1, -1],
  ]) {
    graphics.lineStyle(1, colors.paleGold, 0.92);
    graphics.lineBetween(cx, cy, cx + corner * dx, cy);
    graphics.lineBetween(cx, cy, cx, cy + corner * dy);
  }
  graphics.fillStyle(colors.gold, 0.9);
  graphics.fillRect(x + width / 2 - 2, y, 4, 2);
  graphics.fillRect(x + width / 2 - 2, y + height - 2, 4, 2);
}

export function drawRoyalCrest(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const { colors } = CHRONICLE_THEME;
  drawChronicleFrame(graphics, x, y, width, height, colors.deepBurgundy, 0.98);
  const center = x + width / 2;
  const crownY = y + Math.max(7, height * 0.22);
  const crownWidth = Math.min(19, width - 10);
  graphics.fillStyle(colors.paleGold);
  graphics.fillRect(center - crownWidth / 2, crownY + 6, crownWidth, 3);
  graphics.fillRect(center - crownWidth / 2 + 2, crownY + 2, 3, 5);
  graphics.fillRect(center - 1, crownY, 3, 7);
  graphics.fillRect(center + crownWidth / 2 - 5, crownY + 2, 3, 5);
  graphics.fillStyle(colors.gold);
  graphics.fillRect(center - crownWidth / 2 + 3, crownY + 11, crownWidth - 6, 2);
}

export type ChronicleButtonOptions = {
  x: number;
  y: number;
  width: number;
  height?: number;
  label: string;
  enabled?: boolean;
  fontSize?: string;
  onClick: () => void;
};

export type ChronicleButton = {
  container: Phaser.GameObjects.Container;
  setPosition: (x: number, y: number) => void;
  setLabel: (label: string) => void;
};

export function createChronicleButton(
  scene: Phaser.Scene,
  options: ChronicleButtonOptions,
): ChronicleButton {
  const width = options.width;
  const height = options.height ?? 42;
  const enabled = options.enabled ?? true;
  const container = scene.add.container(options.x, options.y);
  const bg = scene.add.graphics();

  const drawBox = (state: 'idle' | 'hover' | 'disabled'): void => {
    bg.clear();
    if (state === 'disabled') {
      bg.fillStyle(0x121118, 0.72);
      bg.fillRoundedRect(-width / 2, -height / 2, width, height, 6);
      bg.lineStyle(1, 0x4b4554, 0.55);
      bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 6);
      return;
    }

    const isHover = state === 'hover';
    bg.fillStyle(isHover ? 0x2a1622 : 0x16141f, 0.96);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 6);
    bg.lineStyle(isHover ? 2 : 1.5, isHover ? 0xf0d28c : 0xb88f4a, isHover ? 1 : 0.85);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 6);
    bg.lineStyle(1, 0xd8b467, isHover ? 0.35 : 0.16);
    bg.strokeRoundedRect(-width / 2 + 3, -height / 2 + 3, width - 6, height - 6, 4);
  };

  drawBox(enabled ? 'idle' : 'disabled');

  const text = scene.add
    .text(0, 0, options.label, {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: options.fontSize ?? '15px',
      color: enabled ? '#efe3c8' : '#746d7b',
      letterSpacing: 2,
    })
    .setOrigin(0.5);

  container.add([bg, text]);
  container.setSize(width, height);

  if (enabled) {
    container.setInteractive({ useHandCursor: true });

    container.on('pointerover', () => {
      drawBox('hover');
      text.setColor('#f7e3ab');
      scene.tweens.killTweensOf(container);
      scene.tweens.add({
        targets: container,
        scaleX: 1.025,
        scaleY: 1.025,
        duration: 90,
        ease: 'Quad.easeOut',
      });
    });

    container.on('pointerout', () => {
      drawBox('idle');
      text.setColor('#efe3c8');
      scene.tweens.killTweensOf(container);
      scene.tweens.add({
        targets: container,
        scaleX: 1,
        scaleY: 1,
        duration: 90,
        ease: 'Quad.easeOut',
      });
    });

    container.on('pointerdown', () => {
      AudioManager.forGame(scene.game).playSfx(scene, 'ui');
      scene.tweens.killTweensOf(container);
      scene.tweens.add({
        targets: container,
        scaleX: 0.98,
        scaleY: 0.98,
        duration: 60,
        yoyo: true,
        onComplete: options.onClick,
      });
    });
  }

  return {
    container,
    setPosition: (x: number, y: number) => container.setPosition(x, y),
    setLabel: (label: string) => text.setText(label),
  };
}
