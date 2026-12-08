# System menu

The settings screen. Esc opens it in play when no lesson is up (Esc skips a shown lesson first), and so does Menu on the gear.

| File                            | Job                                                   |
| ------------------------------- | ----------------------------------------------------- |
| `UI/SystemMenu/SystemMenu.ts`   | Pages, keys, help strip, confirm card                 |
| `UI/SystemMenu/systemMenu.html` | Frame and one `<template>` per page and repeated part |
| `Config/systemMenu.ts`          | Pages, sliders, foliage and minimap options, controls |
| `Types/systemMenu.ts`           | Menu types, saved audio settings                      |

## Layout

The world is dimmed and blurred behind. A top band shows System between Inventory (`Q`) and Map (`E`), a framed panel holds a nav of five pages with Return to title at the bottom, and a bottom bar lists the keys. The page shows its title, its body and a help strip. The strip shows the hovered control's `data-help` line, else the page's own.

Sizes use `fit(n)` from `systemMenu.scss`: the HUD unit, capped so the 178 × 92 unit frame fits both window axes. Under a 5:4 aspect the nav moves above the page and the cap changes to fit that shape.

## Open and close

`Game.openSystemMenu` shows it with a `SaveSummary` and adds the `menu` pause reason, so the clock and world stop. While it is open the menu takes every key in a window capture listener, so the game's `Input` sees none:

- Esc closes the confirm card, else cancels a reset question, else closes the menu.
- Up and Down change page, wrapping.
- `Q` and `E` close it and emit `jump` with `inventory` or `map`.

Closing emits `closed`, and `Game` removes the pause reason.

## Pages

- **Audio**: sound on or off, then master, music, ambient and effects sliders. Muted rows dim. Each change emits `audio` with the whole `AudioSave`, and `Game` saves it in `settings.audio`. Nothing plays sound yet, so the values are only kept.
- **Graphics**: Auto and the four quality tiers, with filled pips per tier and Recommended over the machine's guess. Foliage distance offers Auto and the four reaches; each disc grows with its reach, and Auto shows the reach it follows. A click sets `Quality.choice` or `Quality.foliageChoice`, which apply and save at once. The page redraws on Quality's `changed`, so Auto lowering a tier shows. A readout gives the tier, the render scale (the viewport pixel ratio) and the frame rate, refreshed every `fpsRefresh` seconds.
- **Interface**: one card per minimap mode, each with a looping preview: Rotating turns the land under a fixed arrow, North up turns the arrow. A pick emits `minimap`, saved in `settings.minimap`.
- **Controls**: groups of key and action. Keys for bound actions come from `KEY_BINDINGS`, so a changed binding shows here.
- **Progress**: keys found, regions open and the season day from the summary. Reset progress asks in place; Erase everything emits `reset`, and `Game` clears the save (settings kept) and reloads.

Return to title asks on a card over the menu. Yes closes the menu and emits `title`, and `Game` shows the title screen.
