import { BUFFS } from '../../../Config/buffs';
import { COOKING, FOOD, INGREDIENTS, RECIPES } from '../../../Config/inventory';
import { INVENTORY_GUIDE } from '../../../Config/inventoryMenu';
import type { FoodTrait } from '../../../Types/buffs';
import type {
  GuideRule,
  GuideSection,
  InventoryWorld,
} from '../../../Types/inventory';
import { clock } from '../../Utils/clock';
import type MenuParts from './MenuParts';

export default class GuideTab {
  private readonly parts: MenuParts;
  private readonly picked: Map<string, number>; // section id → rule index
  private readonly sections: readonly GuideSection[];

  public constructor(parts: MenuParts) {
    this.parts = parts;
    this.picked = new Map();
    this.sections = [
      ...INVENTORY_GUIDE,
      GuideTab.effectsSection(),
      GuideTab.recipesSection(),
    ];
  }

  public count(): number {
    return this.sections.length;
  }

  public render(world: InventoryWorld, selected: number): void {
    const { parts } = this;
    const { sections } = this;
    const isOn = (rule: GuideRule): boolean =>
      typeof rule.learn === 'string'
        ? world.isLearned(rule.learn)
        : world.knows(rule.learn);
    const all = sections.flatMap((section) => section.rules);
    parts.setTotal('Learned', all.filter(isOn).length, all.length);
    parts.list.className = 'inventory-list inventory-cards';
    parts.list.replaceChildren(
      ...sections.map((section, index) => {
        const card = parts.clone('medal-card');
        card.dataset.index = String(index);
        card.classList.toggle('selected', index === selected);
        parts.setUse(card, section.icon);
        parts.text(card, 'b', section.id);
        parts.text(
          card,
          'small',
          `${String(section.rules.filter(isOn).length)} of ${String(section.rules.length)} learned`,
        );
        return card;
      }),
      ...parts.padCards(sections.length),
    );
    const section = sections[selected];
    if (!section) return;
    const picked = Math.min(
      this.picked.get(section.id) ?? 0,
      section.rules.length - 1,
    );
    parts.setHead(section.id, [
      `${String(section.rules.filter(isOn).length)} of ${String(section.rules.length)} learned`,
    ]);
    const tabs = parts.clone('rules');
    section.rules.forEach((rule, index) => {
      const tab = parts.clone('rule');
      tab.dataset.rule = String(index);
      tab.classList.toggle('on', index === picked);
      tab.classList.toggle('unknown', !isOn(rule));
      if (isOn(rule)) tab.textContent = rule.name;
      else {
        const lock = parts.svg('state');
        parts.setUse(lock, 'lock');
        tab.replaceChildren(lock, 'Not learned');
      }
      tabs.append(tab);
    });
    const rule = section.rules[picked];
    const body = parts.clone('rule-body');
    if (rule)
      body.append(
        ...(isOn(rule)
          ? this.learned(section.id, section.icon, rule)
          : this.unknown(section.id, rule)),
      );
    parts.detail.replaceChildren(tabs, body);
  }

  public click(target: Element, selected: number): boolean {
    const tab = target.closest<HTMLElement>('[data-rule]');
    const section = this.sections[selected];
    if (!tab || !section) return false;
    this.picked.set(section.id, Number(tab.dataset.rule));
    return true;
  }

  private learned(
    sectionId: string,
    icon: string,
    rule: GuideRule,
  ): HTMLElement[] {
    const { parts } = this;
    const hero = parts.clone('rule-hero');
    parts.setUse(hero, icon);
    parts.text(hero, 'small', sectionId);
    parts.text(hero, 'b', rule.name);
    const text = parts.clone('rule-text');
    text.textContent = rule.rule;
    const body = [hero, text];
    if (rule.keys.length > 0) {
      const keys = parts.clone('rule-keys');
      for (const [cap, label] of rule.keys) {
        const key = parts.clone('rule-key');
        parts.text(key, '.system-menu-gem', cap);
        const name = key.lastElementChild;
        if (name) name.textContent = label;
        keys.append(key);
      }
      body.push(keys);
    }
    if (rule.more) body.push(this.note('Good to know', rule.more));
    const learned = parts.clone('learned');
    parts.text(learned, 'span', `Learned: ${rule.at}`);
    body.push(learned);
    return body;
  }

  private unknown(sectionId: string, rule: GuideRule): HTMLElement[] {
    const { parts } = this;
    const hero = parts.clone('rule-hero');
    hero.classList.add('unknown');
    parts.setUse(hero, 'lock');
    parts.text(hero, 'small', sectionId);
    parts.text(hero, 'b', 'Not learned yet');
    return [hero, this.note('How to learn it', `${rule.hint}.`)];
  }

  private note(title: string, text: string): HTMLElement {
    const note = this.parts.clone('note');
    this.parts.text(note, 'small', title);
    this.parts.text(note, 'p', text);
    return note;
  }

  private static foodsWith(trait: FoodTrait): string {
    const names = FOOD.filter(
      (food) => INGREDIENTS[food.id]?.trait === trait,
    ).map((food) => food.name);
    return names.join(', ');
  }

  private static effectsSection(): GuideSection {
    const traits: readonly FoodTrait[] = [
      ...(Object.keys(BUFFS.list) as FoodTrait[]),
      'wind',
    ];
    return {
      id: 'Food boosts',
      icon: 'cook-pot',
      rules: traits.map((trait) => {
        const { name, effect } =
          trait === 'wind' ? BUFFS.wind : BUFFS.list[trait];
        const time =
          trait === 'wind'
            ? 'Each cooked one adds more, and it is spent before your own stamina.'
            : `Lasts ${clock(BUFFS.cookedTime)} from a dish, ${clock(BUFFS.rawTime)} from a raw bite. Up to ${String(BUFFS.maxActive)} boosts run at once, and a dish carries up to ${String(BUFFS.maxPerDish)}.`;
        return {
          name,
          learn: { trait },
          hint: `Eat one of these: ${GuideTab.foodsWith(trait)}`,
          rule: `${effect}. ${time}`,
          keys: [],
          more: `Found in ${GuideTab.foodsWith(trait)}.`,
          at: 'First time you ate it',
        };
      }),
    };
  }

  private static recipesSection(): GuideSection {
    return {
      id: 'Recipes',
      icon: 'category-food',
      rules: RECIPES.map((recipe) => {
        const named = FOOD.find((item) => item.id === recipe.ingredient);
        const need = named
          ? named.name
          : recipe.need
              .map((category) => COOKING.categoryNames[category])
              .join(' + ');
        const hint = need
          ? `Cook ${need}${recipe.only ? ', nothing else' : ''}`
          : 'Cook anything that matches no other recipe';
        return {
          name: recipe.name,
          learn: { recipe: recipe.id },
          hint,
          rule: recipe.text,
          keys: [],
          more:
            recipe.bonus > 0
              ? `The recipe itself adds ${String(recipe.bonus)} extra hearts.`
              : 'No recipe bonus: try a named recipe for more hearts.',
          at: 'First time you cooked it',
        };
      }),
    };
  }
}
