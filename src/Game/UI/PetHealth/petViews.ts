import { BEAR } from '../../../Config/bear';
import { FIELD_NOTICES, PET_HEALTH } from '../../../Config/hud';
import { KIRO } from '../../../Config/kiro';
import type { PetHealthView, PetRestView } from '../../../Types/hud';
import type Kiro from '../../Entities/Kiro/Kiro';
import type Mount from '../../Systems/Mount/Mount';

export function petHealthView(
  bear: Mount | null,
  kiro: Kiro | null,
): PetHealthView | null {
  const kuma = bear?.health;
  if (kuma) return { id: 'kuma', ...kuma };
  if (!kiro?.isOut) return null;
  return { id: 'kiro', health: kiro.health, most: KIRO.hp };
}

export function petRestView(
  bear: Mount | null,
  kiro: Kiro | null,
): PetRestView | null {
  if (bear && bear.restLeft > 0)
    return {
      name: bear.name,
      left: bear.restLeft,
      total: BEAR.combat.knockDown.time,
      hint: '',
      position: bear.group.position,
    };
  const body = kiro?.bodies[0];
  if (!kiro || !body || kiro.restLeft <= 0) return null;
  return {
    name: PET_HEALTH.kiro.name,
    left: kiro.restLeft,
    total: KIRO.wornTime,
    hint: FIELD_NOTICES.kiroHealHint,
    position: body.position,
  };
}
