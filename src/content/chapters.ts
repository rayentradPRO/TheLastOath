export type ChapterDefinition = {
  id: number;
  roman: string;
  title: string;
  location: string;
  playableCharacter: string;
};

export const CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: 1,
    roman: 'I',
    title: 'The Queen Without a Kingdom',
    location: 'The Abandoned Keep',
    playableCharacter: 'Queen Aicha',
  },
  {
    id: 2,
    roman: 'II',
    title: 'The Forest of Forgotten Promises',
    location: 'The Enchanted Forest',
    playableCharacter: 'Knight Rayen',
  },
  {
    id: 3,
    roman: 'III',
    title: 'The City of Traitors',
    location: 'The Occupied Capital',
    playableCharacter: 'Knight Rayen',
  },
  {
    id: 4,
    roman: 'IV',
    title: 'Stairway to the Heavens',
    location: 'The Ancient Mountain',
    playableCharacter: 'Knight Rayen',
  },
  {
    id: 5,
    roman: 'V',
    title: 'The Last Oath',
    location: 'The Reclaimed Capital',
    playableCharacter: 'Knight Rayen',
  },
];

export function getChapter(id: number): ChapterDefinition {
  return CHAPTERS.find((chapter) => chapter.id === id) ?? CHAPTERS[0];
}
