# Save

`Game/Save/Save.ts` keeps one JSON file in `localStorage` under `remnance.save`: `{ version, data }`, where `data` has one section per system (`settings`, `time`, `player`, `regions`, `loadout`, `inventory` and so on). Systems read their section at start and write changes with `save.set`. Writes are batched: at most every 5 s, and on `pagehide` and `visibilitychange`.

On read, every section goes through a validator in `withDefaults`. A bad or missing section falls back to its default, so one broken field never loses the rest of the save. A file whose `version` this build can't read is copied to `remnance.save.backup` and the game starts fresh.

## Earlier releases

Earlier releases of the game kept progress in separate `localStorage` keys, one per system (`regionUnlock.v1`, `playerPosition`, `remnance.inventory.v1` and others, listed in `LEGACY_SAVE.keys`). When `remnance.save` is missing and any of `LEGACY_SAVE.progressKeys` is present, `Game/Save/legacySave.ts` converts them once into a new save, and `Save` writes it straight away. The earlier keys are left in place.

| Earlier key                                                         | Becomes                                                                                                      |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `regionUnlock.v1`                                                   | `regions` (seed, order, open count, finished), `travel`, `shrineKeys.found`                                  |
| `playerPosition` + `remnance.vitals.v1`                             | `player`: position, facing, camera orbit, hearts, golden heart (one golden heart is `PLAYER.health.goldMax`) |
| `boatPosition`                                                      | `boat`; its mooring key `LEGACY_SAVE.boatSpawn` maps to `BOAT.position`                                      |
| `remnance.time.v1`                                                  | `time`; its season run becomes `achievements`                                                                |
| `remnance.inventory.v1`                                             | `inventory`; dish `n` becomes `count`, a `koi` list sums into raw fish                                       |
| `remnance.loadout.v3` + `remnance.skins.v1`                         | `loadout`: companions, arrows, outfits (`default` is `sunny`), bow and glider                                |
| `remnance.wolves.v1`                                                | `kiro`, and Kiro joins the companions when tamed                                                             |
| `remnance.huntCooldowns.v1`                                         | `hunts`                                                                                                      |
| `gameMarkers`, `explorationTrail`                                   | `markers` (food pin dropped), `trail` as x, z pairs                                                          |
| `regionCard.v1`, `remnance.routeSeen.v1`, `remnance.tracked.v1`     | `regionCards`, `shrineKeys.routesSeen`, `objective.pinnedKey`                                                |
| `remnance.settings.v1`, intro and ending flags, `remnance.torch.v1` | `settings` (picked quality, foliage, minimap, intro and ending seen), `pets.isTorchOn`                       |

A returning player has every lesson marked seen. Volumes, the bonus stamina ring, rainbow counts and goldcap regrowth start from their defaults. Anything the converter produces still goes through the validators, so a value that no longer fits is dropped on its own.
