import Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';
import {
  CHRONICLE_THEME,
  createChronicleButton,
  drawChronicleFrame,
} from './theme';

export class SettingsModal {
  private readonly root: Phaser.GameObjects.Container;
  private readonly audio: AudioManager;
  private closed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onClose?: () => void,
    depth = CHRONICLE_THEME.depth.modal,
  ) {
    this.audio = AudioManager.forGame(scene.game);
    this.root = scene.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(depth);

    this.build();

    scene.scale.on(Phaser.Scale.Events.RESIZE, this.rebuild, this);
    scene.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, this.rebuild, this);
    scene.scale.on(Phaser.Scale.Events.LEAVE_FULLSCREEN, this.rebuild, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupListeners, this);
  }

  get isOpen(): boolean {
    return !this.closed;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.cleanupListeners();
    this.root.destroy(true);
    this.onClose?.();
  }

  private cleanupListeners(): void {
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.rebuild, this);
    this.scene.scale.off(Phaser.Scale.Events.ENTER_FULLSCREEN, this.rebuild, this);
    this.scene.scale.off(Phaser.Scale.Events.LEAVE_FULLSCREEN, this.rebuild, this);
  }

  private rebuild(): void {
    if (this.closed) return;
    this.root.removeAll(true);
    this.build();
  }

  private build(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const panelW = Math.min(420, width - 28);
    const panelH = Math.min(372, Math.max(326, height - 28));

    const blocker = this.scene.add
      .rectangle(width / 2, height / 2, width, height, 0x050508, 0.74)
      .setInteractive();

    const modal = this.scene.add.container(width / 2, height / 2);
    const frame = this.scene.add.graphics();
    drawChronicleFrame(
      frame,
      -panelW / 2,
      -panelH / 2,
      panelW,
      panelH,
      CHRONICLE_THEME.colors.charcoal,
      0.99,
    );

    const title = this.scene.add
      .text(0, -panelH / 2 + 28, 'SETTINGS', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '19px',
        color: '#ebd091',
        letterSpacing: 2.5,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const subtitle = this.scene.add
      .text(
        0,
        -panelH / 2 + 54,
        'Adjust the chronicle’s music, sound effects, and display.',
        {
          fontFamily: CHRONICLE_THEME.bodyFont,
          fontSize: '11px',
          align: 'center',
          color: '#c9bc9f',
          wordWrap: { width: panelW - 44 },
        },
      )
      .setOrigin(0.5);

    const controls: Phaser.GameObjects.GameObject[] = [frame, title, subtitle];

    const settingButton = (
      x: number,
      y: number,
      text: string,
      action: () => void,
      btnWidth = 30,
    ): Phaser.GameObjects.Text => {
      const button = this.scene.add
        .text(x, y, text, {
          fontFamily: CHRONICLE_THEME.titleFont,
          fontSize: '14px',
          color: '#e8dfce',
          backgroundColor: '#29202a',
          padding: { x: 8, y: 5 },
          align: 'center',
          fixedWidth: btnWidth,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

      button.on('pointerover', () => button.setColor('#f0d28c'));
      button.on('pointerout', () => button.setColor('#e8dfce'));
      button.on('pointerdown', () => {
        this.audio.playSfx(this.scene, 'ui');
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
      const left = this.scene.add
        .text(
          narrow ? 0 : -panelW / 2 + 28,
          narrow ? y - 20 : y,
          label,
          {
            fontFamily: CHRONICLE_THEME.titleFont,
            fontSize: '12px',
            color: '#e5cc91',
            letterSpacing: 1,
          },
        )
        .setOrigin(narrow ? 0.5 : 0, 0.5);

      const meter = this.scene.add.graphics();
      const valueText = this.scene.add
        .text(narrow ? panelW / 2 - 22 : panelW / 2 - 28, y, '', {
          fontFamily: CHRONICLE_THEME.bodyFont,
          fontSize: '11px',
          color: '#dcd0b8',
        })
        .setOrigin(1, 0.5);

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
        meter
          .fillStyle(0x514550, 0.9)
          .fillRoundedRect(meterX, y - 3, meterWidth, 6, 3);
        if (value > 0) {
          meter
            .fillStyle(0xb88f4a, 1)
            .fillRoundedRect(meterX, y - 3, meterWidth * value, 6, 3);
        }
      };
      render();
    };

    const rowStartY = -panelH / 2 + 104;
    const rowStep = 48;

    addVolumeRow(
      'MUSIC',
      rowStartY,
      () => this.audio.getSettings().musicVolume,
      (value) => this.audio.setMusicVolume(value),
    );
    addVolumeRow(
      'SOUND FX',
      rowStartY + rowStep,
      () => this.audio.getSettings().sfxVolume,
      (value) => this.audio.setSfxVolume(value),
    );

    const muteY = rowStartY + rowStep * 2;
    const muteLabel = this.scene.add
      .text(-panelW / 2 + 28, muteY, 'AUDIO', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '12px',
        color: '#e5cc91',
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5);
    const muteButton = settingButton(
      panelW / 2 - 78,
      muteY,
      '',
      () => {
        this.audio.toggleMute();
        renderMute();
      },
      100,
    );
    const renderMute = (): void => {
      muteButton.setText(this.audio.getSettings().muted ? 'MUTED' : 'ON');
    };
    controls.push(muteLabel);
    renderMute();

    const fsY = rowStartY + rowStep * 3;
    const fsLabel = this.scene.add
      .text(-panelW / 2 + 28, fsY, 'DISPLAY', {
        fontFamily: CHRONICLE_THEME.titleFont,
        fontSize: '12px',
        color: '#e5cc91',
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5);
    const fsAvailable = this.scene.scale.fullscreen.available;
    const fsButton = settingButton(
      panelW / 2 - 78,
      fsY,
      fsAvailable
        ? this.scene.scale.isFullscreen
          ? 'FULLSCREEN'
          : 'WINDOWED'
        : 'UNAVAILABLE',
      () => {
        if (!this.scene.scale.fullscreen.available) return;
        this.scene.scale.toggleFullscreen();
      },
      100,
    );
    if (!fsAvailable) {
      fsButton.disableInteractive().setColor('#746d7b');
    }
    controls.push(fsLabel);

    const closeBtn = createChronicleButton(this.scene, {
      x: 0,
      y: panelH / 2 - 36,
      width: Math.min(200, panelW - 80),
      height: 38,
      label: 'CLOSE',
      fontSize: '14px',
      onClick: () => this.close(),
    });
    controls.push(closeBtn.container);

    modal.add(controls);
    this.root.add([blocker, modal]);
  }
}
