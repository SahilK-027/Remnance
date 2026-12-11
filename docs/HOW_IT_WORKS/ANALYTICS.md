# Analytics

## Vercel

`index.ts` calls `inject()` and `injectSpeedInsights()`. Vercel records page views and load speed for the project; they belong to the Vercel project, not to a domain.

## Mixpanel

`Analytics/Analytics.ts` sends the game's own events. It reports only from a production build on a host in `ANALYTICS.liveHosts` (`remnance.vercel.app`, `remnance-beta-etfl.vercel.app`), so dev servers and preview deployments send nothing. A new public domain must be added to that list.

Every event carries `build` (Vercel's short commit, passed through by `envPrefix` in `vite.config.ts`, else `local`), `site` (the hostname, to split live from beta) and Mixpanel's anonymous per-browser id. IP geolocation is off. No personal data and no player text are sent. Strings are cut to `textLength`, numbers rounded to 2 places. The library loads on demand; events tracked before it arrives wait in a queue of up to `queueLimit`.

| Event           | When                                                                 | Properties                                                                                                 |
| --------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `session_start` | library ready; again when a hidden tab returns after a session ended | `returning`, `resumed`                                                                                     |
| `session_end`   | tab hidden or closed, sent by beacon                                 | `seconds` of visible time                                                                                  |
| `error`         | uncaught error or rejected promise, up to `errorLimit` distinct      | `kind`, `message`, `source`                                                                                |
| `mobile_gate`   | the mobile gate is shown                                             | `screen`                                                                                                   |
| `game_ready`    | loading finished, once                                               | `bootSec`, `quality`, `auto`, `recommended`, `gpu`, `cores`, `dpr`, `screen`, `returning`, load stats      |
| `perf_sample`   | each `PERF_SAMPLE.windowMs` of live play, up to `maxSamples`         | `fps_p50`, `fps_p5`, `frames`, `minute`, `quality`, `auto`, `render_scale`, `gpu`, `gpu_tier`, `in_shrine` |
| `quality_set`   | a quality choice is made                                             | `choice`, `recommended`                                                                                    |
| `auto_quality`  | Auto quality stops watching, once                                    | `settled`, `guess`                                                                                         |

`perf_sample` counts only drawn frames during play: not paused, tab visible, no title, intro or credits. Load stats come from Resource Timing (`load_mb`, `assets`, `cached_share`, `dom_ready_s`); cross-origin files without Timing-Allow-Origin count as 0 bytes.
