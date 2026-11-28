
export type ChapterDefinition = {
  id: number;
  roman: string;
  title: string;
  location: string;
  playableCharacter: string;
  soundtrack: {
    title: string;
    artist: string;
    usage: string;
  };
};

export const CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: 1,
    roman: 'I',
    title: 'The Queen Without a Kingdom',
    location: 'The Abandoned Keep',
    playableCharacter: 'Queen Aicha',
    soundtrack: {
      title: 'Iris',
      artist: 'Goo Goo Dolls',
      usage: 'Emotional reunion between Aicha and Rayen',
    },
  },
  {
    id: 2,
    roman: 'II',
    title: 'The Forest of Forgotten Promises',
    location: 'The Enchanted Forest',
    playableCharacter: 'Knight Rayen',
    soundtrack: {
      title: 'Ambient forest soundtrack',
      artist: 'Original placeholder',
      usage: 'Forest exploration, mysteries and encounters',
    },
  },
  {
    id: 3,
    roman: 'III',
    title: 'The City of Traitors',
    location: 'The Occupied Capital',
    playableCharacter: 'Knight Rayen',
    soundtrack: {
      title: 'Teenagers',
      artist: 'My Chemical Romance',
      usage: 'Rebellion against the Ashen Order',
    },
  },
  {
    id: 4,
    roman: 'IV',
    title: 'Stairway to the Heavens',
    location: 'The Ancient Mountain',
    playableCharacter: 'Knight Rayen',
    soundtrack: {
      title: 'Stairway to Heaven',
      artist: 'Led Zeppelin',
      usage: 'Discovery of the ancient Covenant and its secrets',
    },
  },
  {
    id: 5,
    roman: 'V',
    title: 'The Last Oath',
    location: 'The Reclaimed Capital',
    playableCharacter: 'Knight Rayen',
    soundtrack: {
      title: 'November Rain',
      artist: "Guns N' Roses",
      usage: 'Final emotional sequence and ending',
    },
  },
];

export function getChapter(id: number): ChapterDefinition {
  return CHAPTERS.find((chapter) => chapter.id === id) ?? CHAPTERS[0];
}
