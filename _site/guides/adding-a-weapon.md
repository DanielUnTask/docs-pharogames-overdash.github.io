# Adding a weapon

A checklist for a new weapon of an **existing type** (Pistol, Rifle, Sniper, Melee), based on how the Desert Eagle (`weapon_data/pistols.luau`) and the AWM (`weapon_data/snipers.luau`) are built. A new weapon *type* needs more: see the end.

**One name everywhere.** Pick a PascalCase name with no spaces (`DesertEagle`, `AWM`) and use it identically as: the data key, the Tool name, the viewmodel model name, the animation folder name, the sound folder name and the `ImageIds` key. The name is what `ToolTypes`, loadouts and saved data use. Humanized text ("Desert Eagle") is derived by `uiMath`.

Studio folders (`MEMORY.md`, "Studio asset layout"): `ReplicatedStorage.Assets` has `Tools/<Category>/<Weapon>`, `Viewmodels/Models/<Category>/<Weapon>` and `Viewmodels/Animations/<Weapon>`; sounds are in `SoundService.Audio.Audios/Weapons/<Weapon>`. Categories are plural folders (`Pistols`, `Snipers`, `Rifles`, `Melee`); code finds assets recursively by name, so the folder is organization only.

## 1. Studio assets (not in Rojo)

1. **Tool** `Assets/Tools/<Category>/<Weapon>`: a `Tool` with a `Handle` part (a plain part; copy the Desert Eagle's) and these attributes:
   - `_type` = `Pistol` | `Rifle` | `Sniper` | `Melee` (a `WeaponTypes` (`game/WeaponTypes.luau`) name; **required**: `LoadoutService` rejects the weapon without it; `InventoryServiceServer:getWeaponType` reads it);
   - `_ammo` = magazine size and `_reloading` = `false` (firearms only; melee has neither).
   A tool without a Handle (Cuffs) must have `RequiresHandle = false`.
2. **Weapon model** `Assets/Viewmodels/Models/<Category>/<Weapon>`: a `Model` with `Handle` (MeshPart + `SurfaceAppearance`), `FireAttachment` (muzzle; effects such as `Sparks`/`Hit` hang under it) and `ScopeAttachment` (aim point; the aim camera lines up on it). Melee without a model: skip it (`model = nil`).
3. **Animations** `Assets/Viewmodels/Animations/<Weapon>`: `Animation` instances `Idle`, `Equip`, `Reload`, `Run`; folders `Fire` (`Fire1`, `Fire2`... one picked per shot) and `Inspect` (`Inspect1`...). Melee uses `Idle`, `Fire` (one animation per attack) and `Final`. Animations must be published under the game's owner (an id from another owner fails to load). Build them with the `roblox-viewmodel-anims` skill (Blender + Rbx Animations); the animation names and the shared rig are fixed by `AnimationTypes.cloneFolder` and `ViewmodelTypes.clone`. The viewmodel rig itself (`Assets/Viewmodels/Viewmodel`) is shared by every weapon.
4. **Sounds** `SoundService.Audio.Audios/Weapons/<Weapon>`: `AudioPlayer` instances `Equip`, `Reload` and a `Shoot` folder (`Shoot1`, `Shoot2`...: a random one plays per shot). Optional: a firearm without sounds simply plays none.
5. **Animation markers** (inside the animations, in the animation editor): `Sound` with parameter `Equip` or `Reload`, and `RandomSound` with parameter `Shoot`, trigger the audio at the right frame (`Global.Attributes.SOUND_EVENT` / `RANDOM_SOUND_EVENT`).
6. **Icons**: two uploaded images, the kill-feed icon and the arsenal slot image (`icon_right`).

## 2. Registries (code, one place per kind)

1. `src/game/asset_ids/ImageIds.luau`: add `<Weapon> = { icon = "rbxassetid://...", icon_right = "rbxassetid://..." }`. Ids never go anywhere else (`tests/game/AssetIds.spec.luau` fails on inline ids).
2. `src/game/search/SoundTypes.luau`: add `Audios.Weapons.<Weapon>` with `Equip`, `Reload` and `Shoot = { ... }` entries, each `{ Name, Path = { "Weapons", "<Weapon>" [, "Shoot"] } }` (copy `DesertEagle`).
3. `src/game/search/ToolTypes.luau`: add the name in **both** the `Tools` type and the `Components` table.

`WeaponModelTypes` and `AnimationTypes` need no change: they look up by the names in `viewmodel` below.

## 3. Weapon data

Add an entry keyed by the weapon name in `src/game/template/weapon_data/<category>.luau` (`pistols`, `rifles`, `snipers`, `melee`). The type at the top of that file is the contract. Copy the closest weapon and change the numbers. Fields to set for a firearm:

| Field | Notes |
|---|---|
| `damage` | `normal`, `head` |
| `recoil` | fixed pattern (`pattern` of `Vector2(yaw, pitch)` degrees per shot), `reset`, `recovery`, `aimMultiplier` |
| `moveSpread` | `maxSpeed`, `penalty`, `air`; standing still is exact (no bloom) |
| `spread`, `aimSpreadMultiplier` | pistols/rifles: base + aim multiplier; snipers: `{ hip, aim }` |
| `handling` | `equipTime`, `aimTime`, `aimFov` (defaults in `Constants.DEFAULT_*`) |
| `fireRate`, `fireMode`, `canAim` | `fireMode` = `"Semi"` or `"Auto"` |
| `magazine` | `ammo` (= the tool's `_ammo`), `magazineSize`, `reloadTime` |
| `projectile` | how the shot travels: a profile name from `game/template/ProjectileData` (`"Bullet"`, `"Buckshot"` hitscan; `"Rocket"`, `"Grenade"` ballistic: `speed`, `gravity`, `lifetime`, `bounce`, `fuse`; any profile can add `explosion = { radius, damage, minDamage, style? }`, which replaces contact damage with radial damage) or a profile plus overrides, e.g. `{ profile = "Bullet", range = 600 }` (`pellets`, `radius`, `range`, `visual = { beam, beamSpeed }`; `beam` = a part in `Assets/VFX/Projectile`). Changing it changes how the weapon fires without touching its code |
| `cameraShake` | `amplitude` + optional influences |
| `icon`, `icon_right` | from `ImageIds` |
| `viewmodel` | `model` (Studio model name), `animations` (folder name), `modelOffset?`, `offset` (camera space) |
| `sounds` | `TableUtil.Copy(SoundTypes.Audios.Weapons.<Weapon>, true)` (a copy: `Lock` errors on frozen tables) |
| `crosshair?`, `aimAssist?` | optional overrides over the category defaults (`crosshairData`, `aimAssistData`) |

The server validates every shot against this same data (`validate*` and `ShotRules`), so there is nothing to add on the server for an existing type.

## 4. Loadout

- Weapons are chosen by name through `LoadoutServiceServer`/`LoadoutRules` (slots `Primary`, `Secondary`, `Melee`, `Item`); the type read from the tool's `_type` attribute decides what it is. The loadout is data only: it hands the names to `InventoryServiceServer:setTools`, which builds the Tools with `ToolTypes` (on every spawn). A weapon is available as soon as `ToolTypes` can build its tool.
- **The loadout screen** (hub > LOADOUT) lists every weapon that has weapon data (`weapon_data/<category>`) in the slot its type fits (`LoadoutCatalog.SLOT_TYPES`: Primary = Rifle/Sniper, Secondary = Pistol, Melee = Melee), with its stats and `icon_right`. A new weapon shows up there with no UI work. Set `selectable = false` in its data to keep it out of the screen (and out of what the server accepts), e.g. an NPC-only weapon. The server applies the same rule to a client's `SetSlot` request.
- To make it a default, change the seeded loadout in `LoadoutServiceServer._setupPlayer` (names only). Saved loadouts store names: **renaming a weapon breaks saved loadouts** that reference the old name.
- NPCs: `npc/Constants` `DEFAULT_WEAPON` / `MELEE_WEAPON` pick the NPC's weapons by the same name.

## 5. Verify

1. `pnpm build` (if you added files), `pnpm run docs`, `pnpm check` (the data file is type checked by Selene/Luau; the asset-id spec runs).
2. In Studio, press Play and check the console for missing-asset warnings and errors. Then run the weapon checklist from the `write-tests` skill, and in particular:
   - equip, switch away and back, no errors; equip animation finishes before firing (`equipTime`);
   - shoot: muzzle effect, beam, sound, recoil pattern, ammo count and kill feed icon; reload: animation, sound, `reloadTime`;
   - aim: FOV, scope or reticle, spread; sprint animation (`Run`), inspect;
   - hit a player and an NPC: hitmarker, headshot damage, server-confirmed kill;
   - touch layout (`TouchGun` buttons) and aim assist if the weapon is for mobile;
   - a bot holding it, if set as NPC weapon.
3. Update the data/registry docs if the *why* changed, add a changelog entry and commit (`finish-task`).

## A new weapon type (not covered above)

Add the name to `WeaponTypes` (`game/WeaponTypes.luau`), a data file and registration in `weapon_data/init.luau`, a component in `combat/controllers/firearms/` registered in `controllers/useComponent`. The server needs no new handler: `CombatServiceServer._onFire` takes any firearm whose tool `_type` matches its data category (spread is a number, or a `{ hip, aim }` pair like snipers), and how the shot travels comes from its `projectile` profile. See "New weapon type" in `MEMORY.md`.
