export type MusicCue = 'menu' | 'opening' | 'castle' | 'forest' | 'ending';
export type SoundCue =
  | 'ui'
  | 'interact'
  | 'dialogue'
  | 'step'
  | 'collect'
  | 'puzzle'
  | 'rescue';

type MusicSource = {
  key: string;
  path?: string;
  frequencies: number[];
  waveform: OscillatorType;
};

type SoundSource = {
  key: string;
  path?: string;
  startFrequency: number;
  endFrequency: number;
  duration: number;
  waveform: OscillatorType;
};

export const MUSIC_SOURCES: Record<MusicCue, MusicSource> = {
  menu: {
    key: 'music-november-rain',
    path: 'assets/audio/November Rain - Guns N Roses (intro loop).mp3',
    frequencies: [82.41, 123.47, 164.81],
    waveform: 'sine',
  },
  opening: {
    key: 'music-november-rain',
    path: 'assets/audio/November Rain - Guns N Roses (intro loop).mp3',
    frequencies: [82.41, 123.47, 164.81],
    waveform: 'sine',
  },
  castle: {
    key: 'music-november-rain',
    path: 'assets/audio/November Rain - Guns N Roses (intro loop).mp3',
    frequencies: [82.41, 123.47, 164.81],
    waveform: 'sine',
  },
  forest: {
    key: 'music-november-rain',
    path: 'assets/audio/November Rain - Guns N Roses (intro loop).mp3',
    frequencies: [82.41, 123.47, 164.81],
    waveform: 'sine',
  },
  ending: {
    key: 'music-november-rain',
    path: 'assets/audio/November Rain - Guns N Roses (intro loop).mp3',
    frequencies: [110, 146.83, 164.81, 220],
    waveform: 'sine',
  },
};

export const SOUND_SOURCES: Record<SoundCue, SoundSource> = {
  ui: {
    key: 'sfx-ui',
    startFrequency: 560,
    endFrequency: 740,
    duration: 0.09,
    waveform: 'sine',
  },
  interact: {
    key: 'sfx-interact',
    startFrequency: 430,
    endFrequency: 310,
    duration: 0.13,
    waveform: 'triangle',
  },
  dialogue: {
    key: 'sfx-dialogue',
    startFrequency: 360,
    endFrequency: 520,
    duration: 0.07,
    waveform: 'sine',
  },
  step: {
    key: 'sfx-step',
    startFrequency: 105,
    endFrequency: 72,
    duration: 0.06,
    waveform: 'triangle',
  },
  collect: {
    key: 'sfx-collect',
    startFrequency: 620,
    endFrequency: 930,
    duration: 0.2,
    waveform: 'sine',
  },
  puzzle: {
    key: 'sfx-puzzle',
    startFrequency: 250,
    endFrequency: 520,
    duration: 0.42,
    waveform: 'triangle',
  },
  rescue: {
    key: 'sfx-rescue',
    startFrequency: 330,
    endFrequency: 660,
    duration: 0.55,
    waveform: 'sine',
  },
};
