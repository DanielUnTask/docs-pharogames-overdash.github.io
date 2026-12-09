# Tooling

Tools are pinned in `rokit.toml`: rojo, wally, wally-package-types, selene, lune, octatree. Run `rokit install`.

## OctaTree (project file generator)
- Config: `octatree.toml` (modules to scan, containers `shared` -> `ReplicatedStorage/Sources` and `server` -> `ServerScriptService/Sources`, `[[suffix_rules]]`, `[[rules]]` placement, naming, extra nodes such as packages, `out/` types and the bootstrap scripts). Docs: https://github.com/DanielUnTask/OctaTree
- `pnpm build` = `octatree generate` + `rojo sourcemap`. `pnpm watch` = `octatree watch` (`octatree stop` ends it); **it does not regenerate `sourcemap.json`**, run `pnpm sourcemap` after finishing a change.
- `octatree explain <path>` shows which rule routed a file; `octatree generate --check --strict` fails when `default.project.json` is stale or the config has warnings (it runs in `pnpm check`). Rules that match nothing produce a warning: add rules only for existing paths.
- Rules: later ones win. Folder modules (`init.luau`) are routed as a unit, so a folder the server also needs (`combat/utility`) has its own `["shared", "server"]` rule.

## Rojo
`pnpm serve` = `rojo serve`; `pnpm sourcemap` rewrites `sourcemap.json`.

## Selene
- Config: `selene.toml` (`std = "roblox"`).
- First run: `pnpm setup:selene` writes `roblox.yml` (gitignored, regenerate after upgrading Selene).
- Lint: `pnpm lint`. Unused `self` and `_`-prefixed params are ignored.

## Lune
- `lune setup` wrote `.luaurc` (editor type definitions via the `lune` alias).
- Scripts live in `lune/`. `lune run lint` runs Selene and exits non-zero on findings.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm check` | Selene + OctaTree freshness + unit tests + API-reference freshness + the docs site builds. Run before committing. |
| `pnpm lint` | Selene only. |
| `pnpm test [filter]` | Lune unit tests. |
| `pnpm docs` | Regenerates `docs/reference/` from the source tree. |
| `pnpm docs:check` | Fails if `docs/reference/` is stale. |
| `pnpm site` / `pnpm site:serve` | Builds the documentation website into `_site/` (gitignored) / serves it on http://localhost:4173. |
| `pnpm new:service <Name> [server\|client\|both]` | Scaffolds a feature service and regenerates the Rojo tree. |
| `pnpm build` | Regenerate `default.project.json` and `sourcemap.json`. |
| `pnpm watch` / `pnpm serve` | `octatree watch` (project file only) / `rojo serve`. |

All of them are thin wrappers over `lune/*.luau` scripts (`lune list`).

## API reference (generated)
`lune/docs.luau` writes one file per feature plus `core` and `game` to `docs/reference/`: the `@class` summary of each file and its public functions (names not starting with `_`). Document a service by giving its file a `--[=[ @class ... ]=]` header and typing its public methods; do not edit the generated files.

## Claude skills
Project skills live in `.claude/skills/` (committed): `proyect-memory` (use MEMORY.md and the reference instead of searching), `new-service`, `luau-conventions`, `write-tests`, `finish-task`, `roblox-docs`, `networking` (Warp events, schemas), `roblox-security` (anti-exploit validation), `roblox-physics`, `roblox-performance`, `roblox-npc-ai`, `roblox-analytics-liveops`, `roblox-monetization`, `roblox-luau` (language/types reference), `roblox-input` (our `Input` package, cameras), `roblox-text-chat` (chat and text filtering).

## Tests
- `pnpm test` (= `lune run test [filter]`) runs every `tests/**/*.spec.luau` through `lune/test.luau`.
- A spec returns `function(t)` and uses `t.describe`, `t.it`, `t.skip` and `t.expect(x).toBe / toEqual / toBeCloseTo / toBeNil / toThrow`.
- Specs `require` modules by their on-disk path (`../../src/...`). Roblox datatypes are not globals in Lune: a spec imports what it needs, e.g. `const Vector3 = require("@lune/roblox").Vector3`.
- Only modules without Roblox instance APIs, Rojo-path requires (`@game/...`) or `task` can be tested here. Everything else (services, UI, camera, weapons) is tested in Studio.
- A known bug is recorded as `t.skip` with a description instead of a failing test.
- Design for testability: pure modules, with randomness, time and collaborators passed in as arguments (`RoundMath.pickWinner(votes, options, pick)`, `SnapshotBuffer:sample(time)`).
- Engine-level behavior is verified in Studio (2+ clients, Device and Network Simulator, Studio MCP). Jest Lua / Open Cloud test runs are not set up; see the `write-tests` skill for the QA checklist.

## Documentation website (GitHub Pages)
`scripts/buildSite.mjs` (Node, no packages) turns the doc comments of `src/` and `out/`, the changelog of `README.md` and `docs/*.md` into a static site (`docs/site/` is its hand-written front end). The API is split into Services, Events, Objects, Types and Utilities, each with its own icon; the changelog shows one collapsible card per day (newest open, same-day updates merged, bug fixes under **Fixes**). `.github/workflows/pages.yml` builds and deploys it on every push to `master` (one-time: Settings -> Pages -> Source = GitHub Actions). How to write the comments: `api-docs` skill; how the site works and troubleshooting: `github-pages` skill. `docs/reference/` stays as the terse index for agents.
