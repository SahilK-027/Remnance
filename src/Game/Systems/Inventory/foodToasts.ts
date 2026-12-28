import { BUFFS } from '../../../Config/buffs';
import type { BuffFit, BuffId, FoodTrait } from '../../../Types/buffs';
import type { ToastRequest } from '../../../Types/hud';
import type { FoodEffect } from '../../../Types/inventory';

export function buffToast(food: FoodEffect, fit: BuffFit): ToastRequest | null {
  const [first] = fit.kept;
  const skipped = fit.dropped.length > 0;
  if (!first && !skipped) return null;
  const names = (ids: readonly BuffId[]): string =>
    ids.map((id) => BUFFS.list[id].name).join(', ');
  let text = first
    ? `${food.name}: ${names(fit.kept)}`
    : `No boost added. You already have ${String(BUFFS.maxActive)}.`;
  if (first && skipped) text += `. No room for ${names(fit.dropped)}`;
  else if (first && fit.kept.length === 1)
    text = `${BUFFS.list[first].name}: ${BUFFS.list[first].effect}`;
  return {
    text,
    kind: first ? 'good' : 'warn',
    icon: first ? BUFFS.list[first].icon : 'info',
    hold: BUFFS.toastHold,
  };
}

export function discoveryToast(
  found: readonly FoodTrait[],
): ToastRequest | null {
  const [first] = found;
  if (!first) return null;
  const info = (trait: FoodTrait) =>
    trait === 'wind' ? BUFFS.wind : BUFFS.list[trait];
  return {
    text:
      found.length === 1
        ? BUFFS.discoverTip
            .replace('{name}', info(first).name)
            .replace('{effect}', info(first).effect)
        : BUFFS.discoverMany.replace(
            '{names}',
            found.map((trait) => info(trait).name).join(', '),
          ),
    icon: first === 'wind' ? 'info' : BUFFS.list[first].icon,
    hold: BUFFS.tipHold,
  };
}
