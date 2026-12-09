# Roadmap and competitive analysis

Written 2026-12-02. Compares our shooter against **Rivals** (Nosniy Games) and **Hypershot** (Frosted Studio) and turns it into an ordered list of work. Not a spec: revisit it every few weeks and move items between phases.

> Figures come from third-party trackers and fan wikis (RoWatcher, Rotrends, Profitable, BloxGuides, Bloxodes...). They disagree with each other; treat numbers as orders of magnitude, not facts. No DevForum/Reddit threads were found about either game, so the "weaknesses" below are partly inference.

## 1. What the competitors are

| | Rivals | Hypershot |
|---|---|---|
| Identity | Tactical, aim-first duels (CS/Valorant feel) | Fast arena shooter with movement + abilities |
| Modes | Ranked 1v1/2v2/3v3 (ELO), 4v4, 5v5, FFA (16), TDM, Gun Game, ~21 modes, daily rotating modes | TDM, CTF, FFA, Gun Game, 1v1, 2v2, 3v3 |
| Server | Instanced matches, first to 5 rounds | 17-player servers |
| Weapons | ~50 usable, rarities (Standard/Prime/Contraband), utility weapons (Freeze Ray, Smoke, Permafrost slow) | SMGs, rifles, snipers, shotguns, specials; coin/gem prices, tier lists |
| Progression | ELO ranks (Bronze to Archnemesis), levels, daily tasks, seasons (~every 3-4 months) | Coins/gems, daily login + quests, ranks (7 tiers), leaderboard, battle passes |
| Cosmetics | Wraps, charms, finishers, emotes, skin cases, season pass | Skins, kill VFX, banners, charms, titles |
| Monetization | Keys earnable in game; cosmetics only, "nothing affects gameplay" | Coins/gems bought with Robux, gem-only weapons, case bundles (pay-to-win perception) |
| Cadence | ~19 major updates in 21 months | A major update every 1-3 months + monthly events |
| Platforms | Desktop, mobile, Xbox, PS5; input-based matchmaking (mobile separated from mouse) | Desktop, mobile, console; movement is harder on touch |
| Scale | Peak ~960K CCU (Apr 2026), ~100-290K recently | Peak ~90-100K CCU (Jan 2026), ~13-20K recently |

### Why they work (what we should copy, not reinvent)

1. **Feel first.** Fixed recoil, no bloom, short time-to-kill, clean hitmarkers. We already did this ([MEMORY.md](../MEMORY.md), combat section).
2. **A reason to come back daily:** daily tasks, login rewards, shop rotation, seasons.
3. **Visible rank** (ELO tiers) giving every match stakes.
4. **Cosmetics as the economy** (Rivals) rather than power (Hypershot's weak spot).
5. **Constant updates and events.** Rivals' growth tracks its update cadence.
6. **Short matches, instant requeue.**
7. **Mobile support** (both support it; Rivals separates it in matchmaking).

### Their weaknesses (our openings)

- Rivals: slow key grind, stricter ranked entry (level/age/verification), decline in the last months, queues for low-population modes and regions, one-life rounds are slow for casual players.
- Hypershot: perceived pay-to-win, touch players disadvantaged by movement, small and shrinking population (low CCU means long waits in some modes).
- Both: **an empty or small server is a dead experience**, and neither explains itself to new players well.

## 2. Why would someone switch to us? (honest answer)

**Today: nobody would.** Right now we have a good core feel (Rivals-style gun mechanics), but a handful of weapons, one mode, and placeholder UI. A player who already has unlocks, a rank and friends in Rivals/Hypershot has no reason to start over for "the same, with less content".

To switch, we need **one thing that is clearly better or different**, plus enough baseline polish that nothing feels cheap. Realistic candidates from what we already built:

1. **Always-populated matches (our NPCs).** We have server-side NPC fighters that roam, shoot, die, score in FFA, appear in the kill feed and can be spectated. Neither competitor fills a match with bots. Result: **instant matches with zero queue, at any hour, in any region**, and a safe place to learn (see "Practice / bot lobbies"). This directly attacks both rivals' emptiness problem and new-player onboarding.
2. **Mobile-first competitive.** We already have aim assist (touch/gamepad), touch HUD and a Touch ability layer. Rivals just segregates mobile; Hypershot's movement is hard on touch. A shooter where mobile is a first-class, fair platform is an underserved audience on Roblox.
3. **Rivals' aim feel + Hypershot's movement/abilities in one game.** Already partly true (fixed recoil + `Slide`/`LongJump`/`Run` abilities + player-configurable Trigger/Hold). Needs more abilities and a movement-focused mode to be a selling point.
4. **Fair monetization.** Cosmetics only, no gem-gated weapons. Cheap to commit to, and a real contrast with Hypershot.

## 3. Does our game offer something new? (honest answer)

**Not yet, and probably not at the genre level.** Hitscan arena shooter with ranked, cosmetics and abilities is the established formula; we should not pretend otherwise. What is *potentially* new is the **combination** in 2.1-2.3: bot-backed matches that are never empty + fair mobile play + movement abilities. That is a bet, not a fact: it only counts if players feel it in the first 5 minutes. Validate early with a small playtest (friends, a Discord) before building everything under it.

Recommended positioning to test: **"Jump in instantly. Always a full match. Fair on phone and PC."**

## 4. Current state (what we already have)

Fixed-pattern recoil, movement spread, lag compensation, server-authoritative hitscan, kill feed with assists, hit feedback, aim assist, ADS/handling, FFA mode with NPC participants, NPC AI (pathing, combat, ragdoll), 3 weapons (Desert Eagle, AWM, Cuffs) + NPC sword, abilities (Jump/Slide/LongJump/BaseJump/Run), scoreboard, spectate, death/respawn flow, loadout slots, ProfileStore data, mode and map voting.

Missing against the competitors: content (weapons, maps, modes), ranked, economy, cosmetics, quests, lobby/menu UI, polish pass (animations/sound/VFX), onboarding, analytics.

## 5. Roadmap

Order matters: each phase unlocks the next. Sizes are rough (S = days, M = 1-2 weeks, L = weeks).

### Phase 0 - Foundations and cleanup (do first, it speeds everything else)

- [x] **Asset organization** (M). Done 2026-12-02: see [asset-audit.md](asset-audit.md) and `MEMORY.md` ("Studio asset layout").
- [x] **Asset ID registry**: every sound/image/animation id in one place per type (`game/asset_ids`, `SoundTypes`), no ids inline in code. Done; `tests/game/AssetIds.spec.luau` guards it.
- [x] **Analytics baseline** (S): funnel events (join, first match, first kill, quit) via the `roblox-analytics-liveops` skill. Done: [analytics.md](analytics.md).
- [x] **Weapon checklist**: [adding-a-weapon.md](adding-a-weapon.md).
- [x] **Playtest checklist** from the `write-tests` skill, run before each phase ends: [playtest-checklist.md](playtest-checklist.md).
- [x] **Performance baseline with [Scene Analysis](https://create.roblox.com/docs/performance-optimization/scene-analysis)** (S). Done 2026-12-03: Edit, Client and Server over two full matches in [performance-baseline.md](performance-baseline.md). Leaks found and fixed (one-shot AudioPlayers, NPC tools, NPC animation tracks); unparented instances are flat across matches. Re-run after every content batch and before each phase ends (it is part of the playtest checklist); a number that grows match after match is a leak. Open: `Workspace.VFX` holds 472 live ParticleEmitters (owner decides whether to archive it).

### Phase 1 - Polish pass (the "does it feel like a real game" phase)

Goal: a 30-second clip of our game does not look amateur next to Rivals.

> **Status 2026-12-04: Phase 1 is NOT closed.** Everything that could be done without new art is done and measured (UI, sound hooks, VFX hooks, performance, playtest). It stays open on purpose until these are done:
> 1. **Animations: pendiente, se hacen al final.** The whole "Animations" block below is not started (viewmodel set, third-person poses, hit reactions, markers). Task 6 of the plan is only an audit (exists / missing) and waits for the owner's go-ahead.
> 2. **Sound assets**: 23 AudioPlayers to create ([sound-assets.md](sound-assets.md)).
> 3. **VFX templates** (impacts per material, per-weapon tracers, shells, optional kill / spawn): [vfx-assets.md](vfx-assets.md).
> 4. **Mobile**: one pass in the Device Emulator (small phone and tablet), and the Store tab icon / a shared icon pack ([ui-kit.md](ui-kit.md)).
> 5. Objective prompts of the match HUD wait for a mode with an objective (Phase 2).
> Animation audit (what exists / what is missing, per weapon): [animation-audit.md](animation-audit.md). Key finding: none of the 16 viewmodel clips has a marker, so the local viewmodel sounds never play.
> Last playtest and Scene Analysis: [playtest-checklist.md](playtest-checklist.md), [performance-baseline.md](performance-baseline.md) (2026-12-04).

**Animations** (L) - **pendiente, se hacen al final** (Phase 1 cannot be called closed without them)
- [ ] Viewmodel: draw, holster, reload, inspect, sprint, slide, jump/land bob for every weapon; shared base set + per-weapon overrides.
- [ ] Full-body (third person, seen by others): equip/fire/reload poses per weapon class, slide, death.
- [ ] Hit reactions and a better ragdoll on death.
- [ ] Animation markers drive sound and VFX (already supported: `Sound`/`RandomSound`).

**UI** (L)
- [x] Main menu / lobby hub: Play, Loadout, Shop, Quests, Settings (one `Root` layout, Vide components). Done 2026-12-02; Shop and Quests are "SOON" placeholders until those systems exist.
- [x] Match HUD: round timer, score strip, killstreak banner, clearer ammo/health (done 2026-12-04: color by state, low-health pulse, hit flash, RELOAD / RELOADING prompt). **Objective prompts wait for Phase 2** (no mode has an objective yet).
- [ ] Results screen: placement, XP/coins earned, MVP, replay "queue again" button (instant requeue is key). Placement, podium and Play again done; XP/coins and MVP need the progression systems.
- [x] Settings: sensitivity, FOV, crosshair editor, keybinds, aim assist strength, audio sliders. Done 2026-12-02, now inside the Studio Settings window (General, Keybinds with a primary and a secondary key, Audio, Crosshair with a live preview); keybinds cover keyboard and mouse, the gamepad buttons are shown read-only.
- [x] Consistent UI kit: fonts, colors, button states, `Core/UI/Animations` press/hover on everything, one icon set. Done 2026-12-04 for the code-built UI and the Studio HUDs (rest / hover / pressed / disabled for every button kind, touch controls included, see [ui-kit.md](ui-kit.md)); the icon audit found one outlier (Store tab) and a real shared icon **pack** is an art task.
- [ ] Mobile layout review (button size, thumb zones). Static review and fixes done 2026-12-04 (status bar below the topbar, press feedback on touch controls); **still needs one pass in the Device Emulator** (small phone and tablet), which cannot be driven from the Studio MCP.

**Sound** (M)
Code and hooks done 2026-12-03; the audio itself is **pending** (23 assets, exact names and Studio paths in [sound-assets.md](sound-assets.md)). Phase 1 is not closed until those are in.
- [x] Per-weapon fire/reload/equip (Desert Eagle complete; AWM and Cuffs hooks wait for assets), distance-based gunfire, surface-based footsteps, jump/land/slide (hooks; slide and long jump exist).
- [x] Hit sounds with pitch combo, headshot "ding" (exists), kill confirm, low-health heartbeat, round start/end stingers (hooks, assets pending).
- [x] UI sounds (hover, click on every `UIButton`; purchase and rank-up have no trigger until Phase 3), lobby + match music, volume buses via `AudioManager` (new Music bus and slider).
- [ ] **Sound assets** (23): get the audio and create the AudioPlayers listed in [sound-assets.md](sound-assets.md).

**VFX** (M)
Code and hooks done 2026-12-03; the Studio templates are **pending** (exact names in [vfx-assets.md](vfx-assets.md)); everything falls back to what exists meanwhile.
- [x] Muzzle flash (exists), shell ejection, tracers per weapon, bullet impacts per material (metal, concrete, wood, flesh) with decals, pooled and capped (`FXPool`).
- [x] Kill effect as a base for cosmetic kill VFX (built-in burst + flash; styles = `VFX/Kill/<Style>` templates).
- [x] Ability VFX (slide trail and long-jump burst existed; new speed lines while sliding), spawn/respawn effect (screen flash, others via template), damage vignette.
- [x] Quality setting that scales particles down on mobile: "Effects quality" slider, phones use half (measured in [performance-baseline.md](performance-baseline.md)).
- [ ] **VFX templates**: create the Impacts (Flesh, Metal, Concrete, Wood), per-weapon tracers, `EjectAttachment` shells, optional `Kill/Default` and `Abilities/SpawnParticles` listed in [vfx-assets.md](vfx-assets.md).

### Phase 2 - Core content (reach "enough to play for hours")

- [ ] **Weapons** (L): target ~12 at launch. Rifles (AR, burst, DMR), SMGs (new `Smg` type), shotguns (pellets; server per-pellet validation), 2-3 more pistols, snipers, 2-3 melee. Reuse the weapon type pipeline ("New weapon type" in `MEMORY.md`).
- [ ] **Utility/abilities** (M): 5-8 new abilities (dash, grapple, smoke, shield, scan, double jump). Loadout slot for an ability. Keep each a module under `ability/actions/abilities`.
- [ ] **Modes** (L), in this order, each reusing `round/modes`:
  1. Team Deathmatch (needs the `team` service wired to rounds).
  2. Gun Game (reuses weapon progression; cheap, and Rivals/Hypershot both have it).
  3. 1v1 / 2v2 duels (best-of rounds; foundation for ranked).
  4. Capture the Flag or Domination (Hypershot has CTF).
  5. Rotating limited-time mode (e.g. Juggernaut, Zombies vs NPCs: our NPCs make this nearly free).
- [ ] **Maps** (L): 6-8 maps across sizes (small duel arenas, medium TDM maps). Spawns/waypoints per map, a movement-friendly map (vertical, parkour lines).
- [ ] **Practice range / bot lobby** (S-M): spawn bots at chosen difficulty, no stakes. Uses the NPC system.
- [ ] **NPC difficulty tiers** (M): reaction time, accuracy, strafing; also "bot fill" to top up a match when too few players.
- [ ] **Onboarding tutorial** (M): 3-minute guided match against bots (aim, move, ability, weapon switch). Both rivals do this poorly.

### Phase 3 - Retention loop

- [ ] **XP and level** with unlocks every level (DataTemplate + `roblox-game-systems` progression recipe).
- [ ] **Currency** earned in play (single main currency to start, like Rivals' Keys); optional premium currency later.
- [ ] **Shop** (daily rotation) + loadout customization UI.
- [ ] **Daily/weekly quests** and **login streak** (analytics skill has the recipe).
- [ ] **Ranked** (L): ELO ladder with placements, tiers (Bronze..top), rank rewards, leave penalty. Needs duels (Phase 2). Region/input-based matchmaking is nice-to-have.
- [ ] **Leaderboards** (global/weekly) with OrderedDataStore.
- [ ] **Parties and lobbies** (M): invite friends, queue together (see `roblox-teleport-matchmaking` if we move to multi-place).
- [ ] **Season 1** with a free + premium track (timeboxed, 8-12 weeks).

### Phase 4 - Cosmetics and monetization

Principle: **cosmetics only, nothing that changes damage/recoil/range.** Earnable and buyable.

- [ ] Weapon skins/wraps (data-driven: skin id to texture/material overrides on the weapon model).
- [ ] Charms, banners/titles, emotes, kill VFX, finishers.
- [ ] Case/crate system only if allowed in target regions (paid random items have policy limits: `roblox-monetization` skill).
- [ ] Game passes: VIP (XP boost, cosmetics), 2x XP. Subscription later.
- [ ] Idempotent `ProcessReceipt` before any real purchase goes live.

### Phase 5 - Live ops and community

- [ ] Codes system, Discord, group rewards.
- [ ] **Update cadence**: small update every 2 weeks, a themed event monthly, a season every ~3 months.
- [ ] Event calendar (Halloween/winter limited mode, limited cosmetics).
- [ ] Clans (Hypershot just ran a Clans event) and tournaments (custom lobbies, spectate, replays).
- [ ] Anti-cheat monitoring (server validation exists; add suspicious-stat flags, report system, ban pipeline).
- [ ] Console/gamepad polish (aim assist exists; menus need navigation).

## 6. Proposed asset organization

Current rule from `MEMORY.md`: assets live in Studio under `ReplicatedStorage.Assets`, `ServerStorage.ServerAssets`, `SoundService.Platform...`; ids in `game/asset_ids` and lookups in `game/search/*`. Proposal (adjust to what exists; do it in one sitting, then update the lookups):

```
ReplicatedStorage
  Assets
    Viewmodels/        Viewmodel (rig), Models/<Weapon>, Animations/<Weapon>
    Characters/        Animations/{Movement,Combat,Emotes}
    VFX/               Muzzle/, Impacts/, Abilities/, Kill/, UI/
    UI/                Templates (kill feed row, shop card...)
    Cosmetics/         Skins/<Weapon>, Charms, Banners
ServerStorage.ServerAssets
    Maps/<Mode>/<Map>/(Spawns, Waypoints)
    InputAssets/
SoundService
    Platform/{Weapons,Combat,Movement,Abilities,UI,Music,Ambient}
```

Rules:
1. **One naming style**: `PascalCase` instances, weapon name identical everywhere (data key, model, animation folder, sound folder).
2. **One place per kind**: no loose models in Workspace/StarterGui; templates live in `Assets/UI`.
3. **Every asset has a lookup** in `game/search/*`; code never uses raw paths or ids.
4. Weapons are a *folder per weapon* (model + animations + sounds + icon + skins) so adding one is a checklist: see [adding-a-weapon.md](adding-a-weapon.md).
5. Delete or move unused assets to `ServerStorage.Archive` (not deleted outright) and list what was archived.

## 7. Priorities in one list (what to do next, in order)

1. Asset organization + id registry (Phase 0)
2. Playtest/analytics baseline (Phase 0)
3. Lobby/menu UI + results screen + instant requeue (Phase 1)
4. Animations, sound and VFX pass for the existing 3 weapons (Phase 1)
5. Practice/bot lobby + bot fill (Phase 2) **<- our differentiator, prove it early**
6. TDM + Gun Game + duels, then 6-8 more weapons and 4-6 maps (Phase 2)
7. XP, currency, shop, quests (Phase 3)
8. Ranked (Phase 3)
9. Cosmetics + Season 1 (Phase 4)
10. Events, codes, clans, tournaments (Phase 5)

## 8. Risks

- **Scope.** Rivals has ~50 weapons and ~20 modes built over 2 years. We do not need parity; we need a small, polished, fun slice plus our hook.
- **Population.** Ranked and queues die without players. Bot-backed matches mitigate this; do not launch ranked before there is steady CCU.
- **Pay-to-win perception.** One bad monetization decision costs more than it earns (Hypershot's gem-gated guns).
- **Cheaters.** Rivals reports over a million blocked attempts. Keep the server authoritative (already the rule) and monitor.
- **Update fatigue.** Plan a sustainable cadence before promising one.
