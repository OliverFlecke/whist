# Whist

[![Build and deploy](https://github.com/OliverFlecke/whist/actions/workflows/main.yml/badge.svg)](https://github.com/OliverFlecke/whist/actions/workflows/main.yml)
[![Preview](https://github.com/OliverFlecke/whist/actions/workflows/preview.yml/badge.svg)](https://github.com/OliverFlecke/whist/actions/workflows/preview.yml)
[![Renovate](https://github.com/OliverFlecke/whist/actions/workflows/renovate.yaml/badge.svg)](https://github.com/OliverFlecke/whist/actions/workflows/renovate.yaml)

A web app for the trick-taking card game Whist, built with vinext (Next.js-style App Router on Vite) and deployed to Cloudflare Workers.

The game rules engine is pure TypeScript with no I/O, in `src/`. Rules are configurable through presets (see `src/rules.ts` and `RULES.md`).

## Development

Tool versions are pinned in `mise.toml`.

```sh
mise install        # node, pnpm, hk, biome, yamllint
pnpm install
pnpm dev            # dev server on http://localhost:5173
```

| Command          | What it does                                |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Start the dev server                        |
| `pnpm build`     | Production build into `.cloudflare/output`  |
| `pnpm start`     | Preview the production build                |
| `pnpm test`      | Compile the engine and run its tests        |
| `pnpm typecheck` | Type-check the app and the engine           |
| `pnpm lint`      | Biome checks                                |
| `pnpm fmt`       | Apply Biome fixes and formatting            |
| `pnpm deploy`    | Deploy to Cloudflare Workers (needs access) |

Run `mise exec -- hk install` once per clone to install the git hooks. They run formatting, lint, and conventional-commit checks.

## Deployment

- Merges to `main` build and deploy the `whist` Worker.
- Each pull request gets a preview deploy, with the URL posted as a PR comment. The preview is deleted when the PR closes.

## Roadmap

- [x] Rules engine: deal, trump, trick play, scoring, configurable presets
- [x] Engine tests
- [x] Web app scaffold on Cloudflare Workers, with CI, preview deploys, and Renovate
- [ ] Table UI: render a hand and let a player play cards
- [ ] Singleplayer: play a full game against computer players
- [ ] Bidding-free game flow: deal, trump, play out, score, and next hand
- [ ] Game settings UI (presets, target score, rubber length)
- [ ] Multiplayer: rooms with four seats, joining by link, real-time play
- [ ] Accounts or guest identities for multiplayer
- [ ] Reconnect and resume an in-progress game
- [ ] Playwright end-to-end tests
