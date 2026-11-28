export type PortraitExpression = 'neutral' | 'happy' | 'serious' | 'sad' | 'surprised';

export type DialogueLine = {
  speaker: string;
  portrait:
    | 'queen'
    | 'knight'
    | 'letter'
    | 'object'
    | 'traveler'
    | 'commander'
    | 'royal-guard'
    | 'guardian';
  expression?: PortraitExpression;
  text: string;
};

export type DialogueChoice = {
  label: string;
  lines?: DialogueLine[];
  onSelect?: () => void;
};

export type DialogueSequence = {
  lines: DialogueLine[];
  choices?: DialogueChoice[];
};

const letterPages = [
  `To the Queen of Aurelion,

If this letter has reached you, then the kingdom has fallen.

Do not trust the royal council. Do not surrender your crown.`,
  `There is still one person who remembers his oath.

Find your knight in the eastern courtyard.

He has waited long enough.`,
];

const dialogues: Record<string, DialogueSequence> = {
  'rayen-forest-opening': {
    lines: [
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'serious',
        text: 'Aicha’s trail ends in these woods. The Ashen Order left the keep in flames, but I will not let them take her from me.',
      },
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'neutral',
        text: 'The forest paths are broken. I must find the old map, earn the traveler’s trust, and reach the Sunken Chapel.',
      },
    ],
  },
  'ancient-letter': {
    lines: letterPages.map((text) => ({
      speaker: 'Ancient Letter',
      portrait: 'letter' as const,
      expression: 'neutral' as const,
      text,
    })),
  },
  knight: {
    lines: [
      { speaker: 'Knight Rayen', portrait: 'knight', expression: 'serious', text: 'My Queen...' },
      { speaker: 'Queen Aicha', portrait: 'queen', expression: 'serious', text: 'You waited.' },
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'serious',
        text: 'I swore an oath. I never intended to break it.',
      },
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'happy',
        text: 'Then we have a kingdom to reclaim.',
      },
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'neutral',
        text: 'Command me, Your Majesty.',
      },
    ],
  },
  bookshelf: {
    lines: [
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'neutral',
        text: 'The royal histories are here. Someone has searched them in haste.',
      },
    ],
  },
  chest: {
    lines: [
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'surprised',
        text: 'The chest is locked. I will need its key.',
      },
    ],
  },
  portrait: {
    lines: [
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'sad',
        text: 'The last rulers of Aurelion. Their kingdom is not lost while its people endure.',
      },
    ],
  },
  'locked-door': {
    lines: [
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'serious',
        text: 'This door is sealed. I will return when I know what lies beyond it.',
      },
    ],
  },
  'forest-map-north': {
    lines: [{
      speaker: 'Knight Rayen',
      portrait: 'knight',
      expression: 'surprised',
      text: 'A fragment of the old royal survey. This route leads north, toward the chapel road.',
    }],
  },
  'forest-map-south': {
    lines: [{
      speaker: 'Knight Rayen',
      portrait: 'knight',
      expression: 'neutral',
      text: 'Another piece. The trail bends south, toward a traveler’s camp. They may know where Aicha was taken.',
    }],
  },
  'forest-map-ruins': {
    lines: [{
      speaker: 'Knight Rayen',
      portrait: 'knight',
      expression: 'serious',
      text: 'The final fragment marks the Sunken Chapel. If Aicha is anywhere in this forest, it will be there.',
    }],
  },
  'forest-traveler': {
    lines: [
      {
        speaker: 'The Forest Traveler',
        portrait: 'traveler',
        expression: 'serious',
        text: 'The old paths have shifted. I can guide you, but the chapel’s wards have trapped my pack.',
      },
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'neutral',
        text: 'I will find it. Queen Aicha is missing, and I need every clue you can offer.',
      },
    ],
  },
  'traveler-pack': {
    lines: [{
      speaker: 'Knight Rayen',
      portrait: 'knight',
      expression: 'surprised',
      text: 'The traveler’s pack. I should return it to its owner.',
    }],
  },
  'forest-traveler-return': {
    lines: [
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'neutral',
        text: 'I found your pack. Here it is.',
      },
      {
        speaker: 'The Forest Traveler',
        portrait: 'traveler',
        expression: 'happy',
        text: 'You have my thanks. Take the old survey fragments; they will lead you to the Sunken Chapel.',
      },
    ],
  },
  'chapel-inscription': {
    lines: [{
      speaker: 'Ancient Inscription',
      portrait: 'object',
      expression: 'neutral',
      text: '“When moon, thorn, and stag stand in their rightful order, the way shall open.”',
    }],
  },
  'queen-ward-blocked': {
    lines: [
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'surprised',
        text: 'Your Majesty! The ward is holding you here. I will break it.',
      },
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'serious',
        text: 'Rayen. The chapel symbols control the ward. Read the inscription before you touch the altar.',
      },
    ],
  },
  'queen-rescue': {
    lines: [
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'sad',
        text: 'Aicha... I feared I was too late.',
      },
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'happy',
        text: 'You found me. But the people still need us, Rayen. We leave together.',
      },
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'serious',
        text: 'Stay close. I will keep the road clear and get you to safety.',
      },
    ],
  },
  'queen-safe-trail': {
    lines: [
      {
        speaker: 'Queen Aicha',
        portrait: 'queen',
        expression: 'neutral',
        text: 'You brought me through the forest, Rayen. Now we can find the loyal houses and take the city back.',
      },
      {
        speaker: 'Knight Rayen',
        portrait: 'knight',
        expression: 'serious',
        text: 'Together, Your Majesty. My oath has never changed.',
      },
    ],
  },
  'rayen-secret-letter': {
    lines: [
      {
        speaker: 'Knight Rayen’s Letter',
        portrait: 'letter',
        expression: 'neutral',
        text: 'Aicha—if you found this, then the forest remembered what I tried to forget.',
      },
      {
        speaker: 'Knight Rayen’s Letter',
        portrait: 'letter',
        expression: 'neutral',
        text: 'Before I swore to your house, I promised your mother I would guard the people, not merely the crown. I have never forgotten.',
      },
    ],
  },
  'commander-warning': {
    lines: [{
      speaker: 'The Traitorous Commander',
      portrait: 'commander',
      expression: 'serious',
      text: 'Aurelion’s crown is already ash. Yield, and I may spare the kingdom what remains.',
    }],
  },
  'royal-guard': {
    lines: [{
      speaker: 'Loyal Royal Guard',
      portrait: 'royal-guard',
      expression: 'serious',
      text: 'Your Majesty. We kept the old signal fires ready. Give the word, and the loyal houses will answer.',
    }],
  },
  'ancient-guardian': {
    lines: [{
      speaker: 'Ancient Guardian',
      portrait: 'guardian',
      expression: 'serious',
      text: 'Only those who carry the promise may pass. Speak the forest’s true sign.',
    }],
  },
};

export function getDialogue(id: string): DialogueSequence | undefined {
  return dialogues[id];
}
