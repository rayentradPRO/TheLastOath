import Phaser from 'phaser';
import { getChapter } from '../../content/chapters';
import { AudioManager } from '../../systems/AudioManager';
import { SaveManager } from '../../systems/SaveManager';
import { SettingsModal } from '../../ui/SettingsModal';
import {
  CHRONICLE_THEME,
  createChronicleButton,
  drawChronicleFrame,
  drawRoyalCrest,
} from '../../ui/theme';

export class MainMenuScene extends Phaser.Scene {
  private embers: Phaser.GameObjects.Arc[] = [];
  private menuRoot?: Phaser.GameObjects.Container;
  private chaptersOverlay?: Phaser.GameObjects.Container;
  private settingsModal?: SettingsModal;
  private escHandler?: (event: KeyboardEvent) => void;
  private audioManager!: AudioManager;

  constructor() {
    super('MainMenu');
  }

  preload(): void {
    AudioManager.preload(this);
    // Menu background — served from public/images/menu/last-oath-menu.png
    this.load.image('menu-bg', 'images/menu/last-oath-menu.png');
  }

  create(): void {
    this.embers = [];
    this.chaptersOverlay = undefined;
    this.settingsModal = undefined;
    this.audioManager = AudioManager.forGame(this.game);
    this.audioManager.playMusic(this, 'menu');
    this.input.once('pointerdown', () => this.audioManager.unlock(this));

    this.cameras.main.setBackgroundColor('#0c0b10');
    this.cameras.main.fadeIn(350, 8, 8, 12);

    this.menuRoot = this.add.container(0, 0);
    this.buildMenu();

    const handleEnter = (): void => {
      if (this.settingsModal?.isOpen || this.chaptersOverlay) return;
      this.audioManager.playSfx(this, 'ui');
      const existing = SaveManager.load();
      if (existing) {
        this.scene.start(existing.scene, { continueSave: existing });
      } else {
        this.scene.start('OpeningCinematic');
      }
    };

    this.escHandler = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      if (this.settingsModal?.isOpen) {
        this.settingsModal.close();
        this.settingsModal = undefined;
        return;
      }
      if (this.chaptersOverlay) {
        this.closeChapters();
      }
    };

    this.input.keyboard?.on('keydown-ENTER', handleEnter);
    this.input.keyboard?.on('keydown', this.escHandler);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ENTER', handleEnter);
      if (this.escHandler) {
        this.input.keyboard?.off('keydown', this.escHandler);
      }
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.settingsModal?.close();
      this.settingsModal = undefined;
      this.chaptersOverlay = undefined;
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    const width = this.scale.width;
    const height = this.scale.height;

    for (let i = 0; i < this.embers.length; i += 1) {
      const mote = this.embers[i];
      mote.y -= (9 + (i % 4) * 3) * dt;
      mote.x += Math.sin(mote.y * 0.025 + i) * 6 * dt;
      if (mote.y < 22) {
        mote.y = height - 24;
        mote.x = Phaser.Math.Between(24, Math.max(48, width - 24));
      }
    }
  }

  private handleResize(): void {
    this.buildMenu();
    if (this.chaptersOverlay) {
      this.closeChapters();
      this.showChapters();
    }
  }

  private buildMenu(): void {
    if (!this.menuRoot) return;
    this.menuRoot.removeAll(true);
    this.embers = [];

    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width / 2;
    const compact = width < 520 || height < 540;

    const art = this.add.graphics();

    // ── Background image (if loaded) ──────────────────────────────────────
    if (this.textures.exists('menu-bg')) {
      const bg = this.add.image(centerX, height / 2, 'menu-bg');
      const scale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(scale).setDepth(0);
      this.menuRoot.add(bg);

      // Dark overlay so text & buttons remain readable over any image content
      art.fillStyle(0x05030a, 0.54);
      art.fillRect(0, 0, width, height);
    } else {
      // Fallback: procedural gradient if image not available
      art.fillGradientStyle(0x121019, 0x121019, 0x24121b, 0x0b0a0f, 1);
      art.fillRect(0, 0, width, height);
    }

    // Subtle horizontal lattice lines for parchment texture feel
    art.lineStyle(1, 0xb88f4a, 0.07);
    for (let y = 72; y < height; y += 52) {
      art.lineBetween(24, y, width - 24, y);
    }

    // Vignette — darken the outer edges to focus attention on centre
    art.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.0);
    // Top vignette band
    art.fillStyle(0x000000, 0.35);
    art.fillRect(0, 0, width, height * 0.18);
    // Bottom vignette band
    art.fillRect(0, height * 0.82, width, height * 0.18);
    // Left vignette band
    art.fillRect(0, 0, width * 0.08, height);
    // Right vignette band
    art.fillRect(width * 0.92, 0, width * 0.08, height);

    // Left semi-transparent panel behind button column for legibility
    const panelPad = compact ? 12 : 20;
    const panelW = Math.min(300, Math.max(220, width * 0.52));
    const panelH = height * 0.72;
    const panelX = centerX - panelW / 2;
    const panelY = height * 0.14;
    art.fillStyle(0x05030a, 0.46);
    art.fillRoundedRect(panelX - panelPad, panelY - panelPad,
      panelW + panelPad * 2, panelH + panelPad * 2, 12);

    // Outer & inner gold title frame
    const pad = 18;
    art.lineStyle(1.5, 0xb88f4a, 0.45);
    art.strokeRoundedRect(pad, pad, width - pad * 2, height - pad * 2, 10);
    art.lineStyle(1, 0xb88f4a, 0.22);
    art.strokeRoundedRect(pad + 6, pad + 6, width - (pad + 6) * 2, height - (pad + 6) * 2, 8);

    this.menuRoot.add(art);

    // Floating warm embers — slightly more visible over the dark image
    for (let i = 0; i < 28; i += 1) {
      const mote = this.add.circle(
        Phaser.Math.Between(24, Math.max(48, width - 24)),
        Phaser.Math.Between(24, Math.max(48, height - 24)),
        Phaser.Math.Between(1, 2),
        i % 3 === 0 ? 0xe8c074 : 0x9e3b4e,
        Phaser.Math.FloatBetween(0.18, 0.5),
      );
      this.embers.push(mote);
      this.menuRoot.add(mote);
    }

    // Royal crest with stronger warm aura (more visible over the image)
    const crestW = compact ? 50 : 62;
    const crestH = compact ? 56 : 70;
    const crestY = Math.max(24, height * 0.065);

    const crestAura = this.add
      .circle(centerX, crestY + crestH / 2, crestW * 0.85, 0xd4a656, 0.14);

    this.tweens.add({
      targets: crestAura,
      scale: 1.1,
      alpha: 0.22,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    drawRoyalCrest(art, centerX - crestW / 2, crestY, crestW, crestH);

    // Title & oath tagline — slightly larger, with a soft text shadow effect
    const titleY = crestY + crestH + (compact ? 22 : 28);

    // Shadow pass (offset text for depth)
    const titleShadow = this.add
      .text(centerX + 2, titleY + 2, 'THE LAST OATH', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: compact ? '28px' : '52px',
        color: '#1a0a0d',
        fontStyle: 'bold',
        letterSpacing: compact ? 2 : 5,
      })
      .setOrigin(0.5)
      .setAlpha(0.45);

    const titleText = this.add
      .text(centerX, titleY, 'THE LAST OATH', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: compact ? '28px' : '52px',
        color: '#f5ecda',
        fontStyle: 'bold',
        letterSpacing: compact ? 2 : 5,
      })
      .setOrigin(0.5);

    // Gold decorative rule above subtitle
    const ruleHalf = Math.min(140, width * 0.26);
    art.lineStyle(1, 0xc9a05a, 0.55);
    art.lineBetween(centerX - ruleHalf, titleY + (compact ? 20 : 32),
      centerX + ruleHalf, titleY + (compact ? 20 : 32));

    const subtitleY = titleY + (compact ? 30 : 40);
    const subtitleText = this.add
      .text(centerX, subtitleY, 'Kingdoms fall. Crowns break. My oath remains.', {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: compact ? '12px' : '15px',
        color: '#d4aa6a',
        align: 'center',
      })
      .setOrigin(0.5);

    const ruleHalf2 = Math.min(180, width * 0.32);
    art.lineStyle(1, 0xb88f4a, 0.45);
    art.lineBetween(centerX - ruleHalf2, subtitleY + 18, centerX + ruleHalf2, subtitleY + 18);

    // Primary actions
    const hasSave = SaveManager.hasSave();
    const btnW = Math.min(260, Math.max(196, width * 0.48));
    const btnH = compact ? 38 : 40;
    const stepY = compact ? 46 : 50;
    const firstBtnY = Math.max(subtitleY + 52, height * 0.45);

    const newGameBtn = createChronicleButton(this, {
      x: centerX,
      y: firstBtnY,
      width: btnW,
      height: btnH,
      label: 'NEW GAME',
      fontSize: compact ? '13px' : '14px',
      onClick: () => {
        SaveManager.clear();
        this.scene.start('OpeningCinematic');
      },
    });

    const continueBtn = createChronicleButton(this, {
      x: centerX,
      y: firstBtnY + stepY,
      width: btnW,
      height: btnH,
      label: 'CONTINUE',
      enabled: hasSave,
      fontSize: compact ? '13px' : '14px',
      onClick: () => {
        const save = SaveManager.load();
        if (!save) return;
        this.scene.start(save.scene, { continueSave: save });
      },
    });

    const chaptersBtn = createChronicleButton(this, {
      x: centerX,
      y: firstBtnY + stepY * 2,
      width: btnW,
      height: btnH,
      label: 'CHAPTERS',
      fontSize: compact ? '13px' : '14px',
      onClick: () => this.showChapters(),
    });

    const settingsBtn = createChronicleButton(this, {
      x: centerX,
      y: firstBtnY + stepY * 3,
      width: btnW,
      height: btnH,
      label: 'SETTINGS',
      fontSize: compact ? '13px' : '14px',
      onClick: () => this.showSettings(),
    });

    const footerHint = this.add
      .text(
        centerX,
        height - 28,
        hasSave ? 'ENTER · CONTINUE JOURNEY' : 'ENTER · BEGIN CHAPTER I',
        {
          fontFamily: CHRONICLE_THEME.bodyFont,
          fontSize: '11px',
          color: '#9d875c',
          letterSpacing: 1.5,
        },
      )
      .setOrigin(0.5);

    this.menuRoot.add([
      crestAura,
      titleShadow,
      titleText,
      subtitleText,
      newGameBtn.container,
      continueBtn.container,
      chaptersBtn.container,
      settingsBtn.container,
      footerHint,
    ]);
  }

  private showSettings(): void {
    if (this.settingsModal?.isOpen || this.chaptersOverlay) return;
    this.settingsModal = new SettingsModal(
      this,
      () => {
        this.settingsModal = undefined;
      },
      CHRONICLE_THEME.depth.modal,
    );
  }

  private showChapters(): void {
    if (this.chaptersOverlay || this.settingsModal?.isOpen) return;

    const width = this.scale.width;
    const height = this.scale.height;
    const panelW = Math.min(440, width - 28);
    const panelH = Math.min(420, Math.max(360, height - 28));
    const save = SaveManager.load();
    const unlockedChapter = save?.chapter ?? 1;

    const overlay = this.add.container(0, 0).setDepth(CHRONICLE_THEME.depth.modal);
    const blocker = this.add
      .rectangle(width / 2, height / 2, width, height, 0x050508, 0.74)
      .setInteractive();

    const modal = this.add.container(width / 2, height / 2);
    const frame = this.add.graphics();
    drawChronicleFrame(
      frame,
      -panelW / 2,
      -panelH / 2,
      panelW,
      panelH,
      CHRONICLE_THEME.colors.charcoal,
      0.99,
    );

    const title = this.add
      .text(0, -panelH / 2 + 28, 'CHAPTERS', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '19px',
        color: '#ebd091',
        letterSpacing: 2.5,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(0, -panelH / 2 + 54, 'Select a playable chapter of the chronicle.', {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '11px',
        color: '#c9bc9f',
      })
      .setOrigin(0.5);

    const ch1 = getChapter(1);
    const ch2 = getChapter(2);
    const ch3 = getChapter(3);
    const ch2Unlocked = unlockedChapter >= 2;
    const ch3Unlocked = unlockedChapter >= 3;

    const ch1Label = this.add
      .text(0, -panelH / 2 + 92, `CHAPTER ${ch1.roman}  ·  ${ch1.title}`, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '12px',
        color: '#e5cc91',
      })
      .setOrigin(0.5);

    const ch1Btn = createChronicleButton(this, {
      x: 0,
      y: -panelH / 2 + 124,
      width: panelW - 72,
      height: 38,
      label: `PLAY CHAPTER I (${ch1.playableCharacter.toUpperCase()})`,
      fontSize: '12px',
      onClick: () => {
        this.closeChapters();
        this.scene.start('OpeningCinematic');
      },
    });

    const ch2Label = this.add
      .text(0, -panelH / 2 + 174, `CHAPTER ${ch2.roman}  ·  ${ch2.title}`, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '12px',
        color: ch2Unlocked ? '#e5cc91' : '#746d7b',
      })
      .setOrigin(0.5);

    const ch2Btn = createChronicleButton(this, {
      x: 0,
      y: -panelH / 2 + 206,
      width: panelW - 72,
      height: 38,
      label: ch2Unlocked
        ? `PLAY CHAPTER II (${ch2.playableCharacter.toUpperCase()})`
        : 'LOCKED — COMPLETE CHAPTER I',
      enabled: ch2Unlocked,
      fontSize: '12px',
      onClick: () => {
        this.closeChapters();
        this.scene.start('ChapterTransition', {
          chapter: 2,
          title: ch2.title,
          location: ch2.location,
          targetScene: 'Forest',
          sceneData: { chapterIntro: true },
        });
      },
    });

    const ch3Label = this.add
      .text(0, -panelH / 2 + 256, `CHAPTER ${ch3.roman}  ·  ${ch3.title}`, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '12px',
        color: ch3Unlocked ? '#e5cc91' : '#746d7b',
      })
      .setOrigin(0.5);

    const ch3Btn = createChronicleButton(this, {
      x: 0,
      y: -panelH / 2 + 288,
      width: panelW - 72,
      height: 38,
      label: ch3Unlocked
        ? `PLAY CHAPTER III (${ch3.playableCharacter.toUpperCase()})`
        : 'LOCKED — COMPLETE CHAPTER II',
      enabled: ch3Unlocked,
      fontSize: '12px',
      onClick: () => {
        this.closeChapters();
        this.scene.start('ChapterTransition', {
          chapter: 3,
          title: ch3.title,
          location: ch3.location,
          targetScene: 'Chapter3Scene',
        });
      },
    });

    const closeBtn = createChronicleButton(this, {
      x: 0,
      y: panelH / 2 - 36,
      width: Math.min(200, panelW - 80),
      height: 38,
      label: 'CLOSE',
      fontSize: '14px',
      onClick: () => this.closeChapters(),
    });

    modal.add([
      frame,
      title,
      subtitle,
      ch1Label,
      ch1Btn.container,
      ch2Label,
      ch2Btn.container,
      ch3Label,
      ch3Btn.container,
      closeBtn.container,
    ]);
    overlay.add([blocker, modal]);
    this.chaptersOverlay = overlay;
  }

  private closeChapters(): void {
    this.chaptersOverlay?.destroy(true);
    this.chaptersOverlay = undefined;
  }
}
