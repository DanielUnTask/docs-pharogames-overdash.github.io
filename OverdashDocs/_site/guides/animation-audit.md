# Animation audit (2026-12-04)

Audit only: nothing was created or changed. It compares what exists for **Desert Eagle, AWM and Cuffs** (viewmodel and character) with the Phase 1 animation list of [roadmap.md](roadmap.md). Sources: the Studio assets under `ReplicatedStorage.Assets` (clip lengths read through `KeyframeSequenceProvider`), the code that plays them (`combat/controllers/viewmodels`, `player`, `npc/client`), and a play test that ran every viewmodel clip on a copy of the rig listening for the marker names the code uses.

## 1. What exists

Viewmodel clips (`Assets/Viewmodels/Animations/<Weapon>`; one shared arms rig, `Assets/Viewmodels/Viewmodel`):

| Clip | Desert Eagle | AWM | Cuffs |
|---|---|---|---|
| Idle | 2.96 s, loop | 2.96 s, loop | 3.00 s, loop |
| Equip | 0.76 s | 0.92 s (priority Core) | **none** |
| Fire | `Fire/Fire1` 0.44 s | `Fire/Fire1` 1.00 s | `Fire/Fire1` and `Fire/Fire2` 0.84 s (primary swing, picked at random) |
| Secondary attack | - | - | `Final` 1.80 s (stretched to the attack's cooldown) |
| Reload | 3.16 s | 4.36 s | - |
| Run | 0.80 s, loop (priority Movement) | 0.96 s, loop | **none** |
| Inspect | `Inspect/Inspect1` 3.96 s | `Inspect/Inspect1` 4.76 s | **none** |

Character (third person):

| Animation | State |
|---|---|
| Slide | `Assets/Characters/Animations/Movement/Slide`, played by the ability |
| Idle, walk, run, jump, fall | Roblox's default `Animate` script (players); the default R15 ids for NPCs (`game/asset_ids/AnimationIds.Npc`: Idle, Run) |
| Holding a tool | Roblox's default "tool none" pose for every weapon (the clip `507768375` is the one that shows in Animation Memory) |

## 2. Roadmap list against reality

| Roadmap item | Desert Eagle | AWM | Cuffs | Notes |
|---|---|---|---|---|
| **Viewmodel: draw (equip)** | exists | exists | **missing** | code plays `Equip` on every weapon; with no clip it does nothing |
| Viewmodel: holster | **missing** | **missing** | **missing** | no clip and no code: unequip just hides the viewmodel |
| Viewmodel: reload | exists | exists | n/a (melee) | played, stretched to the weapon's reload time |
| Viewmodel: inspect | exists, **never played** | exists, **never played** | **missing** | `MeleeVMComponent.playInspectAnimation` exists and nothing calls it; firearms have no inspect call and no input |
| Viewmodel: sprint | exists, **never played** | exists, **never played** | **missing** | `Run` is never played: running only moves the viewmodel with the code-driven bobbing |
| Viewmodel: slide | **missing** | **missing** | **missing** | the ability plays the character's Slide, nothing on the viewmodel |
| Viewmodel: jump / land bob | **missing** | **missing** | **missing** | only the code-driven bobbing and kick; no clips |
| Viewmodel: shared base set + per-weapon overrides | **missing** | | | every weapon has its own complete folder; there is no shared set to override (a weapon without a clip just has none) |
| Viewmodel: fire | 1 variation | 1 variation | 2 swings + `Final` | the picker supports many `Fire<N>` and avoids repeating the last one |
| **Full body: equip / fire / reload poses per class** | **missing** | **missing** | **missing** | others see the default tool pose for every weapon; no clip at all |
| Full body: slide | exists (shared) | exists (shared) | exists (shared) | |
| **Full body: death** | **missing** | | | no death clip: players use the engine's break-joints ragdoll; NPCs use the unanchored ragdoll (`EntityClient:die`) |
| **Hit reactions** | **missing** | | | no flinch clip, no code |
| Better ragdoll on death | basic only | | | break-joints for players, a timed unanchored ragdoll for NPCs; no impulse from the hit direction, no get-up |
| **Markers drive sound and VFX** | **no clip has a marker** | | | see section 3 |

Third-person NPC animation also covers only Idle, Run and Slide: an NPC that shoots or swings shows no pose for it.

## 3. Finding: the markers are missing in every clip

The code is ready for markers: `Sound` / `RandomSound` (parameter = `Equip`, `Reload`, `Shoot`, `Swing`) for sounds, and `StartEffect` / `EndEffect` for particle effects, all connected in `BaseVMController.bindAnimationEvents` (the `Shrink` / `Restore` weapon-scale markers were removed on 2026-12-04, after this audit). The play test loaded all 16 viewmodel clips on a copy of the rig, played each one and listened for those six names (including the two removed ones): **none fired in any clip**, and reading the published keyframe sequences showed no marker either. Consequences, today:

- The Desert Eagle's own `Equip`, `Reload` and `Shoot1` sounds never play for the **local player's viewmodel** (they only play for **other players'** shots, from the tool's emitter in `CombatServiceClient._onReplicateShot`). The AWM and Cuffs have no sound at all (their assets are also missing: [sound-assets.md](sound-assets.md)).
- Effects that would run from `StartEffect` / `EndEffect` do not run either (none is authored yet). The local muzzle flash is not affected: `AssaultVMComponent.playShootAnimation` emits it from code on every shot.

Fixing it is animation work (add the markers to the clips in the animation editor and republish them) or a small code change (play the shot sound from the controller instead of from the clip); either way it belongs with the animation pass.

## 4. What the animation pass needs to do (the list for later, not started)

1. Markers on every existing clip (`Sound` / `RandomSound`, `StartEffect` / `EndEffect`), or move the shot sound into the controller.
2. Cuffs: `Equip`, `Run` and `Inspect` (they have only Idle, two swings and `Final`).
3. All weapons: `Holster`, `Slide`, jump and land clips; decide whether `Run` replaces the code-driven bobbing; hook `Inspect` to an input (and to the touch layout).
4. A shared base set (draw, holster, sprint, slide, jump, land) with per-weapon overrides.
5. Third person: equip, fire and reload poses per weapon class (pistol, sniper, melee), for players and NPCs.
6. A death clip, hit reactions and a ragdoll that follows the direction of the shot.
7. More `Fire<N>` variations for the Desert Eagle and the AWM.
