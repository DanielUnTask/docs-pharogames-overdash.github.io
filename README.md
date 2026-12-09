# OverdashDocs

Documentation website (GitHub Pages) for the ShooterGame project: API reference (Services, Events, Objects, Types, Utilities), guides and a changelog by day.

- `npm run site` builds `_site/` from the ShooterGame source (default `../../Roblox-Luau/Working/ShooterGame`; or `node scripts/buildSite.mjs --source <dir>`, or env `DOCS_SOURCE`).
- `npm run site:serve` serves it at http://localhost:4173.
- `site/` is the hand-written front end; `scripts/buildSite.mjs` the generator (Node 18+, no packages).
- Deploy: `.github/workflows/pages.yml`; Settings -> Pages -> Source = GitHub Actions, plus the secret `SHOOTER_READ_TOKEN` (a token that can read the game repo).
- Content comes from the game repo: improve the doc comments (see `.claude/skills/api-docs`) there.
