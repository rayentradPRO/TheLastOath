# Audio assets

Music cues can use authorized local MP3s placed in this directory. The audio
manager supports looping, volume controls, smooth crossfades, and synthesized
fallbacks. Sound effects currently use synthesized cues.

Set each music source's relative public URL in `src/content/audio.ts` (for
example, `assets/audio/iris-instrumental.mp3`). Vite copies files from `public/`
into production builds. Only include recordings you are authorized to use and
distribute. Chapter soundtrack metadata remains separate in
`src/content/chapters.ts`.
