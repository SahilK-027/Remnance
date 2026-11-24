# Events

## Concepts used

> [!NOTE]
> - **Observer pattern**
> - **Typed events**

A wolf bites Inyo. Her hearts drop, she flashes red and a sound plays. If `Player` called all three, it would need to know about the HUD, her material and the audio. Instead it says what happened:

```ts
interface PlayerEvents {
  hurt: { health: number };
  died: undefined;
}

const events = new EventEmitter<PlayerEvents>();

events.on('hurt', ({ health }) => hearts.show(health));

events.emit('hurt', { health: 2 });
events.emit('died');
```

`Player` doesn't know who listens. `Game` connects the two, so children never reach up to their parents.

## How it works

Each event name has a `Set` of functions. `on` adds one, `off` removes one, `emit` calls them all, in the order they were added, before it returns. Nothing is queued for later.

A `Set` because adding the same function twice keeps it once, and removing doesn't search a list.

`off` needs the same function that `on` got. A new arrow function is a different function, so listeners that get removed are stored as fields.

## Types

`PlayerEvents` is only for the compiler. A wrong name (`'hrut'`) or payload (`{ health: 'two' }`) doesn't build. `PayloadArgs` makes the payload required when there is one and forbidden when it's `undefined`, so `emit('died')` takes nothing else.

## When not to use it

Per-frame work. Order matters there (camera before aim), and with events the order is whoever subscribed first. `Game` calls those directly.

## Details

- A listener removed during an emit, before its turn, isn't called. One added during an emit is called in that same emit.
- If a listener throws, the ones after it don't run.
- `destroy()` drops every listener, so the emitter doesn't keep dead objects in memory.
