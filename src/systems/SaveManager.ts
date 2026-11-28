export type GameSave = {
  version: 1;
  chapter: number;
  scene: 'Castle' | 'Forest' | 'Chapter3Scene';
  playerCharacter?: 'queen' | 'knight';
  player: { x: number; y: number };
  completedObjectives: string[];
  inventory: string[];
  puzzles: Record<string, boolean>;
  updatedAt: number;
};

const SAVE_KEY = 'the-last-oath-save';

export class SaveManager {
  static hasSave(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  static load(): GameSave | undefined {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return undefined;
      const save = JSON.parse(raw) as Partial<GameSave>;
      if (
        save.version !== 1 ||
        (save.scene !== 'Castle' && save.scene !== 'Forest' && save.scene !== 'Chapter3Scene') ||
        typeof save.chapter !== 'number' ||
        !save.player ||
        typeof save.player.x !== 'number' ||
        typeof save.player.y !== 'number' ||
        !Array.isArray(save.completedObjectives) ||
        !Array.isArray(save.inventory) ||
        typeof save.puzzles !== 'object' ||
        save.puzzles === null
      ) {
        return undefined;
      }
      return {
        version: 1,
        chapter: save.chapter,
        scene: save.scene,
        ...(save.playerCharacter === 'queen' || save.playerCharacter === 'knight'
          ? { playerCharacter: save.playerCharacter }
          : {}),
        player: {
          x: Number.isFinite(save.player.x) ? save.player.x : 640,
          y: Number.isFinite(save.player.y) ? save.player.y : 480,
        },
        completedObjectives: save.completedObjectives.filter(
          (id): id is string => typeof id === 'string',
        ),
        inventory: save.inventory.filter(
          (id): id is string => typeof id === 'string',
        ),
        puzzles: Object.fromEntries(
          Object.entries(save.puzzles).filter(([, value]) => typeof value === 'boolean'),
        ),
        updatedAt: typeof save.updatedAt === 'number' ? save.updatedAt : Date.now(),
      };
    } catch {
      return undefined;
    }
  }

  static save(save: GameSave): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Storage may be unavailable in private or restricted browser contexts.
    }
  }

  static clear(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Storage may be unavailable in private or restricted browser contexts.
    }
  }
}
