import type { LessonsConfig } from '../Types/lessons';
import { HORSE } from './horse';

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
      isLive: false,
    },
    bow: {
      title: 'Bow',
      icon: 'bow',
      steps: [
        { text: 'Take out your bow', keys: ['archery'], doneOn: 'bowDrawn' },
        {
          text: 'Hold {key} to aim',
          keys: ['aim'],
          doneOn: 'aimed',
        },
        {
          text: 'Let go of {key} to shoot',
          keys: ['aim'],
          doneOn: 'shot',
        },
      ],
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
      isLive: false,
    },
    glide: {
      title: 'Paraglider',
      icon: 'glide',
      steps: [
        {
          text: 'Press {key} to glide. No jump needed',
          keys: ['glide'],
          doneOn: 'glided',
        },
      ],
      isLive: true,
    },
    tame: {
      title: 'Wild wolf',
      icon: 'paw',
      steps: [
        {
          text: 'Tame it before it dies',
          keys: ['interact'],
          doneOn: 'wolfDecided',
        },
      ],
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
      isLive: false,
    },
    riding: {
      title: `Riding ${HORSE.name}`,
      icon: 'horse',
      steps: [
        {
          text: 'Ride',
          keys: ['forward', 'left', 'backward', 'right'],
          doneOn: 'horseMoved',
        },
        {
          text: 'Hold {key} to gallop',
          keys: ['sprint'],
          doneOn: 'horseGalloped',
        },
        {
          text: 'Press {key} to jump or rear',
          keys: ['jump'],
          doneOn: 'horseTrick',
        },
        { text: 'Get off', keys: ['ride'], doneOn: 'horseLeft' },
      ],
      isLive: true,
    },
    callHorse: {
      title: `Calling ${HORSE.name}`,
      icon: 'horse',
      steps: [
        {
          text: `Press {key} to whistle for ${HORSE.name}`,
          keys: ['whistle'],
          doneOn: 'horseCalled',
        },
      ],
      isLive: false,
    },
  },
  okTime: 0.7,
  gap: 3,
  waitLimit: 30,
  firstStepsDelay: 1.5,
  tameDistance: 10,
  relearnAfter: 14, // days away before every lesson teaches again
};
