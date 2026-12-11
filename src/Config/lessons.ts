import type { LessonsConfig } from '../Types/lessons';

export const LESSONS: LessonsConfig = {
  lessons: {
    firstSteps: {
      title: 'First steps',
      icon: 'walk',
      steps: [
        {
          text: 'Move',
          keys: ['forward', 'left', 'backward', 'right'],
          doneOn: 'moved',
        },
        { text: 'Jump', keys: ['jump'], doneOn: 'jumped' },
        { text: 'Sprint', keys: ['sprint'], doneOn: 'sprinted' },
      ],
      life: 30,
      isLive: false,
    },
    bow: {
      title: 'Bow',
      icon: 'bow',
      steps: [
        { text: 'Take out your bow', keys: ['archery'], doneOn: 'bowDrawn' },
        {
          text: 'Hold {key} to draw, let go or click to shoot',
          keys: ['aim'],
          doneOn: 'shot',
        },
      ],
      life: 20,
      isLive: false,
    },
    arrows: {
      title: 'Arrows',
      icon: 'arrows',
      steps: [
        {
          text: 'Switch arrows',
          keys: ['switchArrow'],
          doneOn: 'arrowSwitched',
        },
      ],
      life: 14,
      isLive: false,
    },
    glide: {
      title: 'Paraglider',
      icon: 'glide',
      steps: [{ text: 'Glide in the air', keys: ['glide'], doneOn: 'glided' }],
      life: 14,
      isLive: true,
    },
    tame: {
      title: 'Wild wolf',
      icon: 'paw',
      steps: [
        {
          text: 'Tame {key} or finish {key}',
          keys: ['interact', 'finish'],
          doneOn: 'wolfDecided',
        },
      ],
      life: 20,
      isLive: false,
    },
    kiro: {
      title: 'Kiro',
      icon: 'paw',
      steps: [
        {
          text: "The paw marks Kiro's prey. Ask him to hunt it",
          keys: ['hunt'],
          doneOn: 'kiroSent',
        },
      ],
      life: 14,
      isLive: false,
    },
    heal: {
      title: 'Hurt',
      icon: 'heart',
      steps: [
        {
          text: 'Open your bag and cook food to heal',
          keys: ['inventory'],
          doneOn: 'inventoryOpened',
        },
      ],
      life: 20,
      isLive: false,
    },
  },
  okTime: 0.7,
  gap: 3,
  waitLimit: 30,
  firstStepsDelay: 1.5,
  tameDistance: 10,
};
