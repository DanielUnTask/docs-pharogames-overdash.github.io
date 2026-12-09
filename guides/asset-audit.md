# Asset audit

Audited 2026-12-02 (read-only, via Studio MCP + Grep). Compared against [roadmap section 6](roadmap.md#6-proposed-asset-organization) and `game/search/*`, `game/asset_ids`. **Nothing has been moved yet**; section 6 is the proposed plan awaiting approval.

## Applied 2026-12-02

Plan applied as written (rename `Proyectile` folder only, rename tool to `DesertEagle`, archive, leave `Workspace`). Correction: move 14 (`SoundGroups`) was **reverted**, because `SoundManager` requires `SoundService.Sound.SoundGroups`. Section 1 below is the layout *before* the change; the new layout is in `MEMORY.md`.

**Archived in `ServerStorage.Archive`** (nothing deleted): `Animations/BotAnimations`, `Animations/Viewmodels` (duplicate), 2x `SoundTarget` ObjectValues, `StarterGui/Old-Root`. Emptied folders `Assets/Effects`, `Assets/Animations`, `Assets/Models` were removed.

## 1. Current structure (before the change)

```
ReplicatedStorage
  Assets
    Proyectile/              ProyectileBeam, CharacterImpact, EnvironmentImpact      (typo: Projectile)
    Viewmodels/
      Viewmodel              shared arms rig
      Models/Pistols/DesertEagle, Models/Sniper/AWM      (weapon part models, no Cuffs)
      Animations/DesertEagle, AWM, Cuffs
    Tools/
      Pistols/"Desert Eagle" (Tool, space in name), Melee/Sword, Melee/Cuffs (empty Tool), Snipers/AWM
    Models/DefaultCharacter, Hitbox
    Animations/
      BotAnimations/Walk, Idle, Run          (legacy http://www.roblox.com/asset ids)
      Movement/Slide
      Viewmodels/DesertEagle, AWM, Cuffs     (DUPLICATE of Viewmodels/Animations)
    Effects/SlideParticles, JumpParticles
ServerStorage
  ServerAssets/InputAssets/{AbilityContext, BackpackContext, WeaponContext, DeathContext}
  ServerAssets/Maps/{FFA/Baseplate, TDM, CTF, CTP}   (TDM/CTF/CTP empty)
  RBX_ANIMSAVES, "Eclipse Animator Saves"            (animation-plugin leftovers, loose)
SoundService
  Audio/{Busses(UI,World), MainFader, MainListener, MainOutput, Emitters}
  Audio/Audios/Combat/{DesertEagle/{Shoot/Shoot1,Reload,Equip}, Hit/{Hitmarker,HeadHitmarker}}
  Audio/Audios/Platform/Character/{Slide, LongJump}
  Audio/Audios/UI                                    (empty)
  Sound/Sounds/Combat/Hit/{Hitmarker,HeadHitmarker}  (legacy Sound duplicates of the above)
  Sound/Sounds/UI (empty), Sound/SoundGroups/SoundGroup (unused)
StarterGui
  Root/HUD/{Sights, BottomHolder, Weapon, Death}
  Root/Windows/{Touch, KillFeed, Spectate}
  Old-Root                                           (104 descendants, old UI, no code uses it)
Workspace
  Targets (5), VFX (5), Baseplate                    (dev leftovers; Proyectiles folder created at runtime)
```

## 2. Problems

**Loose / misnamed**
- `Proyectile` is a typo and doubles as the VFX folder (beams + impacts). Names `ProyectileBeam` are also in weapon data (`beamName`) and effect names (`ProyectileBeamEffect`).
- `Tools/Pistols/"Desert Eagle"` has a space; everything else says `DesertEagle`. `ToolTypes` keys on the spaced name; `LoadoutRules`/data use both forms.
- Category folders disagree: `Models/Sniper` vs `Tools/Snipers`; `Models/Pistols`; no `Rifles`.
- `Assets/Animations/Viewmodels` duplicates `Assets/Viewmodels/Animations` (same ids). Only the latter is used by code (`AnimationTypes`).
- `Assets/Models` mixes unrelated things (`DefaultCharacter`, `Hitbox`); `Assets/Effects` vs `Assets/Proyectile` are both VFX.
- `SoundTarget` ObjectValue inside Tools Desert Eagle/AWM: obsolete (MEMORY.md: "No SoundTarget ObjectValue anymore").
- `Tools/Melee/Cuffs` is an empty Tool; `Sword` is NPC-only. Fine, but undocumented.
- `Audio/Audios/Platform/Character` holds ability sounds (path in `SoundTypes` is `Platform/Character`) while weapon sounds are under `Combat/<Weapon>` (not `Weapons`).
- Legacy `Sound/Sounds/Combat/Hit` duplicates `Audio/Audios/Combat/Hit` (both used: `SoundTypes.Sounds.Hitmarker` vs `.Audios.Hitmarker`).
- `Root` uses `HUD` / `Windows` folders; matches the code. `Old-Root` is dead weight.

**Assets without a lookup in `game/search`**
- VFX: `Proyectile/*`, `Effects/SlideParticles`, `Effects/JumpParticles` are accessed by raw path in `vfx/effects/*.luau`.
- `Models/Hitbox`: path in `npc/Constants.HITBOX_ASSET_PATH`; `Models/DefaultCharacter`: no code reference found by grep (check before archiving).
- `Animations/Movement/Slide`: raw `ReplicatedStorage.Assets.Animations.Movement` in `AbilityServiceClient`; path in `npc/Constants.SLIDE_ANIMATION_PATH`.
- `Animations/BotAnimations`: no code reference (NPC ids are inline, see below).
- Maps: `round/Constants.MAPS_PATH` (a constant, acceptable; not in `search`).
- `SoundService.Audio.Emitters.CharacterAudioEmitter`, busses: handled by `AudioManager`.

**Sound gaps (no sound entries in `SoundTypes`)**: AWM and Cuffs have no `sounds`; no UI, footstep, jump/land, music assets (UI folders are empty).

**Hardcoded ids in code (Grep `rbxassetid://`)**
| File | Ids | Move to |
|---|---|---|
| `core/ui/components/killFeedEntry.luau:25-27` | 3 images (center, killer, victim) | `game/asset_ids/ImageIds` (`KillFeed`) |
| `features/npc/Constants.luau:72-73` | `Idle` 507766388, `Run` 507767714 (Roblox default animations) | new `game/asset_ids/AnimationIds` (`Npc`) |
| `ImageIds.luau` `Cuffs.icon = ""` | empty icon | needs an asset (decision) |

Ids that live only in Studio instances (sounds, animations) are fine, but have **no registry**: a list is useful when re-uploading assets.

## 3. Proposed moves (from -> to)

Structure follows the roadmap with minimum churn (names code already uses stay). `ReplicatedStorage.Assets`:

| # | From | To | Code to update |
|---|---|---|---|
| 1 | `Assets/Proyectile` | `Assets/VFX/Projectile` (keep child names `ProyectileBeam` etc. for now) | `proyectileBeamEffect`, `impactEffect` |
| 2 | `Assets/Effects/*` | `Assets/VFX/Abilities/*` | `slide`, `longJump` effects |
| 3 | `Assets/Animations/Movement` | `Assets/Characters/Animations/Movement` | `AbilityServiceClient`, `npc/Constants.SLIDE_ANIMATION_PATH` |
| 4 | `Assets/Animations/BotAnimations` | `ServerStorage.Archive` (unused) | none |
| 5 | `Assets/Animations/Viewmodels` (duplicate) | `ServerStorage.Archive` | none |
| 6 | `Assets/Models/Hitbox` | `Assets/VFX/Debug/Hitbox` | `npc/Constants.HITBOX_ASSET_PATH` |
| 7 | `Assets/Models/DefaultCharacter` | keep as `Assets/Characters/DefaultCharacter` (confirm unused first) | none found |
| 8 | `Tools/Pistols/"Desert Eagle"` | rename `DesertEagle` | `ToolTypes` keys, loadout/weapon data using `"Desert Eagle"` (to audit) |
| 9 | `Tools/Snipers`, `Models/Sniper` | `Snipers` in both | `WeaponModelTypes` searches recursively: no change |
| 10 | `SoundTarget` ObjectValues | `ServerStorage.Archive` (obsolete) | none |
| 11 | `Audio/Audios/Combat/DesertEagle` | `Audio/Audios/Weapons/DesertEagle` | `SoundTypes` paths |
| 12 | `Audio/Audios/Platform/Character` | `Audio/Audios/Abilities` | `SoundTypes` paths |
| 13 | `Audio/Audios/Combat/Hit` | keep (`Combat/Hit`) | none |
| 14 | `Sound/SoundGroups/SoundGroup` | `Archive` (unused) | none |
| 15 | `StarterGui/Old-Root` | `ServerStorage.Archive` | none |
| 16 | `ServerStorage.RBX_ANIMSAVES`, `Eclipse Animator Saves` | leave (plugin-owned); mention only | none |
| 17 | `Workspace.Targets`, `Workspace.VFX` | leave (dev scene) unless you say they are junk | none |

New lookups to add in `game/search`: `VFXTypes` (projectile/impact/ability effects), `CharacterAnimationTypes` (movement + NPC), `HitboxTypes`/path in `VFXTypes`; `ToolTypes` renamed keys.
New registry: `game/asset_ids/AnimationIds` (NPC + any inline ids), kill feed images in `ImageIds`.

## 4. Decisions needed

1. Rename the `Proyectile*` names (folder, `ProyectileBeam`, `beamName`, effect name) to `Projectile*`? Cheap now, touches weapon data and Studio instances. Default in this plan: rename the folder only (move 1), keep child names.
2. Rename the tool `"Desert Eagle"` to `DesertEagle` (move 8)? Needs a grep of every use of the spaced name; saved player data could contain it (check `DataTemplate`).
3. OK to archive `Old-Root`, `BotAnimations`, duplicate viewmodel animations and `SoundGroup`?
4. Leave `Workspace.Targets`/`Workspace.VFX` alone?
