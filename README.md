# OverdashDocs

Documentation website (GitHub Pages) for the ShooterGame project: API reference (Services, Events, Objects, Types, Utilities), guides and a changelog by day.

- `npm run site` regenerates the site from the ShooterGame source (default `../../Roblox-Luau/Working/ShooterGame`, or `node scripts/buildSite.mjs --source <dir>`, or env `DOCS_SOURCE`). It writes `index.html`, `style.css`, `app.js`, `data/` and `guides/` in the repo root: commit them.
- `site/` is the hand-written front end; `scripts/buildSite.mjs` is the generator (Node 18+, no packages).
- Publish: Settings -> Pages -> Source = Deploy from a branch -> `main` / `(root)`.
- Content comes from the game repo: improve the doc comments there (see `.claude/skills/api-docs`).
