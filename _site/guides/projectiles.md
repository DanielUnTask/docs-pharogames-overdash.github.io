# Projectiles

How a shot travels is data, not weapon code. A weapon decides **when** it fires (input, ammo, fire rate,
recoil, spread); its `projectile` field decides **how** (profile in `game/template/ProjectileData`); `Combat`
decides **what a hit does** (damage, kill feed, assists, `HitConfirm`). Changing `projectile` changes how a
weapon fires everywhere: server, other clients, the shooter's own prediction.

## Profiles

`projectile = "Bullet"` or `projectile = { profile = "Bullet", range = 600, ... }` (overrides merged onto the
named profile; an unknown name errors).

| Profile | Kind | Notes |
|---|---|---|
| `Bullet` | Hitscan | 1 ray, 250 studs |
| `Buckshot` | Hitscan | 8 pellets, 60 studs |
| `Rocket` | Ballistic | 120 studs/s, straight, explodes (10 studs) |
| `Grenade` | Ballistic | 70 studs/s, full arc, 3 bounces, 2.5 s fuse, explodes (14 studs) |

- **Hitscan**: instant spherecasts. The client predicts and claims humanoid hits; the server re-casts and judges
  claims against the target rewound to when the shooter saw it (lag compensation).
- **Ballistic**: an analytic arc (`p0 + v0 t + g t^2 / 2`), so one launch packet is enough for every client.
  The server owns the bodies (no Instances), steps them on Heartbeat and ends them on contact, fuse,
  lifetime or range. `gravity` is a share of `Workspace.Gravity` (0 straight .. 1 full arc). Without `fuse`
  a body ends on its first contact (a target takes the hit, a wall bounces it while `bounce.max` allows);
  with `fuse` it never ends on contact: it bounces, rests, and goes off when the fuse runs out.
- **Explosion** (`explosion = { radius, damage, minDamage, style? }`, any kind): radial damage where the shot
  ends, linear falloff, blocked by walls, never to the attacker. It replaces contact damage.

## Why it is split this way

- The server never trusts the client's numbers: a ballistic shot sends only where and when it was fired; the
  server computes the velocity from the profile and starts the arc at the shot time (at most 0.2 s back).
- The shooter's own ballistic body appears at once (prediction) and is adopted by the server's launch, so it
  feels instant without trusting the client.
- Bodies are drawn by `FXPool` and the arc is computed, not simulated by physics, so hundreds of grenades cost
  a table and a spherecast each per frame.

## Turrets

Tag any part or model in the Workspace `Turret` and it shoots the nearest living player or NPC it can see.
Attributes (all optional): `Profile` (`"Rocket"`), `FireRate` (1.5 s), `Range` (120), `Damage` (40),
`Spread` (1 degree), `DisplayName` (`"Turret"`). A `Muzzle` attachment sets where it fires from. A gravity
profile is lobbed (`BallisticMath.aimDirection`). It is a world attacker: it hurts everyone and nobody scores
its kills.

## Placeholder weapons

`RPG` (Primary, Rifle, `Rocket`) and `GrenadeLauncher` (Secondary, Pistol, `Grenade`) use copies of the AWM and
Desert Eagle tools, models, animations, sounds and icons (`Assets/Tools/Rifles/RPG`,
`Assets/Tools/Pistols/GrenadeLauncher`). Replace them with real assets and point their `viewmodel`, `icon`
and `sounds` at those.

## Adding

- A new way to travel: a module in `features/projectile/kinds/` (contract in its `init.luau`) and, for the
  client, a view in `features/projectile/views/`.
- A new profile: an entry in `ProjectileData.Profiles`.
- Bodies and explosions to model: `docs/vfx-assets.md` (`Projectile/Models/<name>`, `Explosions/<style>`).
