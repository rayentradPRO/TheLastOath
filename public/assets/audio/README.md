# Audio assets

The opening and ending cues use the locally supplied MP3 at
`assets/audio/November Rain - Guns N Roses (intro loop).mp3`. Other music and
sound effects use original synthesized audio unless local files are configured.
Make sure you have authorization to include and distribute any audio you add.

To use an original or properly licensed local recording:

1. Put it under `public/assets/audio/music/` or `public/assets/audio/sfx/`.
2. Set its relative public URL in the matching `path` field in
   `src/content/audio.ts` (for example,
   `assets/audio/music/castle-theme.ogg`).
3. Keep the existing cue key; `AudioManager.preload()` loads configured paths
   from the main menu before gameplay.

Music cues are `menu`, `opening`, `castle`, `forest`, and `ending`. Sound
effect cues are `ui`, `interact`, `dialogue`, `step`, `collect`, `puzzle`, and
`rescue`. Use audio you own or are authorized to distribute; do not add
copyrighted reference recordings.
