import './talkBox.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import { TALK_BOX } from '../../../Config/yuta';
import type { TalkBoxEvents } from '../../../Types/yuta';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './talkBox.html?raw';

export default class TalkBox {
  private static readonly ENTER_KEYS: readonly string[] = [
    'Enter',
    'NumpadEnter',
  ];

  private readonly element: HTMLElement;
  private readonly name: HTMLElement;
  private readonly said: HTMLElement;
  private readonly rest: HTMLElement;
  private readonly choiceList: HTMLElement;
  private text: string;
  private letters: number; // typed so far, fractional
  private picked: number;

  public readonly events: EventEmitter<TalkBoxEvents>;

  public constructor() {
    this.events = new EventEmitter();
    this.element = elementFromTemplate(template, 'TalkBox');
    this.name = this.part('.talk-box-name');
    this.said = this.part('.talk-box-said');
    this.rest = this.part('.talk-box-rest');
    this.choiceList = this.part('.talk-box-choices');
    this.text = '';
    this.letters = 0;
    this.picked = 0;
    this.part('.talk-box-key').textContent = keyLabel(KEY_BINDINGS.interact[0]);
    this.part('.talk-box-leave-key').textContent = keyLabel(
      KEY_BINDINGS.menu[0],
    );
    this.part('.talk-box-speech').addEventListener('click', this.onPressed);
    document.body.appendChild(this.element);
    window.addEventListener('keydown', this.onKeyDown);
  }

  public get isTyping(): boolean {
    return this.letters < this.text.length;
  }

  public get choice(): number {
    return this.picked;
  }

  public say(name: string, text: string, isInyo: boolean): void {
    this.element.hidden = false;
    this.element.classList.toggle('is-inyo', isInyo);
    this.name.textContent = name;
    this.text = text;
    this.letters = 0;
    this.clearChoices();
    this.draw();
  }

  public finishLine(): void {
    this.letters = this.text.length;
    this.draw();
  }

  public ask(labels: readonly string[]): void {
    this.clearChoices();
    labels.forEach((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'talk-box-choice';
      button.textContent = label;
      button.addEventListener('pointerenter', () => {
        this.pick(index);
      });
      button.addEventListener('click', () => {
        this.events.emit('picked', index);
      });
      this.choiceList.appendChild(button);
    });
    this.choiceList.hidden = false;
    this.element.classList.add('is-asking');
    this.pick(0);
  }

  public movePick(step: number): void {
    const count = this.choiceList.children.length;
    if (count > 0) this.pick((this.picked + step + count) % count);
  }

  public hide(): void {
    this.element.hidden = true;
    this.clearChoices();
  }

  public update(delta: number): void {
    if (this.element.hidden || !this.isTyping) return;
    this.letters = Math.min(
      this.text.length,
      this.letters + delta * TALK_BOX.lettersPerSecond,
    );
    this.draw();
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    this.events.destroy();
    this.element.remove();
  }

  private pick(index: number): void {
    this.picked = index;
    [...this.choiceList.children].forEach((button, i) => {
      button.classList.toggle('is-picked', i === index);
    });
  }

  private clearChoices(): void {
    this.choiceList.replaceChildren();
    this.choiceList.hidden = true;
    this.element.classList.remove('is-asking');
    this.picked = 0;
  }

  private draw(): void {
    const count = Math.floor(this.letters);
    this.said.textContent = this.text.slice(0, count);
    this.rest.textContent = this.text.slice(count);
    this.element.classList.toggle('is-said', !this.isTyping);
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'TalkBox');
  }

  private readonly onPressed = (): void => {
    this.events.emit('pressed');
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.element.hidden || !TalkBox.ENTER_KEYS.includes(event.code)) return;
    event.preventDefault();
    if (!event.repeat) this.events.emit('pressed');
  };
}
