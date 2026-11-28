import type { QuestDefinition } from '../systems/QuestManager';

export const LOST_OATH_QUEST: QuestDefinition = {
  id: 'the-lost-oath',
  title: 'The Lost Oath',
  description: 'Uncover the truth of Aurelion’s fall and find the knight who kept his oath.',
  objectives: [
    { id: 'explore-chamber', title: 'Explore the royal chamber' },
    { id: 'read-letter', title: 'Read the ancient letter' },
    { id: 'find-courtyard', title: 'Find the eastern courtyard' },
    { id: 'speak-knight', title: 'Speak with the sworn knight' },
  ],
  discoveries: [
    {
      id: 'queen-letter',
      title: 'A letter to the Queen',
      text: 'The royal council cannot be trusted. The sworn knight waits in the eastern courtyard.',
      objectiveId: 'read-letter',
    },
  ],
};

export const FORGOTTEN_PROMISES_QUEST: QuestDefinition = {
  id: 'the-forgotten-promises',
  title: 'The Forest of Forgotten Promises',
  description: 'As Knight Rayen, search the enchanted forest for Queen Aicha, free her from the chapel ward, then protect her on the road to safety.',
  objectives: [
    { id: 'explore-enchanted-forest', title: 'Explore the enchanted forest' },
    { id: 'find-queen-aicha', title: 'Find Queen Aicha in the Sunken Chapel' },
    { id: 'map-piece-north', title: 'Recover the northern map piece' },
    { id: 'map-piece-south', title: 'Recover the southern map piece' },
    { id: 'map-piece-ruins', title: 'Recover the ruins map piece' },
    { id: 'help-forest-traveler', title: 'Help the Forest Traveler' },
    { id: 'solve-chapel-puzzle', title: 'Solve the Sunken Chapel puzzle' },
    { id: 'rescue-queen-aicha', title: 'Break the ward and rescue Queen Aicha' },
    { id: 'find-rayen-letter', title: 'Discover Rayen’s secret letter' },
    { id: 'escort-queen-to-safety', title: 'Escort Queen Aicha to the eastern trail' },
  ],
  discoveries: [
    {
      id: 'rayen-forest-letter',
      title: 'Rayen’s Secret Letter',
      text: 'A private note from Rayen recalls the promise that first bound him to Aurelion.',
      objectiveId: 'find-rayen-letter',
    },
  ],
};
