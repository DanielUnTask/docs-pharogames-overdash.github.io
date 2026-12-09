# VFX: what exists and what is missing

Audit of 2026-12-03 against the Phase 1 VFX list of [roadmap.md](roadmap.md). Like the sounds ([sound-assets.md](sound-assets.md)), every effect is a **hook**: the code looks the template up by name under `ReplicatedStorage.Assets.VFX` and falls back to what exists (or does nothing) when the template is missing, so nothing errors while the asset is pending.

## What exists

| Item | State | Notes |
|---|---|---|
| Muzzle flash | exists | `FlashEmitter` / `CircleEmitter` under each weapon's `FireAttachment` (Desert Eagle, AWM; viewmodels run theirs from animation markers) |
| Bullet tracer | exists, one shared | `Projectile/ProyectileBeam`; the projectile profile's `visual.beam` picks the part, the default is used when it does not exist |
| Impacts | generic only | `Projectile/CharacterImpact`, `Projectile/EnvironmentImpact`. **Per material is coded** (see below) |
| Slide trail | exists | `Abilities/SlideParticles` |
| Long jump burst | exists | `Abilities/JumpParticles` |
| Speed lines | done, no asset | code-built screen effect (`ScreenEffects`), only while sliding, eased in and out |
| Damage vignette | done, no asset | code-built red edges; a flash per hit plus a pulsing edge at low health |
| Spawn effect | done for the local player | white screen flash; others see `Abilities/SpawnParticles` when it exists |
| Kill effect | built-in base | white-to-red burst and a white flash of the character; styles = templates under `Kill/` |
| Particle quality | done | "Effects quality" slider in Settings > General; phones use half of it |

## Template names to create in Studio (all optional, the code runs without them)

All under `ReplicatedStorage.Assets.VFX`. Copy `Projectile/EnvironmentImpact` as the starting point for each impact.

| Template | Type | Notes |
|---|---|---|
| `Projectile/Impacts/Flesh` | Part | `SparkEmitter` + `CircleEmitter` (red/dark sparks); no decal |
| `Projectile/Impacts/Metal` | Part | `SparkEmitter` + `CircleEmitter`; optional `Decal` named `BulletHole` (metal hole texture) |
| `Projectile/Impacts/Concrete` | Part | same; chips and dust, decal `BulletHole` |
| `Projectile/Impacts/Wood` | Part | same; splinters, decal `BulletHole` |
| `Projectile/AWMBeam` (and one per new weapon) | Part | copy of `ProyectileBeam` with its own look; then set the weapon's `projectile = { profile = "Bullet", visual = { beam = "AWMBeam" } }` |
| `Projectile/Models/Rocket`, `Projectile/Models/Grenade` (one per ballistic profile `visual.model`) | Part | the flying body of a ballistic projectile (Anchored, no collision/query/touch; it is moved along its arc, front = LookVector = flight direction). Without it a small orange neon ball is drawn |
| `Explosions/Default` (and `Explosions/<style>` for a profile's `explosion.style`) | Part | burst where an explosive shot ends: emitters with an `emitAmount` attribute, like the kill templates. Without it a visual-only Roblox `Explosion` is drawn |
| `EjectAttachment` on each weapon's `Handle` | Attachment | with a `ParticleEmitter` (Rate 0, the shell mesh/texture, a sideways speed). Needed in four places per weapon: `Assets/Tools/<Category>/<Weapon>/Handle` and `Assets/Viewmodels/Models/<Category>/<Weapon>/Handle` (Desert Eagle and AWM) |
| `Kill/Default` | Part | optional: replaces the built-in kill burst. Emitters need an `emitAmount` attribute (particles per burst). Cosmetic kill VFX later = `Kill/<Style>` |
| `Pickups/Coins`, `Pickups/Heal` (a profile's `visual.template` in `PickupData`) | Part or Model | the floating look of a pickup (made inert, bobbed and spun by code; pivot = centre). Without it a billboard is drawn: the coin icon, or a green "+" |
| `Abilities/SpawnParticles` | Part | burst at the feet of a character that appears; emitters need `emitAmount` |

In a template, an attribute `emitAmount` on a ParticleEmitter sets how many particles it emits per burst (the quality scale multiplies it). An impact template without it uses 10 sparks and 2 ring particles.

## How the effects are built

- **`FXPool`** reuses impact and tracer parts instead of cloning one per shot, and caps how many are alive (60 at full quality). Extra effects are not shown.
- **`FXQuality`**: the "Effects quality" setting (25-100%) times 0.5 on touch devices. Emit amounts and emitter rates follow it; the live-effect cap follows it too. Below 10% effects are off.
- **Bullet holes**: a surface template with a `BulletHole` Decal leaves it on a ring of 24 reusable parts (the oldest hole is recycled), hidden after 12 s.
- **`VFXServiceClient`** + **`ScreenEffects`**: damage vignette, slide speed lines and spawn flash, three objects in a `Folder` named `Effects` inside the UI `Root` (no ScreenGui): a red Frame (vignette), an ImageLabel with the speed-lines image (`ImageIds.Effects.speedLines`) and a white flash Frame. The look is the one authored in `StarterGui.Vignette` and `StarterGui.SpeedLines` (reference only, copied in code); each is shaped by one `UIGradient` (see `.claude/skills/ui-app/references/uigradient.md`).
- Pure rules (impact kind, quality scale, budget, alpha curves) are in `core/utils/math/fxMath`, unit tested.
