# Docs

- [ARCHITECTURE.md](ARCHITECTURE.md) - boot sequence, service loading, networking, file layout and require rules.
- [tooling.md](tooling.md) - Rokit tools, OctaTree, Selene, Lune, scripts.
- [replication.md](replication.md) - replicas: tokens, `replicate` / `subscribe`, handshake, `OnNew`.
- [npc.md](npc.md) - Humanoid NPC system (voxel pathing, lobby/map roaming).
- [roadmap.md](roadmap.md) - Rivals/Hypershot analysis, our differentiator, phased roadmap, asset organization proposal.
- [projectiles.md](projectiles.md) - how shots travel: profiles, hitscan/ballistic kinds, explosions, prediction, turrets, placeholder weapons.
- [adding-a-weapon.md](adding-a-weapon.md) - checklist: Studio assets, registries, weapon data, loadout, verification.
- [ui-kit.md](ui-kit.md) - theme, Panel/Button components, fit-to-screen hook, mobile rules for the code-built UI.
- [pickups.md](pickups.md) - coins and heal pickups: kill drops, visibility, who collects, screen pops.
- [analytics.md](analytics.md) - funnel events that exist and how to add one.
- [asset-audit.md](asset-audit.md) - Studio asset audit and the reorganization applied.
- [playtest-checklist.md](playtest-checklist.md) - what to verify in Studio before a phase is closed, with a results log.
- [animation-audit.md](animation-audit.md) - animation audit (exists / missing) for Desert Eagle, AWM and Cuffs against the Phase 1 list; nothing created.
- [sound-assets.md](sound-assets.md) - sound audit (exists / missing), the exact AudioPlayers to create in Studio and how the hooks work.
- [vfx-assets.md](vfx-assets.md) - VFX audit (exists / missing), the templates to create in Studio, pool and quality setting.
- [performance-baseline.md](performance-baseline.md) - Scene Analysis measurements over time (`scene-analysis` skill).
- [site/](site/) - front end of the documentation website (GitHub Pages); built by `pnpm site`, see `tooling.md`.
- [reference/](reference/README.md) - generated API reference (services, core, game). Run `pnpm docs` to refresh.

`MEMORY.md` (repo root) is the per-file map used to locate code quickly; these docs explain the *why*.
