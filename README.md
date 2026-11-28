# The Last Oath

An atmospheric 2D medieval fantasy RPG about loyalty, courage, and reclaiming
Aurelion.

> Kingdoms fall. Crowns break. My oath remains.

## Run and build

Requirements: Node.js and npm.

```sh
npm install
npm run dev
npm run build
npm run preview
```

`npm run build` runs the TypeScript project build before producing the static
site in `dist/`. The Phaser bundle currently triggers Vite's large-chunk
advisory; it is a size warning, not a build failure.

## Controls

- Move: **W/A/S/D**, **Z/Q/S/D**, or the **arrow keys**.
- Interact: **E** or the on-screen touch button.
- Advance dialogue: **E** or **Space**; close dialogue with **Esc**.
- Quest journal: **J**.
- Pause: **P** or **Esc** when no dialogue/journal is open.
- Mobile: virtual joystick and interaction button appear on touch/small screens.

## Story and playable heroes

1. **Chapter I — The Queen Without a Kingdom:** Queen Aicha is playable in the
   abandoned keep. She explores, reads the warning letter, finds the courtyard,
   and reunites with Knight Rayen.
2. **Chapter II — The Forest of Forgotten Promises:** control switches to
   Knight Rayen. He searches the forest for Aicha, finds her held by the Sunken
   Chapel's ward, solves the symbol puzzle, rescues her, and escorts her to the
   eastern trail. Map fragments, a traveler, and Rayen's letter provide
   supporting objectives and story context. Aicha follows Rayen after rescue.
3. Chapters III–V have metadata and a transition destination, but do not yet
   have playable world scenes. Completing Chapter II currently displays the
   Chapter III card and returns to the main menu.

The hero assigned to each chapter is recorded in
[`src/content/chapters.ts`](./src/content/chapters.ts). Chapter I uses the
Queen's world sprite; Chapter II and the planned later chapters use Rayen's.
Portraits are separate from walking sprites.

## Code hierarchy

```text
src/
├── main.ts                         # Creates the Phaser game
├── style.css                       # Page and game host styles
├── content/                        # Chapter, character, and quest definitions
│   ├── chapters.ts                 # Chapter titles, locations, playable hero
│   ├── characters.ts               # Character identity and portrait keys
│   ├── audio.ts                    # Per-scene tracks and synthesized sound cues
│   └── quests.ts                   # Chapter I and II quest definitions
├── data/                           # Dialogue and quest exports
│   ├── dialogues.ts                # Dialogue lines, choices, portrait expressions
│   ├── quests.ts                   # Chapter quest aliases and lookup
│   └── index.ts                    # Data barrel exports
├── entities/                       # Reusable world characters and objects
│   ├── QueenSprite.ts              # Queen Aicha's animated walking sprite
│   ├── KnightSprite.ts             # Rayen's animated, controllable sprite
│   ├── KnightNPC.ts                # Rayen as an NPC in Chapter I
│   ├── InteractiveObject.ts        # Drawn objects and interaction events
│   └── index.ts                    # Entity barrel exports
├── game/
│   ├── config.ts                   # Phaser renderer, physics, and scene list
│   ├── maps/
│   │   ├── castle.ts               # Castle dimensions, walls, pillars, banners
│   │   └── forest.ts               # Forest dimensions, paths, obstacles, zones
│   └── scenes/
│       ├── MainMenuScene.ts        # New Game, Continue, settings
│       ├── OpeningCinematicScene.ts# Opening story sequence
│       ├── CastleScene.ts          # Chapter I gameplay as Queen Aicha
│       ├── ForestScene.ts          # Chapter II gameplay as Knight Rayen
│       ├── ChapterTransitionScene.ts
│       ├── EndingScene.ts
│       └── index.ts                # Scene barrel exports
├── systems/                        # State and gameplay managers
│   ├── AudioManager.ts             # Music crossfades, SFX, settings, fallbacks
│   ├── DialogueManager.ts          # Typewriter dialogue and choices
│   ├── InteractionManager.ts       # Nearby targets and activation
│   ├── QuestManager.ts             # Quest objectives and discoveries
│   ├── SaveManager.ts              # LocalStorage save validation/persistence
│   └── index.ts                    # System barrel exports
└── ui/                             # HUD, overlays, and touch controls
    ├── ChapterHeader.ts
    ├── DialogueBox.ts
    ├── InteractionPrompt.ts
    ├── MobileControls.ts
    ├── PauseMenu.ts
    ├── QuestJournal.ts
    ├── QuestTracker.ts
    └── theme.ts                    # Shared medieval palette and frame helpers

public/
└── assets/
    ├── audio/                      # Optional original/licensed local audio
    └── portraits/                  # Queen, knight, and letter dialogue art
scripts/
└── import_portraits.py             # Crop portrait frames from a source sheet
```

## Runtime flow and state

- [`src/game/config.ts`](./src/game/config.ts) registers the scenes.
- A new game starts at the main menu, plays the opening cinematic, then enters
  `CastleScene`. Completing the Chapter I quest starts
  `ChapterTransitionScene`, which routes to `ForestScene` with Rayen as the
  controlled character.
- `ForestScene` restores the saved Knight position, quest objectives, map
  fragments, and chapel puzzle state. After Queen Aicha is rescued, a simple
  follow behavior keeps her near Rayen.
- [`src/systems/SaveManager.ts`](./src/systems/SaveManager.ts) stores the scene,
  chapter, playable-character key, position, objective IDs, inventory IDs, and
  puzzle flags in browser `localStorage`. Older saves without a playable
  character key remain readable.
- `QuestManager`, `DialogueManager`, and `InteractionManager` are reused by
  both gameplay scenes. UI components own their resize and shutdown listeners.
- `AudioManager` selects music by scene, crossfades tracks, synthesizes
  original ambient/SFX fallbacks, and persists music/effects volume and mute
  settings separately from game progress. Configure local audio paths in
  [`src/content/audio.ts`](./src/content/audio.ts); see
  [`public/assets/audio/README.md`](./public/assets/audio/README.md).

## Asset and feature notes

- Dialogue portraits live in `public/assets/portraits/`; procedural world
  sprites are generated by `QueenSprite` and `KnightSprite`. Optional dialogue
  portrait types fall back to existing portrait textures.
- Only include audio you own or are authorized to distribute. The opening and
  ending cues use the configured local MP3; remaining cues use original
  synthesized audio until local assets are configured.
- The current playable scope is Chapters I and II. Dedicated inventory,
  combat, and Chapters III–V gameplay systems remain future work.
- Use original or properly licensed assets when adding art, maps, or audio.

## Deployment

The production output is the static `dist/` directory. Deploy that directory
to any static hosting service that supports single-page applications; the
resulting public URL can then be shared with playtesters.
