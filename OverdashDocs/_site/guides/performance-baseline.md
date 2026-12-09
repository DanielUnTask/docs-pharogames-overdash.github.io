# Performance baseline (Scene Analysis)

Numbers from Studio's Scene Analysis, collected with the `scene-analysis` skill. Add a new row/section per run; never overwrite old ones. Compare by relative change, not absolute value.

## 2026-12-02 - Edit datamodel, Studio stopped (first baseline)

| Mode | Total | Top items |
|---|---|---|
| Script memory | 0.11 MB | (nothing running in Edit) |
| Instance composition | 3,893 instances | UI 882 (Frame 199, UICorner 181, UIStroke 122), Scripts 712 (ModuleScript 710), 3D Objects 545 (Part 298, MeshPart 151), **Particles 489 (ParticleEmitter 487)**, Physics 443 (Attachment 310), Textures 248, Folders 207, Values 195 (CFrameValue 114, Vector3Value 71) |
| Unparented instances | 0 | - |
| Audio memory | 0.75 MB | DesertEagle 0.25 MB (Reload 0.17, Equip 0.08), Abilities 0.16 MB (Slide 0.10, LongJump 0.06), DesertEagle Shoot1 0.15 MB |
| Animation memory | 0.00 MB | - |
| Triangles | 7,454 triangles, 12 draw calls (all Opaque) | edit view of the place |

Notes:
- 487 ParticleEmitters: answered on 2026-12-03 (see below): 472 are **live in `Workspace.VFX`**, only 15 are in `Assets`.
- 114 CFrameValue / 71 Vector3Value: probably weapon/viewmodel offsets in Studio assets. Harmless, but worth knowing.
- Not measured yet: Client and Server during/after a match (leaks), a low-end phone profile.

## 2026-12-03 - Edit, Client and Server over full FFA matches (Phase 0 close)

Setup: Studio play (1 player + 17 NPCs, FFA, map Baseplate), the player joined each match with Play and the match ran to its timer (5 min). Measured with the `scene-analysis` skill. "Before fix" = code at commit `f600326`; "after fix" = leak fixes of this date (see below).

### Edit (Studio stopped)

| Mode | Total | Top items |
|---|---|---|
| Script memory | 0.11 MB | - |
| Instance composition | 3,899 | UI 882, Scripts 711, 3D Objects 545, **Particles 489 (ParticleEmitter 487)**, Physics 443, Textures 248 |
| Unparented | 0 | - |
| Audio memory | 0.75 MB | DesertEagle 0.25 MB, Abilities 0.16 MB |
| Animation memory | 0.00 MB | - |
| Triangles | 7,454 tri, 12 draw calls | all Opaque |

**Where the 487 ParticleEmitters live:** `Workspace.VFX` 472 (a VFX pack left in the dev scene: `Particle effects`, `Explosion-VFX`, `Player-VFX`, `Combat-VFX`, `Fire-VFX`), `ReplicatedStorage.Assets` 15 (the real templates: `VFX/Projectile`, `VFX/Abilities`, weapon models). So almost all of them are **live in the world, not templates**. They are unused by the game code; moving `Workspace.VFX` to `ServerStorage.Archive` would remove ~97% of the particle instances (left for the owner to decide: `asset-audit.md` item 17).

### Client and Server during/after matches

| Datamodel | Moment | Script mem | Instances | Unparented | Anim mem | Notes |
|---|---|---|---|---|---|---|
| Client | mid-match 1 (before fix) | 6.53 MB | 9,156 | 176 | 0.19 MB | Particles 439 (435 emitters), 199 draw calls / 290k tri (Shadows 149 dc) |
| Client | lobby after match 1 (before fix) | 6.53 MB | 8,908 | **457** | 0.17 MB | **AudioManager 267 AudioPlayer**, NPCServiceClient 68 (51 AnimationTrack + 17 Tool) |
| Server | mid-match 1 (before fix) | 5.04 MB | 5,680 | 4 | 0.61 MB | Audio 0 MB (server plays nothing) |
| Server | lobby after match 1 (before fix) | 5.29 MB | 5,071 | 4 | 0.13 MB | clean |
| Client | lobby after match 1 (after fix) | 6.57 MB | 8,439 | 186 | 0.38 MB | AudioPlayer 0, NPC Tool 0 |
| Server | lobby after match 1 (after fix) | 5.28 MB | 5,071 | 4 | 0.13 MB | |
| Client | lobby after match 2 (after fix) | 6.64 MB | 8,518 | **188** | 0.24 MB | flat vs match 1 (+2) |
| Server | lobby after match 2 (after fix) | 5.29 MB | 5,071 | **4** | 0.13 MB | flat |

Audio memory (Client, mid-match): 3.46 MB, of which 2.60 MB are the default Roblox character sounds (`action_falling.ogg` 1.68 MB, swim, climb...) on the player's own `HumanoidRootPart`; our own sounds total ~0.7 MB. Roblox's default character sounds could be removed or replaced when the sound pass lands (jump/land/footsteps).

### Leaks found and fixed (2026-12-03)

1. **`AudioManager.playAudioOnceFromSource`**: one-shot `AudioPlayer`s were parented to a tool handle; when the server destroyed the NPC tool at the end of the map the player was destroyed with it without `Ended` ever firing, and stayed referenced (267 after one match). Now it destroys itself when it leaves the DataModel and has a `Debris` safety net (15 s).
2. **`EntityClient` kept the destroyed NPC tool** (17 unparented Tools held after a match): it now watches the tool's ancestry and drops its references.
3. **`EntityClient._releaseModel` never destroyed the avatar's `AnimationTrack`s**: new `Animate:destroy()` stops and destroys them; called when the avatar is released.

Remaining known, **bounded** (does not grow between matches): 51 `AnimationTrack`s held by `NPCServiceClient` (17 NPCs x 3 tracks), 17 cached NPC account templates (`Model`s held by the Promise cache, by design), ~36 tracks of the local viewmodels in `CombatServiceClient`, and Roblox's own PlayerModule/`Animate` script. Re-check them when NPC counts or viewmodel counts change.

Other observations:
- The server prints `[NPCServiceServer]: NPC died` for every NPC death (about 130 lines per match): noise that hides real errors in Output. Candidate to drop to a debug log.
- `ContentId: rbxassetid://203785492 failed due to: Asset type does not match requested type` appears three times on every boot (client). Not found in `src/`, so it comes from a Studio asset or a Roblox default; unresolved.
- Triangle composition varies a lot with the camera (290k-680k triangles); compare it only from the same viewpoint (Shadows pass is 90% of it). Not measured on a phone profile.

## 2026-12-03 - VFX pool and particle quality (Client, effects driver)

Setup: a script fires one impact plus one tracer per frame in front of the camera (300-500 shots in 5 s, 25% of them on a character) while the lobby runs, then reads Scene Analysis in the middle of the burst. "Before" = effects cloned and destroyed per shot (commit `242ce52`); "after" = `FXPool` with the live-effect budget and `FXQuality`. The place also holds the 435 emitters of `Workspace.VFX` in every row, so the Particles instance count barely moves; the effects show in the draw calls and in the churn.

| Run | Instances created (unique) | Peak extra descendants | Transparent pass | Particles pass |
|---|---|---|---|---|
| Before (old effects) | 4,113 for 514 shots (8 per shot) | 212 | 72 draw calls | 1 dc / 522 tri |
| After, quality 100% | 216 for 300 shots (cold pool, then reused) | 194 | 67 dc | 1 dc / 558 tri |
| After, quality 50% | pool already warm | 131 | 31 dc | 1 dc / 118 tri |
| After, quality 25% | pool already warm | 78 | 8 dc | 1 dc / 18 tri |

- Creating instances per shot dropped by about 91% (one-time warm-up of the pool instead of 8 clones per shot).
- At 100% the budget (60 live effects) keeps the burst bounded; 50% and 25% cut the transparent draw calls to 46% and 12% of the 100% run. Phones start at 50%.
- Not measured: a real phone or the Device Simulator frame time, and the visual difference at 25%.

## 2026-12-04 - Phase 1 close (Edit, Client, Server; after the sound, VFX and UI passes)

Same setup as 2026-12-03 (1 player + 17 NPCs, FFA, Baseplate, matches played to their timer, deaths forced with the server). Compared with the Phase 0 baseline above.

### Edit (Studio stopped)

| Mode | Phase 0 (2026-12-03) | Phase 1 close | Change |
|---|---|---|---|
| Script memory | 0.11 MB | 0.11 MB | - |
| Instances | 3,899 | 3,921 | +22 (the new modules: scripts 711 -> 730) |
| Unparented | 0 | 0 | - |
| Audio memory | 0.75 MB | 0.75 MB | none: no new audio asset yet (see `sound-assets.md`) |
| Animation memory | 0.00 MB | 0.00 MB | - |
| Triangles | 7,454 tri, 12 dc | 7,486 tri, 14 dc | +32 tri, +2 draw calls (not investigated; the Edit view of the place, no code runs) |
| ParticleEmitters | 489 (472 in `Workspace.VFX`) | 489 (472 in `Workspace.VFX`) | the pack is still in the world |

### Client and Server

| Datamodel | Moment | Script mem | Instances | Unparented | Anim mem | Notes |
|---|---|---|---|---|---|---|
| Client | after match 1, new code, before the fix | 6.82 MB | 8,812 | 190 | 0.19 MB | `MovementAudio` 9 |
| Client | after more matches and deaths, before the fix | 6.96 MB | 8,984 | **241** | 0.17 MB | `MovementAudio` **58** (3 per death) |
| Client | 10 forced deaths, after the fix | - | - | **75** | - | `MovementAudio` **0** (30 before the fix) |
| Client | **final**, after a full match, after the fix | 6.84 MB | 5,416 (lobby view) | **124** | 0.16 MB | no `MovementAudio`; Animate 60 (Roblox's own script), CombatServiceClient 25, Promise templates 17 |
| Server | **final** | 5.34 MB | 5,681 | **4** | 0.13 MB | flat across every run today (4-6) |

Versus the Phase 0 baseline: Client unparented 186-188 -> **124**, script memory 6.64 -> 6.84 MB (+3%, the new sound / VFX / screen-effect modules), animation memory flat, Server unchanged. Audio memory (Client) 3.46 MB, of which 2.6 MB are Roblox's default character sounds, unchanged.

### Leak found and fixed in this pass

**`MovementAudio` kept 3 instances (the character's Humanoid, root part and audio emitter) per death.** Creation and destruction were balanced when characters died slowly, but with quick deaths the `observeCharacter` cleanup was not reaching the object, so it stayed in the shared Heartbeat registry. Isolated by switching its pieces off one at a time (no Heartbeat step: nothing held; StateChanged only: nothing held; stepped: 3 per death), then fixed: one shared Heartbeat walks a registry, and each object **destroys itself when its character leaves the game** (`AncestryChanged`), clears its references and leaves the registry. After 10 forced deaths it holds 0 (30 before).

Not measured: a low-end phone profile and the Device Emulator. Other things seen in the console during these runs (not caused by this pass): `RunService:UnbindFromRenderStep removed different functions with same reference name ViewModelRender` (twice in a long session: a viewmodel render bind that is rebound under the same name), the constant `NPC keeps failing to find a path` / `NPC stranded` lines, and the `ContentId rbxassetid://203785492` error at boot.
