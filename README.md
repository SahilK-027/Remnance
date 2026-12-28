# Remnance: The Lost Woods

![img](/thumbnail.webp)

An open world browser game.

Built with Three.js and TypeScript. Work in progress.

## Run it

Needs Node 20.19 or newer.

```bash
npm install
npm run dev
```

| Command             | Does                              |
| ------------------- | --------------------------------- |
| `npm run dev`       | dev server                        |
| `npm run build`     | type check, then production build |
| `npm run lint`      | ESLint and Biome                  |
| `npm run typecheck` | TypeScript only                   |

## Debug mode

Debug mode is off until you set a password. Pick any password you like, it only works on your own machine.

1. Copy the example file:

   ```bash
   cp .env.example .env.local
   ```

2. Open `.env.local` and type a password after `DEBUG_PASSWORD=`. Avoid spaces, `#` and `$`.
3. Restart `npm run dev`, open `/?mode=debug` and enter the same password. The browser tab remembers it.

To test a shrine, open one of these. Earlier shrines count as done, and nothing you do is saved.

| Link                        | Opens                                    |
| --------------------------- | ---------------------------------------- |
| `/?mode=debug&shrine=blue`  | Blue Shrine, the first                   |
| `/?mode=debug&shrine=red`   | Red Shrine, the second                   |
| `/?mode=debug&shrine=green` | Green Shrine, the last before the ending |

The `Shrine test` folder in the debug panel can win or lose the trial, move Inyo to the reward or the exit, and play the ending.

Never commit `.env.local`. A built site has debug mode only if `DEBUG_PASSWORD` was set when it was built.

## Docs

- [Game story](docs/GAME_STORY.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/CLIENT_ARCHITECTURE.md)
- [Code guidelines](docs/CODE_GUIDELINES.md)

## License

Not decided yet. Until it is, all rights are reserved.
