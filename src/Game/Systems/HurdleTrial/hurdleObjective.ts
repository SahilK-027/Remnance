import { FIELD_NOTICES, OBJECTIVE } from '../../../Config/hud';
import { HURDLE_TRIAL } from '../../../Config/hurdleTrial';
import { KEY_BINDINGS } from '../../../Config/input';
import type { ObjectiveView } from '../../../Types/hud';
import { keyLabel } from '../../Utils/keyLabel';
import type HurdleTrial from './HurdleTrial';

export function hurdleObjective(
  trial: HurdleTrial | null,
): ObjectiveView | null {
  const guide = trial?.guide;
  if (!guide) return null;
  const best = trial.best;
  return {
    title: FIELD_NOTICES.hurdlesTitle,
    count:
      best === null
        ? null
        : FIELD_NOTICES.hurdlesBest.replace('{time}', best.toFixed(1)),
    route: null,
    reason: FIELD_NOTICES.hurdlesGuide[guide]
      .replace('{limit}', String(HURDLE_TRIAL.timeLimit))
      .replace('{sprint}', keyLabel(KEY_BINDINGS.sprint[0]))
      .replace('{jump}', keyLabel(KEY_BINDINGS.jump[0])),
    angle: null,
    progress: 0,
    tint: OBJECTIVE.tint,
  };
}
