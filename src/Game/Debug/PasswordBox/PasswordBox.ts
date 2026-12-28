import './passwordBox.scss';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './passwordBox.html?raw';

export default class PasswordBox {
  private readonly element: HTMLDialogElement;
  private readonly input: HTMLInputElement;
  private readonly note: HTMLElement;
  private readonly show: HTMLButtonElement;
  private readonly open: HTMLButtonElement;
  private readonly isRight: (password: string) => Promise<boolean>;
  private answer: string | null;

  public constructor(isRight: (password: string) => Promise<boolean>) {
    const element = elementFromTemplate(template, 'PasswordBox');
    if (!(element instanceof HTMLDialogElement))
      throw new Error('PasswordBox template needs a dialog');
    this.element = element;
    this.input = this.part('input', HTMLInputElement);
    this.note = this.part('.password-box-note', HTMLElement);
    this.show = this.part('.password-box-show', HTMLButtonElement);
    this.open = this.part('.password-box-open', HTMLButtonElement);
    this.isRight = isRight;
    this.answer = null;
  }

  public ask(): Promise<string | null> {
    document.body.append(this.element);
    this.element.showModal();
    this.input.focus();
    this.show.addEventListener('click', this.toggleText);
    this.part('.password-box-skip', HTMLButtonElement).addEventListener(
      'click',
      () => {
        this.element.close();
      },
    );
    return new Promise((resolve, reject) => {
      this.part('form', HTMLFormElement).addEventListener('submit', (event) => {
        event.preventDefault();
        this.check().catch(reject);
      });
      this.element.addEventListener('close', () => {
        this.element.remove();
        resolve(this.answer);
      });
    });
  }

  private part<Part extends HTMLElement>(
    selector: string,
    type: new () => Part,
  ): Part {
    return templatePart(this.element, selector, type, 'PasswordBox');
  }

  private async check(): Promise<void> {
    if (this.open.disabled) return;
    const password = this.input.value;
    this.open.disabled = true;
    this.open.textContent = 'Checking…';
    this.note.textContent = '';
    const isAccepted = await this.isRight(password);
    this.open.disabled = false;
    this.open.textContent = 'Open debug';
    if (isAccepted) {
      this.answer = password;
      this.element.close();
      return;
    }
    this.note.textContent = 'Wrong password. Try again.';
    this.input.select();
  }

  private readonly toggleText = (): void => {
    const isShown = this.input.type === 'text';
    this.input.type = isShown ? 'password' : 'text';
    this.show.setAttribute('aria-pressed', String(!isShown));
    this.input.focus();
  };
}
