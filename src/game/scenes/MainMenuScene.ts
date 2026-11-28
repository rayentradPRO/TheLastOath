import Phaser from 'phaser';
import { CHRONICLE_THEME, drawRoyalCrest } from '../../ui/theme';
import { SaveManager } from '../../systems/SaveManager';
import { AudioManager } from '../../systems/AudioManager';

export class MainMenuScene extends Phaser.Scene {
  private embers: Phaser.GameObjects.Arc[] = [];
  private settingsOverlay?: Phaser.GameObjects.Container;
  private escHandler?: (event: KeyboardEvent) => void;
  private audioManager!: AudioManager;

  constructor() {
    super('MainMenu');
  }

  preload(): void {
    AudioManager.preload(this);
  }

  create(): void {
    this.embers = [];
    this.settingsOverlay = undefined;
    this.audioManager = AudioManager.forGame(this.game);
    this.audioManager.playMusic(this, 'menu');
    this.input.once('pointerdown', () => this.audioManager.unlock(this));

    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width / 2;
    const compact = width < 520 || height < 540;

    this.cameras.main.setBackgroundColor('#0c0b10');

    // Atmospheric backdrop with royal burgundy tint & subtle lattice lines
    const art = this.add.graphics();
    art.fillGradientStyle(0x121019, 0x121019, 0x24121b, 0x0b0a0f, 1);
    art.fillRect(0, 0, width, height);

    art.lineStyle(1, 0xb88f4a, 0.12);
    for (let y = 72; y < height; y += 52) {
      art.lineBetween(24, y, width - 24, y);
    }

    // Outer & inner gold title frame
    const pad = 18;
    art.lineStyle(1.5, 0xb88f4a, 0.45);
    art.strokeRoundedRect(pad, pad, width - pad * 2, height - pad * 2, 10);
    art.lineStyle(1, 0xb88f4a, 0.2);
    art.strokeRoundedRect(pad + 6, pad + 6, width - (pad + 6) * 2, height - (pad + 6) * 2, 8);

    // Floating warm embers
    for (let i = 0; i < 24; i += 1) {
      const mote = this.add.circle(
        Phaser.Math.Between(24, Math.max(48, width - 24)),
        Phaser.Math.Between(24, Math.max(48, height - 24)),
        Phaser.Math.Between(1, 2),
        i % 3 === 0 ? 0xe8c074 : 0x9e3b4e,
        Phaser.Math.FloatBetween(0.14, 0.4),
      );
      this.embers.push(mote);
    }

    // Royal crest with soft warm aura
    const crestW = compact ? 52 : 64;
    const crestH = compact ? 58 : 72;
    const crestY = Math.max(22, height * 0.075);

    const crestAura = this.add
      .circle(centerX, crestY + crestH / 2, crestW * 0.85, 0xd4a656, 0.1)
      .setDepth(1);

    this.tweens.add({
      targets: crestAura,
      scale: 1.08,
      alpha: 0.16,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    drawRoyalCrest(art, centerX - crestW / 2, crestY, crestW, crestH);

    // Title & oath tagline
    const titleY = crestY + crestH + (compact ? 24 : 30);
    this.add
      .text(centerX, titleY, 'THE LAST OATH', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: compact ? '30px' : '46px',
        color: '#f3e7ce',
        fontStyle: 'bold',
        letterSpacing: compact ? 2 : 4,
      })
      .setOrigin(0.5);

    const subtitleY = titleY + (compact ? 28 : 36);
    this.add
      .text(centerX, subtitleY, 'Kingdoms fall. Crowns break. My oath remains.', {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: compact ? '12px' : '15px',
        color: '#c9a15a',
        align: 'center',
      })
      .setOrigin(0.5);

    // Divider rule beneath tagline
    const ruleHalf = Math.min(180, width * 0.32);
    art.lineStyle(1, 0xb88f4a, 0.5);
    art.lineBetween(centerX - ruleHalf, subtitleY + 18, centerX + ruleHalf, subtitleY + 18);

    // Primary actions
    const hasSave = SaveManager.hasSave();
    const firstBtnY = Math.max(subtitleY + 56, height * 0.47);
    const stepY = compact ? 54 : 62;

    this.makeMenuButton(centerX, firstBtnY, 'NEW GAME', true, () => {
      SaveManager.clear();
      this.scene.start('OpeningCinematic');
    });

    this.makeMenuButton(centerX, firstBtnY + stepY, 'CONTINUE', hasSave, () => {
      const save = SaveManager.load();
      if (!save) return;
      this.scene.start(save.scene, { continueSave: save });
    });

    this.makeMenuButton(centerX, firstBtnY + stepY * 2, 'SETTINGS', true, () => {
      this.showSettings();
    });

    // Subtle footer hint
    this.add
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

    const handleEnter = (): void => {
      if (this.settingsOverlay) return;
      this.audioManager.playSfx(this, 'ui');
      const existing = SaveManager.load();
      if (existing) {
        this.scene.start(existing.scene, { continueSave: existing });
      } else {
        this.scene.start('OpeningCinematic');
      }
    };

    this.escHandler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && this.settingsOverlay) {
        this.closeSettings();
      }
    };

    this.input.keyboard?.on('keydown-ENTER', handleEnter);
    this.input.keyboard?.on('keydown', this.escHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ENTER', handleEnter);
      if (this.escHandler) {
        this.input.keyboard?.off('keydown', this.escHandler);
      }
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

  private makeMenuButton(
    x: number,
    y: number,
    label: string,
    enabled: boolean,
    action: () => void,
  ): Phaser.GameObjects.Container {
    const btnW = Math.min(260, Math.max(190, this.scale.width * 0.52));
    const btnH = 42;

    const container = this.add.container(x, y);
    const bg = this.add.graphics();

    const drawBox = (state: 'idle' | 'hover' | 'disabled') => {
      bg.clear();
      if (state === 'disabled') {
        bg.fillStyle(0x121118, 0.72);
        bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
        bg.lineStyle(1, 0x4b4554, 0.55);
        bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
        return;
      }

      const isHover = state === 'hover';
      bg.fillStyle(isHover ? 0x261621 : 0x16141f, 0.96);
      bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
      bg.lineStyle(isHover ? 2 : 1.5, isHover ? 0xf0d28c : 0xb88f4a, isHover ? 1 : 0.85);
      bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
      bg.lineStyle(1, 0xd8b467, isHover ? 0.35 : 0.15);
      bg.strokeRoundedRect(-btnW / 2 + 3, -btnH / 2 + 3, btnW - 6, btnH - 6, 4);
    };

    drawBox(enabled ? 'idle' : 'disabled');

    const text = this.add
      .text(0, 0, label, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '15px',
        color: enabled ? '#efe3c8' : '#746d7b',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    container.add([bg, text]);
    container.setSize(btnW, btnH);

    if (!enabled) {
      return container;
    }

    container.setInteractive({ useHandCursor: true });

    container.on('pointerover', () => {
      drawBox('hover');
      text.setColor('#f7e3ab');
      this.tweens.add({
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
      this.tweens.add({
        targets: container,
        scaleX: 1,
        scaleY: 1,
        duration: 90,
        ease: 'Quad.easeOut',
      });
    });

    container.on('pointerdown', () => {
      this.audioManager.playSfx(this, 'ui');
      this.tweens.add({
        targets: container,
        scaleX: 0.98,
        scaleY: 0.98,
        duration: 60,
        yoyo: true,
        onComplete: action,
      });
    });

    return container;
  }

  private showSettings(): void {
    if (this.settingsOverlay) return;

    const width = this.scale.width;
    const height = this.scale.height;
    const panelW = Math.min(400, width - 36);
    const panelH = Math.min(318, Math.max(278, height - 32));
    const audio = this.audioManager;

    const overlay = this.add.container(0, 0).setDepth(20);

    // Blocks clicks on buttons behind the modal
    const blocker = this.add
      .rectangle(width / 2, height / 2, width, height, 0x050508, 0.72)
      .setInteractive();

    const modal = this.add.container(width / 2, height / 2);
    const art = this.add.graphics();
    art.fillStyle(0x16141f, 0.99);
    art.fillRoundedRect(-panelW / 2, -panelH / 2, panelW, panelH, 8);
    art.lineStyle(2, 0xc89f54, 0.95);
    art.strokeRoundedRect(-panelW / 2, -panelH / 2, panelW, panelH, 8);
    art.lineStyle(1, 0xc89f54, 0.25);
    art.strokeRoundedRect(-panelW / 2 + 5, -panelH / 2 + 5, panelW - 10, panelH - 10, 6);

    const title = this.add
      .text(0, -panelH / 2 + 28, 'SETTINGS', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '18px',
        color: '#ebd091',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    const info = this.add
      .text(
        0,
        -panelH / 2 + 58,
        'Music and effects use local assets when configured, with original synthesized fallback audio.',
        {
          fontFamily: CHRONICLE_THEME.bodyFont,
          fontSize: '11px',
          align: 'center',
          color: '#dcd0b8',
          lineSpacing: 4,
          wordWrap: { width: panelW - 48 },
        },
      )
      .setOrigin(0.5);

    const controls: Phaser.GameObjects.GameObject[] = [art, title, info];
    const settingButton = (
      x: number,
      y: number,
      text: string,
      action: () => void,
      width = 30,
    ): Phaser.GameObjects.Text => {
      const button = this.add.text(x, y, text, {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '16px',
        color: '#e8dfce',
        backgroundColor: '#29202a',
        padding: { x: 8, y: 4 },
        align: 'center',
        fixedWidth: width,
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      button.on('pointerover', () => button.setColor('#f0d28c'));
      button.on('pointerout', () => button.setColor('#e8dfce'));
      button.on('pointerdown', () => {
        audio.playSfx(this, 'ui');
        action();
      });
      controls.push(button);
      return button;
    };

    const addVolumeRow = (
      label: string,
      y: number,
      getValue: () => number,
      setValue: (value: number) => void,
    ): void => {
      const narrow = panelW < 360;
      const left = this.add.text(
        narrow ? 0 : -panelW / 2 + 28,
        narrow ? y - 22 : y,
        label,
        {
          fontFamily: CHRONICLE_THEME.titleFont,
          fontSize: '12px',
          color: '#e5cc91',
        },
      ).setOrigin(narrow ? 0.5 : 0, 0.5);
      const meter = this.add.graphics();
      const valueText = this.add.text(narrow ? panelW / 2 - 22 : panelW / 2 - 28, y, '', {
        fontFamily: CHRONICLE_THEME.bodyFont,
        fontSize: '11px',
        color: '#dcd0b8',
      }).setOrigin(1, 0.5);
      const minusX = narrow ? -67 : panelW / 2 - 210;
      const meterX = minusX + 25;
      const meterWidth = narrow ? 68 : 75;
      const plusX = meterX + meterWidth + 20;
      settingButton(minusX, y, '−', () => {
        setValue(getValue() - 0.1);
        render();
      });
      settingButton(plusX, y, '+', () => {
        setValue(getValue() + 0.1);
        render();
      });
      controls.push(left, meter, valueText);
      const render = (): void => {
        const value = getValue();
        valueText.setText(`${Math.round(value * 100)}%`);
        meter.clear();
        meter.fillStyle(0x514550, 0.9).fillRoundedRect(meterX, y - 3, meterWidth, 6, 3);
        if (value > 0) {
          meter.fillStyle(0xb88f4a, 1)
            .fillRoundedRect(meterX, y - 3, meterWidth * value, 6, 3);
        }
      };
      render();
    };

    const musicY = -panelH / 2 + 112;
    const sfxY = musicY + 48;
    addVolumeRow(
      'MUSIC',
      musicY,
      () => audio.getSettings().musicVolume,
      (value) => audio.setMusicVolume(value),
    );
    addVolumeRow(
      'SOUND FX',
      sfxY,
      () => audio.getSettings().sfxVolume,
      (value) => audio.setSfxVolume(value),
    );

    const muteLabel = this.add.text(-panelW / 2 + 28, sfxY + 48, 'AUDIO', {
      fontFamily: CHRONICLE_THEME.titleFont,
      fontSize: '12px',
      color: '#e5cc91',
    }).setOrigin(0, 0.5);
    const muteButton = settingButton(panelW / 2 - 76, sfxY + 48, '', () => {
      audio.toggleMute();
      renderMute();
    }, 86);
    const renderMute = (): void => {
      muteButton.setText(audio.getSettings().muted ? 'MUTED' : 'ON');
    };
    controls.push(muteLabel);
    renderMute();

    const closeBtn = this.makeMenuButton(0, panelH / 2 - 36, 'CLOSE', true, () => {
      this.closeSettings();
    });

    controls.push(closeBtn);
    modal.add(controls);
    overlay.add([blocker, modal]);
    this.settingsOverlay = overlay;
  }

  private closeSettings(): void {
    this.settingsOverlay?.destroy(true);
    this.settingsOverlay = undefined;
  }
}