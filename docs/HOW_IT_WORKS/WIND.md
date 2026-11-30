# Wind

`World/Wind/Wind.ts`, config in `Config/wind.ts`, panel `World` > `Wind`.

One wind for the whole island. Every swaying thing reads it each frame: grass, ground cover, bushes, flowers, trees and clouds.

## What it holds

| Field                 | Meaning                                                    |
| --------------------- | ---------------------------------------------------------- |
| `direction`           | unit xz vector, gusts and turbulence included              |
| `prevailingDirection` | without gust swing or turbulence, for slow things (clouds) |
| `speed`               | 0 to 10, gusts included                                    |
| `sustainedSpeed`      | without gusts                                              |
| `gust`                | 0 no gust, 1 full gust                                     |
| `phase`               | integral of `speed` over time                              |
| `scroll`              | integral of `direction × speed` over time                  |

Shaders that scroll noise with the wind read `phase` and `scroll`, never `time × speed`: that product jumps whenever speed or direction changes, and the grass would snap.

## The model

```
sustained = baseSpeed × multiplier × season.speed × diurnal(hour)^calmBias × day variation × weather
angle     = season.prevailing + veer(hour) + wander(game hours)
gust      = thresholded noise on real seconds × gustiness
speed     = sustained × (1 + gust × 1.3) × (1 − lull)
```

- **Diurnal curve.** Twelve keys of (hour, speed scale, gustiness scale), cosine-blended and wrapping at midnight: calm dawn (0.2 at 05:30), gusty afternoon (1.0 at 15:30), light night.
- **Day variation.** Value noise on game days moves each day's wind ±20 %, the same for the same day.
- **Veer and wander.** The direction swings by `veer` degrees over the day (peak at 15:00) and drifts slowly on a 9 game-hour noise.
- **Gusts.** A two-octave noise envelope on real seconds (game hours can run fast). Above 0.22 it is a gust: speed rises and the direction swings up to 45°. Below, a lull dips the speed by up to 45 %.
- **Turbulence.** Fast direction jitter, up to 22°.
- **Season.** Each season has its own profile (speed, gustiness, gust rate, swing, calm bias, prevailing direction, veer, wander), blended over 8 s on a change.
- **Weather.** Rain and snow (`setRain`, `setSnow`) raise speed, gustiness and turbulence, ramped over 6 s.
- **Smoothing.** Everything eases toward its target with a 0.35 s response, so a time jump never snaps the wind. Delta is capped at 0.1 s.

`dynamic` off gives a fixed wind: `baseAngle` and `baseSpeed`, gusts and turbulence still on.

## Consumers

| System              | Reads                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------- |
| Grass, ground cover | `phase`, `scroll` and speed at 0.3 ×, `direction`; amplitude 0.6 + 0.4 × speed            |
| Bushes              | `direction`, `speed`, `phase`, `gust`                                                     |
| Trees, flowers      | `speed` (sway angle), `direction`                                                         |
| Clouds              | `prevailingDirection`; drift rate × (1 + (sustained / base − 1) × 0.5)                    |
| Wind lines          | `speed`, `sustainedSpeed`, `gust`, `direction`, `season` ([WIND_LINES.md](WIND_LINES.md)) |

## Debug

`World` > `Wind`: dynamic, base angle and speed, gust strength and frequency, turbulence, multiplier, season, live speed / sustained / gust / angle, reset.
