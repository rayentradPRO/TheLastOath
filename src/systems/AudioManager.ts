import Phaser from 'phaser';
import {
  MUSIC_SOURCES,
  SOUND_SOURCES,
  type MusicCue,
  type SoundCue,
} from '../content/audio';

type AudioSettings = {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
};

type ActiveTrack = {
  cue: MusicCue;
  sound?: Phaser.Sound.BaseSound;
  gain?: GainNode;
  oscillators?: OscillatorNode[];
  noteTimer?: number;
};

type PendingTrack = {
  scene: Phaser.Scene;
  cue: MusicCue;
};

const SETTINGS_KEY = 'the-last-oath-audio-settings';
const CROSSFADE_SECONDS = 1.1;

export class AudioManager {
  private static readonly instances = new WeakMap<Phaser.Game, AudioManager>();

  private settings: AudioSettings = {
    musicVolume: 0.34,
    sfxVolume: 0.7,
    muted: false,
  };
  private context?: AudioContext;
  private soundManager?: Phaser.Sound.BaseSoundManager;
  private musicBus?: GainNode;
  private sfxBus?: GainNode;
  private activeTrack?: ActiveTrack;
  private pendingTrack?: PendingTrack;

  private constructor() {
    this.settings = this.loadSettings();
  }

  static forGame(game: Phaser.Game): AudioManager {
    const existing = this.instances.get(game);
    if (existing) return existing;
    const manager = new AudioManager();
    this.instances.set(game, manager);
    return manager;
  }

  static preload(scene: Phaser.Scene): void {
    const queuedKeys = new Set<string>();
    const loadSource = (source: { key: string; path?: string }): void => {
      if (!source.path || scene.cache.audio.exists(source.key) || queuedKeys.has(source.key)) {
        return;
      }
      scene.load.audio(source.key, source.path);
      queuedKeys.add(source.key);
    };
    for (const source of Object.values(MUSIC_SOURCES)) {
      loadSource(source);
    }
    for (const source of Object.values(SOUND_SOURCES)) {
      loadSource(source);
    }
  }

  unlock(scene: Phaser.Scene): void {
    this.soundManager = scene.sound;
    this.soundManager.mute = this.settings.muted;
    const context = this.ensureContext();
    if (!context) {
      this.startPendingAssetTrack();
      return;
    }
    if (context.state === 'running') {
      this.startPendingTrack();
      return;
    }
    void context.resume()
      .then(() => {
        this.applyBusVolumes();
        this.startPendingTrack();
      })
      .catch((error: unknown) => {
        console.warn('Audio could not be enabled by the browser.', error);
        this.startPendingAssetTrack(scene);
      });
  }

  playMusic(scene: Phaser.Scene, cue: MusicCue): void {
    this.soundManager = scene.sound;
    this.soundManager.mute = this.settings.muted;
    this.pendingTrack = { scene, cue };
    if (this.context?.state === 'running') this.startPendingTrack();
  }

  playSfx(scene: Phaser.Scene, cue: SoundCue): void {
    this.unlock(scene);
    if (this.settings.muted) return;

    const source = SOUND_SOURCES[cue];
    if (scene.cache.audio.exists(source.key)) {
      scene.sound.play(source.key, { volume: this.settings.sfxVolume });
      return;
    }
    this.playSynthSfx(source);
  }

  getSettings(): Readonly<AudioSettings> {
    return { ...this.settings };
  }

  setMusicVolume(value: number): void {
    if (!Number.isFinite(value)) throw new RangeError('Music volume must be a finite number.');
    this.settings.musicVolume = Phaser.Math.Clamp(value, 0, 1);
    this.persistSettings();
    this.applyBusVolumes();
    if (this.activeTrack?.sound) {
      this.setSoundVolume(
        this.activeTrack.sound,
        this.settings.muted ? 0 : this.settings.musicVolume,
      );
    }
  }

  setSfxVolume(value: number): void {
    if (!Number.isFinite(value)) throw new RangeError('Sound effects volume must be a finite number.');
    this.settings.sfxVolume = Phaser.Math.Clamp(value, 0, 1);
    this.persistSettings();
    this.applyBusVolumes();
  }

  toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.persistSettings();
    this.applyBusVolumes();
    if (this.activeTrack?.sound) {
      this.setSoundVolume(
        this.activeTrack.sound,
        this.settings.muted ? 0 : this.settings.musicVolume,
      );
    }
    return this.settings.muted;
  }

  private ensureContext(): AudioContext | undefined {
    if (this.context) return this.context;
    if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') {
      return undefined;
    }
    this.context = new window.AudioContext();
    this.musicBus = this.context.createGain();
    this.sfxBus = this.context.createGain();
    this.musicBus.connect(this.context.destination);
    this.sfxBus.connect(this.context.destination);
    this.applyBusVolumes();
    return this.context;
  }

  private startPendingTrack(): void {
    if (!this.pendingTrack || this.context?.state !== 'running') return;
    const { scene, cue } = this.pendingTrack;
    if (this.activeTrack?.cue === cue) return;
    this.fadeOutCurrentTrack(scene);

    const source = MUSIC_SOURCES[cue];
    if (scene.cache.audio.exists(source.key)) {
      const sound = scene.sound.add(source.key, {
        loop: true,
        volume: 0,
      });
      sound.play();
      this.activeTrack = { cue, sound };
      scene.tweens.add({
        targets: sound,
        volume: this.settings.muted ? 0 : this.settings.musicVolume,
        duration: CROSSFADE_SECONDS * 1000,
        ease: 'Sine.InOut',
      });
      return;
    }

    this.startSynthTrack(cue, source);
  }

  private startPendingAssetTrack(scene?: Phaser.Scene): void {
    const pending = this.pendingTrack;
    if (!pending) return;
    const targetScene = scene ?? pending.scene;
    const source = MUSIC_SOURCES[pending.cue];
    if (!targetScene.cache.audio.exists(source.key) || this.activeTrack?.cue === pending.cue) {
      return;
    }
    this.fadeOutCurrentTrack(targetScene);
    const sound = targetScene.sound.add(source.key, {
      loop: true,
      volume: this.settings.muted ? 0 : this.settings.musicVolume,
    });
    sound.play();
    this.activeTrack = { cue: pending.cue, sound };
  }

  private startSynthTrack(
    cue: MusicCue,
    source: (typeof MUSIC_SOURCES)[MusicCue],
  ): void {
    const context = this.context;
    const bus = this.musicBus;
    if (!context || !bus) return;

    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
    gain.connect(bus);

    const oscillators = source.frequencies.map((frequency, index) => {
      const oscillator = context.createOscillator();
      const voiceGain = context.createGain();
      oscillator.type = source.waveform;
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.detune.setValueAtTime(index % 2 === 0 ? -3 : 3, now);
      voiceGain.gain.setValueAtTime(0.12, now);
      oscillator.connect(voiceGain);
      voiceGain.connect(gain);
      oscillator.start(now);
      return oscillator;
    });

    let noteIndex = 0;
    const playNextNote = (): void => {
      const frequency = source.frequencies[noteIndex % source.frequencies.length] * 2;
      noteIndex += 1;
      const note = context.createOscillator();
      const envelope = context.createGain();
      const noteStart = context.currentTime;
      note.type = source.waveform;
      note.frequency.setValueAtTime(frequency, noteStart);
      envelope.gain.setValueAtTime(0.0001, noteStart);
      envelope.gain.exponentialRampToValueAtTime(0.09, noteStart + 0.035);
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.72);
      note.connect(envelope);
      envelope.connect(gain);
      note.start(noteStart);
      note.stop(noteStart + 0.75);
    };
    playNextNote();
    const noteTimer = window.setInterval(playNextNote, 1200);
    this.activeTrack = { cue, gain, oscillators, noteTimer };
  }

  private fadeOutCurrentTrack(scene: Phaser.Scene): void {
    const current = this.activeTrack;
    if (!current) return;

    if (current.sound) {
      scene.tweens.killTweensOf(current.sound);
      scene.tweens.add({
        targets: current.sound,
        volume: 0,
        duration: CROSSFADE_SECONDS * 1000,
        ease: 'Sine.InOut',
        onComplete: () => {
          current.sound?.stop();
          current.sound?.destroy();
        },
      });
    }
    if (current.gain && this.context) {
      if (current.noteTimer !== undefined) window.clearInterval(current.noteTimer);
      const endTime = this.context.currentTime + CROSSFADE_SECONDS;
      current.gain.gain.cancelScheduledValues(this.context.currentTime);
      current.gain.gain.setValueAtTime(current.gain.gain.value, this.context.currentTime);
      current.gain.gain.linearRampToValueAtTime(0, endTime);
      for (const oscillator of current.oscillators ?? []) oscillator.stop(endTime + 0.05);
    }
    this.activeTrack = undefined;
  }

  private playSynthSfx(source: (typeof SOUND_SOURCES)[SoundCue]): void {
    const context = this.ensureContext();
    const bus = this.sfxBus;
    if (!context || !bus) return;

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = source.waveform;
    oscillator.frequency.setValueAtTime(source.startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      source.endFrequency,
      now + source.duration,
    );
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + source.duration);
    oscillator.connect(envelope);
    envelope.connect(bus);
    oscillator.start(now);
    oscillator.stop(now + source.duration + 0.02);
  }

  private applyBusVolumes(): void {
    const volumeScale = this.settings.muted ? 0 : 1;
    if (this.soundManager) this.soundManager.mute = this.settings.muted;
    if (this.musicBus) this.musicBus.gain.value = this.settings.musicVolume * volumeScale;
    if (this.sfxBus) this.sfxBus.gain.value = this.settings.sfxVolume * volumeScale;
  }

  private setSoundVolume(sound: Phaser.Sound.BaseSound, volume: number): void {
    if ('setVolume' in sound && typeof sound.setVolume === 'function') {
      sound.setVolume(volume);
    }
  }

  private loadSettings(): AudioSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return this.settings;
      const stored = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        musicVolume: typeof stored.musicVolume === 'number' && Number.isFinite(stored.musicVolume)
          ? Phaser.Math.Clamp(stored.musicVolume, 0, 1)
          : this.settings.musicVolume,
        sfxVolume: typeof stored.sfxVolume === 'number' && Number.isFinite(stored.sfxVolume)
          ? Phaser.Math.Clamp(stored.sfxVolume, 0, 1)
          : this.settings.sfxVolume,
        muted: typeof stored.muted === 'boolean' ? stored.muted : this.settings.muted,
      };
    } catch (error) {
      console.warn('Audio preferences could not be loaded; defaults will be used.', error);
      return this.settings;
    }
  }

  private persistSettings(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      console.warn('Audio preferences could not be saved in this browser.');
    }
  }
}
