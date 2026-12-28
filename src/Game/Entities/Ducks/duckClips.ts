import * as THREE from 'three';
import { DUCKS } from '../../../Config/ducks';
import type { Duck, DuckClipName, DuckClips } from '../../../Types/ducks';

const CLIPS: Record<DuckClipName, string> = {
  float: 'duck_float',
  swim: 'duck_swim',
  flee: 'duck_swim_fast',
  eat: 'duck_eat',
  preen: 'duck_preen',
  flap: 'duck_flap',
  alert: 'duck_alert',
  takeoff: 'duck_takeoff',
  fly: 'duck_fly',
  land: 'duck_land',
  death: 'duck_death',
};
const LOOPS: readonly DuckClipName[] = [
  'float',
  'swim',
  'flee',
  'alert',
  'fly',
];

export function findDuckClips(
  animations: readonly THREE.AnimationClip[],
): DuckClips {
  const clips = {} as DuckClips;
  for (const name of Object.keys(CLIPS) as DuckClipName[]) {
    const clip = animations.find((candidate) => candidate.name === CLIPS[name]);
    if (!clip) throw new Error(`Duck clip ${name} missing`);
    clips[name] = clip;
  }
  return clips;
}

export function createDuckActions(
  mixer: THREE.AnimationMixer,
  clips: DuckClips,
  random: () => number,
): Duck['actions'] {
  const actions = {} as Duck['actions'];
  for (const name of Object.keys(CLIPS) as DuckClipName[]) {
    const action = mixer.clipAction(clips[name]);
    if (LOOPS.includes(name)) {
      action.timeScale = 1 + (random() * 2 - 1) * DUCKS.rateSpread;
    } else {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[name] = action;
  }
  return actions;
}

export function playDuckClip(
  duck: Duck,
  name: DuckClipName,
  fade: number = DUCKS.fade,
): void {
  if (duck.current === name) return;
  const from = duck.actions[duck.current];
  const to = duck.actions[name];
  to.reset().play();
  to.crossFadeFrom(from, fade, false);
  duck.current = name;
}
