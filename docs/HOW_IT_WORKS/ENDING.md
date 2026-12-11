# Ending

The ending plays once, the first time Inyo walks out of a shrine after the last region wakes. `Game.leaveShrine` checks `RegionUnlock.isComplete` and the `endingSeen` save flag, then `playEnding` builds an `Ending` and pauses the world under the `ending` pause reason.

## Sequence

`UI/Ending/Ending` is a full-screen layer over the paused game. It walks through five phases on its own `requestAnimationFrame` clock:

| Phase    | Length                     | Shows                                                   |
| -------- | -------------------------- | ------------------------------------------------------- |
| `title`  | `ENDING.titleTime`         | REMNANCE, THE LOST WOODS                                |
| `cards`  | `ENDING.cardTime` per card | "A game by SahilK-027", the only place the name appears |
| `roll`   | what is left               | grouped credits scrolling up, with a progress line      |
| `thanks` | `ENDING.thanksTime`        | thank-you line and the part two teaser                  |
| `after`  | until a choice             | journey stats and a two-item menu                       |

The whole run before `after` lasts `ENDING.musicLength`, the length of the credits track, so the last note lands as the after menu opens. The roll's speed is its own height divided by the seconds left over, so adding credit rows changes the speed, never the length.

Holding Space runs the cards and roll at `ENDING.fastRate`. Holding Escape for `ENDING.skipHold` fills the ring and jumps to `after`. While the ending is open it takes every key through a window capture listener, so no game input or menu sees them.

## Credits

`Config/ending.ts` holds the roll as sections of `{ work, who, licence }` rows, grouped from `CREDITS.md`. Each section and row is cloned from a `<template data-part>` in `ending.html`. The closing block (thanks, copyright) sits in the template and is ordered last with flex `order`.

## After

The backdrop fades so the paused island shows behind a left rail. Stats come from `Game.saveSummary`: shrines woken, keys found, season and day. "Return to the island" closes the ending and resumes play; "Title screen" opens the title screen.

## Music

While an `Ending` exists `Game.musicStage` returns `credits`, so `MusicDirector` plays the credits track and returns to world music after the choice.

## Title screen

The title screen's Credits item does not play the ending, which stays earned. It opens a scrollable card listing the same `ENDING.roll` sections, built from `<template data-part>` rows in `titleScreen.html`. Arrow keys or the wheel scroll it; Escape or Enter closes it. Title music keeps playing.

## Debug

With `?mode=debug`, Systems → Region unlock → Play ending runs it from anywhere.
