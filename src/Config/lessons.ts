import type { LessonsConfig } from '../Types/lessons';
import { BEAR } from './bear';
import { HORSE } from './horse';
import { SHRINE_KEYS } from './shrineKeys';

export const LESSONS: LessonsConfig = {
  lessons: {
    firstSteps: {
      title: 'Basic controls',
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
    stick: {
      title: 'Your first weapon',
      icon: 'sword',
      steps: [
        {
          text: 'You need a weapon to fight wolves. Go to the stick and press {key}',
          keys: ['interact'],
          doneOn: 'stickPicked',
        },
      ],
      isLive: false,
    },
    bow: {
      title: 'Using the bow',
      icon: 'bow',
      steps: [
        { text: 'Take out the bow', keys: ['weapon'], doneOn: 'bowDrawn' },
        {
          text: 'Press {key} again to aim',
          keys: ['weapon'],
          doneOn: 'aimed',
          needs: 'bowDrawn',
        },
        {
          text: 'Click or press {key} to shoot',
          keys: ['jump'],
          doneOn: 'shot',
          needs: 'aimed',
        },
        {
          text: 'Press {key} to put the bow away',
          keys: ['menu'],
          doneOn: 'putAway',
          needs: 'bowDrawn',
        },
      ],
      isLive: false,
    },
    arrows: {
      title: 'Changing arrows',
      icon: 'arrows',
      steps: [
        {
          text: 'Press {key} to change arrows',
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
          text: 'Press {key} to glide from here',
          keys: ['glide'],
          doneOn: 'glided',
        },
      ],
      isLive: true,
    },
    tame: {
      title: 'Injured wolf',
      icon: 'paw',
      steps: [
        {
          text: 'Go close to it and press {key} to tame it',
          keys: ['interact'],
          doneOn: 'wolfDecided',
        },
      ],
      isLive: false,
    },
    kiro: {
      title: 'Hunting with Kiro',
      icon: 'paw',
      steps: [
        {
          text: 'Press {key} to send Kiro to the marked animal',
          keys: ['hunt'],
          doneOn: 'kiroSent',
        },
      ],
      isLive: false,
    },
    shio: {
      title: 'Fishing with Shio',
      icon: 'paw',
      steps: [
        {
          text: 'Press {key} to send Shio to the marked koi',
          keys: ['hunt'],
          doneOn: 'shioSent',
        },
      ],
      isLive: false,
    },
    heal: {
      title: 'You are hurt',
      icon: 'heart',
      steps: [
        {
          text: 'Press {key} to eat or cook food',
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
          text: 'Steer Horo',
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
    ridingKuma: {
      title: `Riding ${BEAR.name}`,
      icon: 'paw',
      steps: [
        {
          text: `Steer ${BEAR.name}`,
          keys: ['forward', 'left', 'backward', 'right'],
          doneOn: 'kumaMoved',
        },
        { text: 'Hold {key} to run', keys: ['sprint'], doneOn: 'kumaRan' },
        {
          text: 'Press {key} to attack',
          keys: ['jump'],
          doneOn: 'kumaAttacked',
        },
        { text: 'Get off', keys: ['ride'], doneOn: 'kumaLeft' },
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
    map: {
      title: 'Your goal',
      icon: 'map',
      steps: [
        {
          text: `Find ${String(SHRINE_KEYS.perRegion)} shrine keys. Press {key} for the map`,
          keys: ['map'],
          doneOn: 'mapOpened',
        },
      ],
      isLive: false,
    },
    scope: {
      title: 'Binoculars',
      icon: 'scope',
      steps: [
        {
          text: 'Press {key} to look far away',
          keys: ['scope'],
          doneOn: 'scopeOpened',
        },
      ],
      isLive: false,
    },
    photo: {
      title: 'Camera',
      icon: 'camera',
      steps: [
        {
          text: 'Nice view. Press {key} to take a photo',
          keys: ['photo'],
          doneOn: 'photoOpened',
        },
      ],
      isLive: false,
    },
    toolWheel: {
      title: 'Tool wheel',
      icon: 'wheel',
      steps: [
        {
          text: 'Press {key} to choose a tool or menu',
          keys: ['toolWheel'],
          doneOn: 'wheelOpened',
        },
      ],
      isLive: false,
    },
    weapon: {
      title: 'Fighting up close',
      icon: 'sword',
      steps: [
        {
          text: 'To fight, first press {key} to take out your weapon',
          keys: ['weapon'],
          doneOn: 'weaponDrawn',
        },
        {
          text: 'Click or press {key} to hit',
          keys: ['weapon'],
          doneOn: 'weaponSwung',
          needs: 'weaponDrawn',
        },
        {
          text: 'Click or press {key} 3 times quickly for a combo',
          keys: ['weapon'],
          doneOn: 'comboDone',
          needs: 'weaponDrawn',
        },
        {
          text: 'Press {key} to put the weapon away and free the mouse',
          keys: ['menu'],
          doneOn: 'putAway',
          needs: 'weaponDrawn',
        },
      ],
      isLive: false,
    },
    spin: {
      title: 'Scarlet Saber',
      icon: 'sword',
      steps: [
        {
          text: 'Take out the saber',
          keys: ['weapon'],
          doneOn: 'weaponDrawn',
        },
        {
          text: 'Hold the click or {key}, then let go to spin. It uses stamina',
          keys: ['weapon'],
          doneOn: 'spun',
          needs: 'weaponDrawn',
        },
      ],
      isLive: false,
    },
  },
  okTime: 0.7,
  gap: 3,
  quiet: { map: 8, toolWheel: 90, photo: 120 }, // since the last lesson, for those that can wait longer than the gap
  waitLimit: 30,
  firstStepsDelay: 1.5,
  tameDistance: 10,
  relearnAfter: 14,
};
