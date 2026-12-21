type Listener<Payload> = (payload: Payload) => void;
type PayloadArgs<Payload> = [Payload] extends [undefined]
  ? []
  : [payload: Payload];

export default class EventEmitter<Events extends object> {
  private listeners: {
    [Name in keyof Events]?: Set<Listener<Events[Name]>>;
  };

  public constructor() {
    this.listeners = {};
  }

  public on<Name extends keyof Events>(
    name: Name,
    listener: Listener<Events[Name]>,
  ): void {
    this.listeners[name] ??= new Set();
    this.listeners[name].add(listener);
  }

  public off<Name extends keyof Events>(
    name: Name,
    listener: Listener<Events[Name]>,
  ): void {
    this.listeners[name]?.delete(listener);
  }

  public emit<Name extends keyof Events>(
    name: Name,
    ...args: PayloadArgs<Events[Name]>
  ): void {
    const listeners = this.listeners[name];
    if (!listeners) return;

    const [payload] = args as [Events[Name]];
    for (const listener of listeners) listener(payload);
  }

  public destroy(): void {
    this.listeners = {};
  }
}
