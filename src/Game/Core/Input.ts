import type { Action, KeyBindings } from '../../Types/input';

export default class Input {
  private readonly bindings: KeyBindings;
  private readonly actionByKey: Map<string, Action>;
  private readonly heldKeys: Set<string>;
  private readonly pressedActions: Set<Action>; // pressed since the last drawn frame

  public constructor(bindings: KeyBindings) {
    this.bindings = bindings;
    this.actionByKey = new Map();
    this.heldKeys = new Set();
    this.pressedActions = new Set();

    this.setActionByKey();
    this.setListeners();
  }

  public isHeld(action: Action): boolean {
    for (const key of this.bindings[action]) {
      if (this.heldKeys.has(key)) return true;
    }
    return false;
  }

  public wasPressed(action: Action): boolean {
    return this.pressedActions.has(action);
  }

  public clear(): void {
    this.pressedActions.clear();
  }

  public releaseHeld(): void {
    this.heldKeys.clear();
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.releaseAll);
  }

  private setActionByKey(): void {
    for (const action of Object.keys(this.bindings) as Action[]) {
      for (const key of this.bindings[action]) {
        this.actionByKey.set(key, action);
      }
    }
  }

  private setListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.releaseAll);
  }

  private isTyping(event: KeyboardEvent): boolean {
    return (
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable ||
        event.target.matches('input, textarea, select'))
    );
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (this.isTyping(event)) return;

    const action = this.actionByKey.get(event.code);
    if (!action) return;

    event.preventDefault();
    if (event.repeat) return;

    this.heldKeys.add(event.code);
    this.pressedActions.add(action);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (event.key === 'Meta') this.releaseAll();
    else this.heldKeys.delete(event.code);
  };

  private readonly releaseAll = (): void => {
    this.heldKeys.clear();
    this.pressedActions.clear();
  };
}
