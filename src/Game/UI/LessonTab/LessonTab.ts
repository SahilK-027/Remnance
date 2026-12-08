import './lessonTab.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import type { LessonView } from '../../../Types/lessons';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './lessonTab.html?raw';

export default class LessonTab {
  private readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly words: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly stack: HudStack;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'LessonTab');
    this.title = this.part('.lesson-title');
    this.steps = this.part('.lesson-steps');
    this.words = this.part('.lesson-words');
    this.keys = this.part('.lesson-keys');
    this.part('.lesson-skip .lesson-key').textContent = keyLabel(
      KEY_BINDINGS.skip[0],
    );
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: LessonView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    this.element.dataset.icon = view.icon;
    this.element.style.setProperty(
      '--done',
      String(view.doneCount / view.stepCount),
    );
    this.title.textContent = view.title;
    this.words.textContent = view.text;
    this.steps.replaceChildren(
      ...LessonTab.diamonds(view.stepCount, view.doneCount),
    );
    this.keys.replaceChildren(...view.keys.map((key) => LessonTab.key(key)));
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

  private static key(label: string): HTMLElement {
    const key = document.createElement('span');
    key.className = 'lesson-key';
    key.textContent = label;
    return key;
  }
}
