import {
  FORGOTTEN_PROMISES_QUEST,
  LOST_OATH_QUEST,
} from '../content/quests';

export const firstQuest = LOST_OATH_QUEST;
export const secondQuest = FORGOTTEN_PROMISES_QUEST;
export const chapterQuests = {
  1: firstQuest,
  2: secondQuest,
} as const;
