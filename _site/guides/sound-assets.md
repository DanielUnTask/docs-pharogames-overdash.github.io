# Sound: what exists and what is missing

Audit of 2026-12-03 against the Phase 1 sound list of [roadmap.md](roadmap.md). The code side is done for every row: each missing sound is a **hook** in `game/search/SoundTypes` (marked `TODO asset`). Nothing plays and nothing errors until you create the AudioPlayer in Studio, so the work left is only to get the audio.

## How to add one

1. In Studio create an **AudioPlayer** at `SoundService.Audio.Audios.<Path>.<Name>` (the *Where in Studio* column; create the folders if they are missing) and set its `Asset` to your audio id. `Volume` on that AudioPlayer is the base volume (a soft landing, a distant shot or the heartbeat scale it).
2. Nothing else: the lookup finds it by path. A sound that exists in Studio keeps its id there; ids never go in code (`tests/game/AssetIds.spec.luau`).
3. Add variations of a weapon shot by adding entries to its `Shoot` / `ShootFar` list in `SoundTypes` (one is picked at random).

## Audit: exists / missing

| Roadmap item | State | Where in Studio / notes |
|---|---|---|
| Desert Eagle equip / reload / shoot | exists | `Weapons/DesertEagle/{Equip, Reload, Shoot/Shoot1}` |
| AWM equip / reload / shoot | **missing** | `Weapons/AWM/{Equip, Reload, Shoot/Shoot1}` (hook ready, in the weapon data) |
| Cuffs equip / swing | **missing** | `Weapons/Cuffs/{Equip, Swing}` (hook ready; played on the viewmodel animation markers `Sound` -> `Equip`, `Sound`/`RandomSound` -> `Swing`) |
| Distance-based gunfire | **missing** (code done) | `Weapons/DesertEagle/ShootFar/ShootFar1`, `Weapons/AWM/ShootFar/ShootFar1`; used for other players' shots heard from 120 studs or more (`Sound/Constants.DISTANT_SHOT_DISTANCE`) |
| Footsteps by surface | **missing** (code done) | `Movement/Footsteps/{Default, Concrete, Metal, Wood, Grass, Sand}` (a missing set falls back to `Default`). Roblox's default footstep plays until the first one exists |
| Jump / land | **missing** (code done) | `Movement/{Jump, Land}`; Land is louder the faster the fall. Roblox's default sounds play until each exists, then that default is silenced |
| Slide / long jump | exists | `Abilities/{Slide, LongJump}` |
| Hit body / head sounds with pitch combo | exists | `UI/Combat/{Hitmarker, HeadHitmarker}` (moved there 2026-12-04, played through the UI emitter; `Hitmarker` for every landed shot, `HeadHitmarker` for a headshot; the old legacy `Sound` copies in `SoundService.Sound.Sounds/Combat/Hit` are unused now and can be archived) |
| Headshot "ding" | exists | it is `HeadHitmarker` |
| Kill confirm | **missing** (code done) | `UI/Combat/KillConfirm`; until it exists the killing shot plays the normal hit sound (`Hitmarker`, or `HeadHitmarker` for a headshot) |
| Low-health heartbeat | **missing** (code done) | `Combat/LowHealth`, must be a **loopable** heartbeat; louder and faster as health drops under 30% |
| Round start / end stingers | **missing** (code done) | `Round/Start` (when you enter a match), `Round/End` (when the results start for a player who was inside) |
| UI hover / click | **missing** (code done) | `UI/{Hover, Click}`; played by `ButtonEffects` on every `UIButton` / `UITab` button |
| Coin pickup | done | `UI/Pickup/{CoinPickup, CoinCollected}`; `CoinPickup` (code key `Collect`) plays as each coin is taken (pitch rises within a sweep), `CoinCollected` (code key `CoinArrive`) when its icon lands on the counter |
| UI purchase / rank-up | **missing** | `UI/{Purchase, RankUp}`; the hooks exist in `SoundTypes`, nothing triggers them until the shop and progression exist (Phase 3) |
| Lobby music / match music | **missing** (code done) | `Music/{Lobby, Match}`, loopable; the lobby track plays until you are inside a match, with a 1.5 s crossfade |
| Volume buses | done | Master, Game (World), Interface (UI) existed; **Music** is new (a fader built at runtime) with a "Music volume" slider in Settings > Audio |

## Exact list to source (23 sounds)

Weapons: AWM Equip, AWM Reload, AWM Shoot1, AWM ShootFar1, Cuffs Equip, Cuffs Swing, Desert Eagle ShootFar1.
Movement: Jump, Land, Footsteps Default, Concrete, Metal, Wood, Grass, Sand.
Combat: UI/Combat/KillConfirm, Combat/LowHealth (loop).
Round: Start, End. UI: Hover, Click. Music: Lobby (loop), Match (loop).
Pickups: UI/Pickup/CoinPickup, UI/Pickup/CoinCollected (done).
Later (no trigger yet): UI Purchase, UI RankUp.

## Notes

- The sounds play through the buses: weapons, movement, heartbeat and stingers on **World**, music on **Music** (`AudioManager:playOnBus`), and every interface sound (hover, click, hit markers, kill confirm) on **UI** through one emitter: `AudioManager:playUI(soundType, volumeScale?, playbackSpeed?)`.
- **UI emitter** (`SoundService.Audio.UIEmitter`, with `UIListener`): `AudioManager.onClientInit` moves both onto the camera, like `MainListener`, so a UI sound is always at the listener (full volume, no distance). Both have `AudioInteractionGroup = "UI"`, so only `UIListener` hears the emitter, and `UIListener` is wired to the UI bus compressor: the sound obeys the "Interface volume" setting and never the game volume. Checked with audio analyzers: a UI sound moves the UI bus and leaves the World bus at 0. Without the emitter in Studio, `playUI` wires straight into the UI bus.
- Roblox's own character sounds weigh 2.6 MB of audio memory on the local character (see [performance-baseline.md](performance-baseline.md)); replacing jump/land/footsteps does not remove `FreeFalling`, `Swimming`, `Climbing`, `Splash` (they are only silenced for the kinds listed above).
- NPC avatars have no movement sounds (they are anchored and moved by CFrame): footsteps for NPCs would need a different trigger.
- Verified in Studio with temporary stand-in AudioPlayers (not saved): hover on the UI bus, heartbeat intensity/speed/stop, match music on the Music bus, the start stinger, footsteps, jump and land. Not verified: the silencing of Roblox's default sounds (needs the asset present at spawn), the distant shot variant, the kill confirm and the end stinger.
