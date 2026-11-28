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
  key: string;
  sound?: Phaser.Sound.BaseSound;
  fadeFrameId?: number;
  gain?: GainNode;
  oscillators?: OscillatorNode[];
  noteTimer?: number;
};

type PendingTrack = {
  scene: Phaser.Scene;
  cue: MusicCue;
};

const SETTINGS_KEY = 'the-last-oath-audio-settings';
const CROSSFADE_MS = 1100;

export class AudioManager {
  private static readonly instances = new WeakMap<
    Phaser.Game,
    AudioManager
  >();

  private settings: AudioSettings = {
    musicVolume: 0.34,
    sfxVolume: 0.7,
    muted: false,
  };

  private context?: AudioContext;
  private sfxBus?: GainNode;
  private musicBus?: GainNode;

  private soundManager?: Phaser.Sound.BaseSoundManager;

  private activeTrack?: ActiveTrack;
  private pendingTrack?: PendingTrack;

  private readonly loadingTracks = new Map<string, Promise<boolean>>();
  private readonly failedKeys = new Set<string>();
  private readonly attachedUnlockScenes = new WeakSet<Phaser.Scene>();
  private phaserUnlockListening = false;

  private unlocked = false;
  private unlockInProgress = false;

  private constructor() {
    this.settings = this.loadSettings();
  }

  // --------------------------------------------------
  // INSTANCE
  // --------------------------------------------------

  static forGame(game: Phaser.Game): AudioManager {
    const existing = this.instances.get(game);

    if (existing) return existing;

    const manager = new AudioManager();

    this.instances.set(game, manager);

    return manager;
  }

  // --------------------------------------------------
  // PRELOAD
  // Keep startup non-blocking; music tracks load asynchronously on demand.
  // --------------------------------------------------

  static preload(scene: Phaser.Scene): void {
    const queuedKeys = new Set<string>();

    for (const source of Object.values(SOUND_SOURCES)) {
      if (
        !source.path ||
        scene.cache.audio.exists(source.key) ||
        queuedKeys.has(source.key)
      ) {
        continue;
      }

      scene.load.audio(source.key, source.path);
      queuedKeys.add(source.key);
    }
  }

  // --------------------------------------------------
  // AUDIO UNLOCK
  // Call this from a user interaction.
  // --------------------------------------------------

  unlock(scene: Phaser.Scene): void {
    this.soundManager = scene.sound;
    this.soundManager.mute = this.settings.muted;

    const context = this.ensureContext(scene);

    if (this.soundManager.locked && !this.phaserUnlockListening) {
      this.phaserUnlockListening = true;
      this.soundManager.once(Phaser.Sound.Events.UNLOCKED, () => {
        this.phaserUnlockListening = false;
        this.tryFinishUnlock(scene);
      });
    }

    if (!context) {
      this.tryFinishUnlock(scene);
      return;
    }

    if (context.state === 'running') {
      this.tryFinishUnlock(scene);
      return;
    }

    if (this.unlockInProgress) return;

    this.unlockInProgress = true;

    void context
      .resume()
      .then(() => {
        this.unlockInProgress = false;
        this.tryFinishUnlock(scene);
      })
      .catch((error: unknown) => {
        this.unlockInProgress = false;
        this.unlocked = false;
        console.error('Audio unlock failed:', error);
      });
  }

  private tryFinishUnlock(scene: Phaser.Scene): void {
    const contextRunning = !this.context || this.context.state === 'running';
    const soundReady = !scene.sound.locked;

    if (!contextRunning || !soundReady) {
      this.unlocked = false;
      return;
    }

    this.unlocked = true;
    this.applyBusVolumes();
    this.startPendingTrack();
  }

  private attachUnlockHandlers(scene: Phaser.Scene): void {
    if (this.unlocked || this.attachedUnlockScenes.has(scene)) return;
    this.attachedUnlockScenes.add(scene);

    const onInteract = (): void => {
      this.unlock(scene);
    };

    scene.input.on('pointerdown', onInteract);
    scene.input.keyboard?.on('keydown', onInteract);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', onInteract);
      scene.input.keyboard?.off('keydown', onInteract);
    });
  }

  // --------------------------------------------------
  // MUSIC
  // --------------------------------------------------

  playMusic(scene: Phaser.Scene, cue: MusicCue): void {
    this.soundManager = scene.sound;
    this.soundManager.mute = this.settings.muted;
    this.attachUnlockHandlers(scene);

    const source = MUSIC_SOURCES[cue];

    // Kick off non-blocking background fetch + decode for the requested cue.
    void this.ensureMusicLoaded(scene, source).then((loaded) => {
      if (!loaded || !this.unlocked || !this.pendingTrack) return;

      const pendingSource = MUSIC_SOURCES[this.pendingTrack.cue];
      if (pendingSource.key !== source.key) return;

      // Upgrade from synth fallback (or silence) to the real MP3 once decoded.
      if (!this.activeTrack?.sound || this.activeTrack.key !== source.key) {
        this.startPendingTrack();
      }
    });

    // Keep playing seamlessly if the active MP3 already matches this file key.
    if (this.activeTrack?.sound && this.activeTrack.key === source.key) {
      this.activeTrack.cue = cue;
      this.pendingTrack = { scene, cue };
      return;
    }

    // Don't restart an already active synth cue.
    if (this.activeTrack?.cue === cue) {
      this.pendingTrack = { scene, cue };
      return;
    }

    this.pendingTrack = { scene, cue };

    if (this.unlocked) {
      this.startPendingTrack();
    }
  }

  private ensureMusicLoaded(
    scene: Phaser.Scene,
    source: { key: string; path?: string },
  ): Promise<boolean> {
    if (!source.path) return Promise.resolve(false);
    if (scene.cache.audio.exists(source.key)) return Promise.resolve(true);
    if (this.failedKeys.has(source.key)) return Promise.resolve(false);

    const existing = this.loadingTracks.get(source.key);
    if (existing) return existing;

    const loadPromise = this.loadAudioFile(scene, source.key, source.path)
      .then((ok) => {
        if (!ok) this.failedKeys.add(source.key);
        return ok;
      })
      .catch((error: unknown) => {
        console.warn(`Could not load audio "${source.key}":`, error);
        this.failedKeys.add(source.key);
        return false;
      })
      .finally(() => {
        this.loadingTracks.delete(source.key);
      });

    this.loadingTracks.set(source.key, loadPromise);
    return loadPromise;
  }

  private async loadAudioFile(
    scene: Phaser.Scene,
    key: string,
    relativePath: string,
  ): Promise<boolean> {
    const resolvedUrl =
      typeof document !== 'undefined'
        ? new URL(relativePath, document.baseURI).href
        : relativePath;

    if (scene.sound instanceof Phaser.Sound.WebAudioSoundManager && scene.sound.context) {
      const response = await fetch(resolvedUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${resolvedUrl}`);
      }
      const buffer = await response.arrayBuffer();
      const decoded = await scene.sound.context.decodeAudioData(buffer);
      if (!scene.cache.audio.exists(key)) {
        scene.cache.audio.add(key, decoded);
      }
      return true;
    }

    return new Promise<boolean>((resolve) => {
      const onFileComplete = (completedKey: string): void => {
        if (completedKey !== key) return;
        cleanup();
        resolve(scene.cache.audio.exists(key));
      };
      const onLoadError = (file: { key?: string }): void => {
        if (file?.key !== key) return;
        cleanup();
        resolve(false);
      };
      const cleanup = (): void => {
        scene.load.off(`filecomplete-audio-${key}`, onFileComplete);
        scene.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onLoadError);
      };

      scene.load.on(`filecomplete-audio-${key}`, onFileComplete);
      scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onLoadError);
      scene.load.audio(key, resolvedUrl);
      if (!scene.load.isLoading()) {
        scene.load.start();
      }
    });
  }

  private startPendingTrack(): void {
    if (!this.pendingTrack || !this.unlocked) return;

    const { scene, cue } = this.pendingTrack;
    if (scene.sound.locked) return;

    const source = MUSIC_SOURCES[cue];

    this.soundManager = scene.sound;

    // Keep playing if the active MP3 already uses the same file key.
    if (this.activeTrack?.sound && this.activeTrack.key === source.key) {
      this.activeTrack.cue = cue;
      return;
    }

    // Don't restart the same synth cue if the MP3 isn't cached yet.
    if (
      this.activeTrack?.cue === cue &&
      !this.activeTrack.sound &&
      !scene.cache.audio.exists(source.key)
    ) {
      return;
    }

    // Stop the previous track with a crossfade.
    this.fadeOutCurrentTrack();

    // Prefer the actual MP3 file when cached.
    if (scene.cache.audio.exists(source.key)) {
      try {
        const sound = scene.sound.add(source.key, {
          loop: true,
          volume: 0,
        });

        const track: ActiveTrack = {
          cue,
          key: source.key,
          sound,
        };
        this.activeTrack = track;

        const started = sound.play();
        if (started) {
          sound.setLoop(true);
          this.fadeInSound(track, sound);
          return;
        }

        sound.destroy();
        this.activeTrack = undefined;
      } catch (error) {
        console.error('MP3 playback failed:', error);
      }
    }

    // Fallback to synthesized ambient music while loading or if unavailable.
    this.startSynthTrack(cue, source);
  }

  private fadeInSound(
    track: ActiveTrack,
    sound: Phaser.Sound.BaseSound,
  ): void {
    const targetVolume = this.settings.muted
      ? 0
      : this.settings.musicVolume;

    const startTime = performance.now();

    const animate = (): void => {
      if (this.activeTrack !== track || !sound.isPlaying) {
        track.fadeFrameId = undefined;
        return;
      }

      const elapsed = performance.now() - startTime;
      const progress = Math.min(elapsed / CROSSFADE_MS, 1);
      const eased = progress * progress * (3 - 2 * progress);

      this.setSoundVolume(sound, targetVolume * eased);

      if (progress < 1) {
        track.fadeFrameId = requestAnimationFrame(animate);
      } else {
        track.fadeFrameId = undefined;
      }
    };

    track.fadeFrameId = requestAnimationFrame(animate);
  }

  private fadeOutCurrentTrack(): void {
    const current = this.activeTrack;

    if (!current) return;

    this.activeTrack = undefined;

    if (current.fadeFrameId !== undefined) {
      cancelAnimationFrame(current.fadeFrameId);
      current.fadeFrameId = undefined;
    }

    // Fade out MP3.
    if (current.sound) {
      const sound = current.sound;
      const startTime = performance.now();
      const initialVolume = this.getSoundVolume(sound);

      const animate = (): void => {
        if (!sound.isPlaying) {
          sound.destroy();
          return;
        }

        const elapsed = performance.now() - startTime;
        const progress = Math.min(elapsed / CROSSFADE_MS, 1);
        const eased = progress * progress * (3 - 2 * progress);

        this.setSoundVolume(sound, initialVolume * (1 - eased));

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          sound.stop();
          sound.destroy();
        }
      };

      requestAnimationFrame(animate);
    }

    // Fade out synthesized music.
    if (current.gain && this.context) {
      if (current.noteTimer !== undefined) {
        window.clearInterval(current.noteTimer);
      }

      const now = this.context.currentTime;
      const endTime = now + CROSSFADE_MS / 1000;

      current.gain.gain.cancelScheduledValues(now);
      current.gain.gain.setValueAtTime(current.gain.gain.value, now);
      current.gain.gain.linearRampToValueAtTime(0, endTime);

      for (const oscillator of current.oscillators ?? []) {
        try {
          oscillator.stop(endTime + 0.05);
        } catch {
          // Oscillator already stopped.
        }
      }
    }
  }

  // --------------------------------------------------
  // SYNTHESIZED MUSIC FALLBACK
  // --------------------------------------------------

  private startSynthTrack(
    cue: MusicCue,
    source: (typeof MUSIC_SOURCES)[MusicCue],
  ): void {
    const context = this.context;

    if (!context || context.state !== 'running') {
      return;
    }

    const now = context.currentTime;
    const gain = context.createGain();
    const targetVolume = this.settings.muted
      ? 0
      : this.settings.musicVolume;

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(targetVolume, now + CROSSFADE_MS / 1000);
    gain.connect(context.destination);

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
      if (context.state !== 'running') return;

      const frequency =
        source.frequencies[noteIndex % source.frequencies.length] * 2;
      noteIndex++;

      const note = context.createOscillator();
      const envelope = context.createGain();
      const start = context.currentTime;

      note.type = source.waveform;
      note.frequency.setValueAtTime(frequency, start);

      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(0.09, start + 0.035);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

      note.connect(envelope);
      envelope.connect(gain);
      note.start(start);
      note.stop(start + 0.75);
    };

    playNextNote();

    const noteTimer = window.setInterval(playNextNote, 1200);

    this.activeTrack = {
      cue,
      key: source.key,
      gain,
      oscillators,
      noteTimer,
    };
  }

  // --------------------------------------------------
  // SOUND EFFECTS
  // --------------------------------------------------

  playSfx(scene: Phaser.Scene, cue: SoundCue): void {
    if (!this.unlocked) {
      this.unlock(scene);
    }

    if (this.settings.muted || this.settings.sfxVolume <= 0) {
      return;
    }

    const source = SOUND_SOURCES[cue];

    if (source.path && scene.cache.audio.exists(source.key)) {
      scene.sound.play(source.key, {
        volume: this.settings.sfxVolume,
      });

      return;
    }

    this.playSynthSfx(source);
  }

  private playSynthSfx(
    source: (typeof SOUND_SOURCES)[SoundCue],
  ): void {
    const context = this.ensureContext();
    const bus = this.sfxBus;

    if (!context || !bus || context.state !== 'running') {
      return;
    }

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

  // --------------------------------------------------
  // AUDIO CONTEXT
  // --------------------------------------------------

  private ensureContext(scene?: Phaser.Scene): AudioContext | undefined {
    const phaserContext =
      scene?.sound instanceof Phaser.Sound.WebAudioSoundManager
        ? scene.sound.context
        : undefined;

    if (this.context && (!phaserContext || this.context === phaserContext)) {
      return this.context;
    }

    if (phaserContext) {
      this.context = phaserContext;
    } else if (!this.context) {
      if (
        typeof window === 'undefined' ||
        typeof window.AudioContext !== 'function'
      ) {
        return undefined;
      }

      this.context = new window.AudioContext();
    }

    this.musicBus = this.context.createGain();
    this.musicBus.gain.value = this.settings.muted
      ? 0
      : this.settings.musicVolume;
    this.musicBus.connect(this.context.destination);

    this.sfxBus = this.context.createGain();
    this.sfxBus.gain.value = this.settings.muted
      ? 0
      : this.settings.sfxVolume;
    this.sfxBus.connect(this.context.destination);

    return this.context;
  }

  // --------------------------------------------------
  // VOLUME CONTROL
  // --------------------------------------------------

  setMusicVolume(value: number): void {
    if (!Number.isFinite(value)) {
      throw new RangeError('Music volume must be finite.');
    }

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
    if (!Number.isFinite(value)) {
      throw new RangeError('SFX volume must be finite.');
    }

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

  private applyBusVolumes(): void {
    const muted = this.settings.muted;

    if (this.soundManager) {
      this.soundManager.mute = muted;
    }

    if (this.sfxBus) {
      this.sfxBus.gain.value = muted ? 0 : this.settings.sfxVolume;
    }

    if (this.musicBus) {
      this.musicBus.gain.value = muted ? 0 : this.settings.musicVolume;
    }

    if (this.activeTrack?.gain && this.context) {
      this.activeTrack.gain.gain.setTargetAtTime(
        muted ? 0 : this.settings.musicVolume,
        this.context.currentTime,
        0.05,
      );
    }
  }

  private setSoundVolume(
    sound: Phaser.Sound.BaseSound,
    volume: number,
  ): void {
    if (
      sound instanceof Phaser.Sound.WebAudioSound ||
      sound instanceof Phaser.Sound.HTML5AudioSound
    ) {
      sound.volume = volume;
    }
  }

  private getSoundVolume(sound: Phaser.Sound.BaseSound): number {
    if (
      sound instanceof Phaser.Sound.WebAudioSound ||
      sound instanceof Phaser.Sound.HTML5AudioSound
    ) {
      return sound.volume;
    }

    return this.settings.musicVolume;
  }

  // --------------------------------------------------
  // SETTINGS
  // --------------------------------------------------

  getSettings(): Readonly<AudioSettings> {
    return { ...this.settings };
  }

  private loadSettings(): AudioSettings {
    const defaults: AudioSettings = {
      musicVolume: 0.34,
      sfxVolume: 0.7,
      muted: false,
    };

    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;

      const stored = JSON.parse(raw) as Partial<AudioSettings>;

      return {
        musicVolume:
          typeof stored.musicVolume === 'number' &&
          Number.isFinite(stored.musicVolume)
            ? Phaser.Math.Clamp(stored.musicVolume, 0, 1)
            : defaults.musicVolume,

        sfxVolume:
          typeof stored.sfxVolume === 'number' &&
          Number.isFinite(stored.sfxVolume)
            ? Phaser.Math.Clamp(stored.sfxVolume, 0, 1)
            : defaults.sfxVolume,

        muted:
          typeof stored.muted === 'boolean' ? stored.muted : defaults.muted,
      };
    } catch {
      return defaults;
    }
  }

  private persistSettings(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      console.warn('Audio preferences could not be saved.');
    }
  }
}
