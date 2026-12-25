import './lessonTab.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import type { LessonView } from '../../../Types/lessons';
import { keyLabel } from '../../Utils/keyLabel';
import { keyCap, keyText } from '../../Utils/keyText';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './lessonTab.html?raw';

export default class LessonTab {
  private static readonly KEY_SLOT = '{key}'; // in lesson text, where the next key goes
  private readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly words: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly skip: HTMLElement;
  private readonly stack: HudStack;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'LessonTab');
    this.title = this.part('.lesson-title');
    this.steps = this.part('.lesson-steps');
    this.words = this.part('.lesson-words');
    this.keys = this.part('.lesson-keys');
    this.skip = this.part('.lesson-skip');
    this.part('.lesson-skip .key-cap').textContent = keyLabel(
      KEY_BINDINGS.menu[0],
    );
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: LessonView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    this.skip.hidden = !view.canSkip;
    this.element.dataset.icon = view.icon;
    this.element.style.setProperty(
      '--done',
      String(view.doneCount / view.stepCount),
    );
    this.title.textContent = view.title;
    const keys = [...view.keys];
    const text = view.text.replaceAll(
      LessonTab.KEY_SLOT,
      () => `[${keys.shift() ?? ''}]`,
    );
    this.steps.replaceChildren(
      ...LessonTab.diamonds(view.stepCount, view.doneCount),
    );
    this.words.replaceChildren(...keyText(text));
    this.keys.replaceChildren(...keys.map(keyCap));
    this.element.classList.remove('ok');
    if (view.isOk) {
      requestAnimationFrame(() => {
        this.element.classList.add('ok');
      });
    }
  }

  public destroy(): void {
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`LessonTab template has no ${selector}`);
    return found;
  }

  private static diamonds(count: number, done: number): HTMLElement[] {
    const diamonds: HTMLElement[] = [];
    for (let i = 0; i < count; i++) {
      const diamond = document.createElement('i');
      if (i < done) diamond.classList.add('done');
      diamonds.push(diamond);
    }
    return diamonds;
  }
}
