import { SIDE_QUESTS } from '../../../Config/journey';
import { MAP_TRIALS } from '../../../Config/mainMap';
import { REGIONS } from '../../../Config/regions';
import type { InventoryWorld } from '../../../Types/inventory';
import type { SideQuest } from '../../../Types/journey';
import type MenuParts from './MenuParts';

export default class JourneyQuests {
  private readonly parts: MenuParts;

  public constructor(parts: MenuParts) {
    this.parts = parts;
  }

  public cards(
    world: InventoryWorld,
    first: number,
    selected: number,
  ): HTMLElement[] {
    const { parts } = this;
    const label = parts.clone('journey-label');
    const grid = parts.clone('journey-quests');
    grid.append(
      ...SIDE_QUESTS.map((quest, index) => {
        const card = parts.clone('medal-card');
        const isOpen = this.isOpen(quest, world);
        card.dataset.index = String(first + index);
        card.classList.toggle('selected', first + index === selected);
        card.classList.toggle('asleep', !isOpen);
        parts.setUse(card, isOpen ? quest.icon : 'lock');
        parts.text(card, 'b', quest.name);
        parts.text(card, 'small', this.state(quest, world));
        if (world.isQuestDone(quest.id)) parts.markDone(card);
        return card;
      }),
    );
    return [label, grid];
  }

  public detail(quest: SideQuest, world: InventoryWorld): void {
    const { parts } = this;
    const isDone = world.isQuestDone(quest.id);
    const isOpen = this.isOpen(quest, world);
    parts.setTotal(
      'Side quests',
      SIDE_QUESTS.filter(({ id }) => world.isQuestDone(id)).length,
      SIDE_QUESTS.length,
    );
    parts.setHead(
      quest.name,
      [
        'Side quest',
        quest.region === null
          ? 'Any region'
          : `${REGIONS.names[quest.region] ?? ''} region`,
      ],
      isDone ? 'Complete' : isOpen ? '' : 'Locked',
      isDone ? 'tick' : isOpen ? null : 'lock',
      !isOpen,
    );
    const hero = parts.clone('rule-hero');
    parts.setUse(hero, quest.icon);
    parts.text(hero, 'small', 'Reward');
    parts.text(hero, 'b', quest.reward);
    const text = parts.clone('rule-text');
    text.textContent = quest.text;
    const steps = parts.clone('rule-steps');
    for (const line of quest.steps) {
      const step = parts.clone('rule-step');
      step.textContent = line;
      steps.append(step);
    }
    const body = parts.clone('rule-body');
    body.append(hero, text, steps);
    parts.detail.replaceChildren(body, this.foot(quest, world));
  }

  public spot(
    quest: SideQuest,
    world: InventoryWorld,
  ): { readonly x: number; readonly z: number } | null {
    if (!this.isOpen(quest, world)) return null;
    if (quest.id === 'wolf') return world.tameableWolf;
    return MAP_TRIALS.find(({ kind }) => kind === quest.mapIcon) ?? null;
  }

  private foot(quest: SideQuest, world: InventoryWorld): HTMLElement {
    const { parts } = this;
    const foot = parts.clone('quest-foot');
    const note = !this.isOpen(quest, world)
      ? `Unlock the ${REGIONS.names[quest.region ?? 0] ?? ''} region first.`
      : world.isQuestDone(quest.id)
        ? 'Side quest complete.'
        : quest.id === 'wolf' && world.tameableWolf
          ? 'A hurt wolf is waiting for you.'
          : quest.id === 'bear' && world.honeyAsked
            ? `Honeycombs: ${String(world.honeyAsked.count)} of ${String(world.honeyAsked.need)}.`
            : '';
    parts.text(foot, '.keys-note', note);
    if (!this.spot(quest, world)) parts.find(foot, 'button').remove();
    return foot;
  }

  private isOpen(quest: SideQuest, world: InventoryWorld): boolean {
    return (
      quest.region === null ||
      (world.regionUnlock?.isUnlocked(quest.region) ?? false)
    );
  }

  private state(quest: SideQuest, world: InventoryWorld): string {
    if (world.isQuestDone(quest.id)) return 'Complete';
    return this.isOpen(quest, world) ? 'Not complete' : 'Locked';
  }
}
