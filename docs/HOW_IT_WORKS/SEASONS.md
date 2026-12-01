# Seasons

The island runs on a calendar of four seasons. Each season repaints the sky, light, fog, grass, ground, water, bushes, rocks and trees, and turns its own weather on ([WEATHER.md](WEATHER.md)). Two sky events hang off the calendar: the Blood Moon and the aurora.

## Concepts used

- **Resolved looks**: every season's look is built once at load as a full set of values, so a blend only interpolates two complete sets.
- **Blend in place**: the look in between two seasons is written into one preallocated object; nothing is allocated while it runs.

## 1. Calendar

`World/Seasons/Calendar.ts`. `Config/calendar.ts` sets 3 days per season in the order spring, rain, autumn, winter (12 days a year). The full moon is day 2 of every season.

The day turns over when the hour wraps past midnight. `dayChanged`, `seasonChanged` and `yearChanged` fire on `calendar.events`.

`moonNight(hour)` gives the moon phase for the night on screen: before dawn ends, the night still belongs to the day before. The moon in `Sky/Moon.ts` shows that phase, full on the full-moon day.

## 2. Looks

`Config/seasons/<season>.ts` holds what a season changes. Its `dayNight` entries are partial: `Seasons.resolve` lays each one over the base preset in `Config/dayNight.ts`, so a season only lists what differs. `mistColor` sits in the day presets, so `DayNight` blends it with the rest of the sky through the day.

Colour fields end in `Color`. The blend lerps those as colours, other numbers linearly, and flips booleans at the halfway point.

## 3. Transition

The transition runs on day 1 of a season, from midnight to the start of dawn. `progress` is the hour over `dawnStart`; looks blend by its smoothstep. Outside that window the current season's look is used as it is.

`Seasons.update` only works when something changed: the day, the day phase, a running transition, or `invalidate()`. Each time it emits `lookChanged`, and `World.applySeasonLook` hands the look to:

| System            | Takes                                                     |
| ----------------- | --------------------------------------------------------- |
| `DayNight`        | the four day presets                                      |
| `Clouds`          | coverage, scale, speed                                    |
| `Sun`             | hidden all rain season                                    |
| `Grass`           | blade colours, height, dryness, snow and the ground paint |
| `GroundCover`     | which kinds show and their colours                        |
| `TerrainMaterial` | dirt and underwater colours                               |
| `Water`           | colour and opacity                                        |
| `Bushes`          | leaf colours                                              |
| Falling leaves    | the bush leaf colours                                     |

Rock moss, shallow weeds and tree textures follow `blendFrom`, `blendTo` and the raw `progress` every frame instead: during a transition they blend from the last season to this one, outside it they show this season.

`transitionComplete` fires once the window closes; weather listens to it.

## 4. Blood Moon

`World/Seasons/BloodMoon.ts`. On the full-moon day of spring in odd years the calendar schedules one. It starts with the night phase and ends when dawn is over:

- `DayNight` swaps the night preset for `BLOOD_MOON.atmosphere` (`Config/bloodMoon.ts`). It holds through dawn and is dropped during the dawn to day blend.
- The moon swaps to the blood alpha texture and is tinted `BLOOD_MOON.moon.color` with its own glow.
- Stars stay at full brightness.

## 5. Aurora

`World/Seasons/Aurora.ts`. On the full-moon night of winter. `brightness` eases in over 5 s and out over 3 s. The sky shader draws it in `Shaders/Sky/aurora.glsl`: layered noise bands marched up from the horizon, with the band rotation worked out on the CPU.

## 6. Save

The `time` save section holds the hour, day count, calendar day and year, the day of the last Blood Moon and the rainbows shown this year. `Game` writes it every second and on close.

## Debug

`World` > `Seasons`: date, season, transition state and progress, a day slider, Next season, and Sky events (force or cancel the Blood Moon and the aurora). Reset cancels both events and returns to the start day.
