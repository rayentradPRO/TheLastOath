import Phaser from 'phaser';

export const CHRONICLE_THEME = {
  depth: {
    hud: 1000,
    prompt: 1100,
    dialogue: 1200,
    journal: 1300,
    toast: 1250,
  },
  colors: {
    burgundy: 0x391b25,
    deepBurgundy: 0x27131b,
    charcoal: 0x15141d,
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
