# NPCs

NPCs under `src/features/npc/`. For now they only **move**; combat and reactions come later.

## Why this shape

Humanoids are expensive, so the **server has none**: an NPC there is data in a `jecs` world, and
the **client renders it**.

- **Server (`NPCServiceServer` + `server/EntityServer` + `server/NPCNavigator`)**: the service
  only creates one `EntityServer` per NPC, caches them, runs the tick and replicates. An
  `EntityServer` is a handle over the NPC's entity (it caches the component tables and owns
  `update`/`step`/`think`/`teleport`/`writeEntry`); the shared `NPCNavigator` owns the roam zone,
  the voxel world, the A* and the search stats. The entity has components `Info` (id, account, name),
  `Motion` (feet position, path progress, fall speed), `Path` (the voxel path), `Brain` (state,
  timers, flags) and `Token` (a `DamageToken`). A fixed **20 Hz** tick
  (`TICK_RATE`) moves them (`server/NPCMotion`, pure), thinks (a staggered 5 Hz: park, perceive,
  slide, path request) and replicates. Pure decisions live in `NPCRules`.
- **Replication**: once per tick one **unreliable binary packet** (`shared/NPCSnapshot`, 17 bytes
  per NPC: id, feet position, facing, state) with every moving NPC, plus everyone once per
  `FULL_SYNC_INTERVAL` to cover drops. Who the NPCs are (id, account, name) goes through one shared **replica** (`Constants.ROSTER_REPLICA`, `{ npcs = { { id, userId, name } } }`, `replicate`d, created with the service): clients get the whole list on arrival and an `Insert` for each new NPC. See `docs/replication.md`.
- **Client (`NPCServiceClient` + `client/EntityClient`)**: the service keeps one `EntityClient` per
  NPC and tells it to `spawn()`/`despawn()` by distance; the entity builds its avatar from its
  account (template once per account, cloned, one build at a time), moves it every frame to the position interpolated from the
  packets (`shared/NPCTrack`, `INTERP_DELAY` behind, no extrapolation, snaps on teleports) and
  plays Idle / Run / Slide through the `Animate` class. The root part is anchored: the model is
  placed by `PivotTo` and the Motor6D animations still play.
- **Rendering distance**: a model is built the first time its NPC is within
  `RENDER_SHOW_DISTANCE` of the camera. Beyond `RENDER_HIDE_DISTANCE` it is parked in
  ReplicatedStorage (never destroyed) and returns to Workspace when near again.
- **Names**: 17 NPCs by default, each copying an existing account found from id `FIRST_USER_ID`
  (1,235,531,178), `USER_ID_STEP` (30) apart; names come from `UserService` (display name),
  are already filtered by Roblox. They are used
  for the kill feed and scoreboard only: the overhead name is hidden
  (`DisplayDistanceType.None`). Falls back to `NPC <id>` on failure.
- **Collision**: client models and hitboxes use the players' collision group
  (`PlayerConstants.COLLISION_GROUP`), so they do not collide with players or each other.
- **Hitbox**: every model has a `Hitbox` part (`ReplicatedStorage.Assets.VFX.Debug.Hitbox`, sized
  `HITBOX_SIZE` = 2.5 x 5.5 x 2.5, feet on the ground), not collidable or queryable, tagged
  `HITBOX_TAG`, invisible until the F4 debug view shows it. That part is client-only; the server
  has no parts for NPCs, so it does the same check with pure math (see Taking damage below).
- **Debug (F4, Studio only)**: the client subscribes with `NPCDebugEvent`; the server then sends
  each NPC's encoded path when it changes and the stats when they change, to subscribers only.

## Movement and voxel paths

- `server/VoxelPath` is a pure A* over a voxel grid (3 studs) with one ground height per
  column, probed from the height the agent arrives at, so multi-level maps work. 8
  directions, no corner cutting, flat collinear runs merged, node budget per search.
- `server/VoxelWorld` answers its `probe` from the live world: a downward raycast (slope,
  water) plus a clearance box (anything solid in the agent's space blocks the column).
  Results are cached per column and layer until the zone changes (`clear()`).
- `server/NPCMotion` walks the path with no physics: heights are linear between waypoints (ramps
  and steps just work); a waypoint more than `VOXEL_MAX_STEP_DOWN` lower is a **drop**: the NPC keeps
  walking and falls with `Workspace.Gravity` until it lands.
- **Ramps and drops in the search**: the clearance box ignores the part the NPC stands on (a ramp
  union's query shape is its bounding volume, which used to block every ramp column). The
  ground ray reaches `VOXEL_MAX_DROP` below the NPC, so a ledge or bridge edge connects to the
  platform under it (drops are one-way, and cost `VOXEL_DROP_COST` per voxel so a nearby ramp wins).
- Known limits: a 3-stud voxel blocks doorways narrower than that, only `MAX_PATHS_PER_TICK` paths
  are computed per tick, and there are no dynamic obstacles beyond the cache invalidation on zone
  change. NPCs do not collide with players, so nothing pushes them off their path.
- **Chained paths**: `NEXT_PATH_DISTANCE` studs before the end of its path an NPC computes the next
  one *from that end* (`NPCNavigator:findNextPath`, stored in `Brain.nextPath`) and, on arriving,
  starts it at once with no pause. A failed search is retried after `NEXT_PATH_RETRY`; stranded
  NPCs keep using the normal request, and without a queued path the old `IDLE_PAUSE_*` pause applies.
- They always run (`RUN_SPEED` = the Run ability's speed). Every few seconds a running NPC
  slides: `SLIDE_SPEED_MULTIPLIER` times faster for `SLIDE_DURATION` plus the Slide animation.
- **Stranded NPCs**: when searches to the roam anchors keep failing (e.g. on a ledge with no way
  down, such as one fenced by a rail), the NPC wanders to goals near itself, retries an anchor
  every few requests with a larger node budget, and is teleported to a spawn after
  `STRANDED_RESCUE_AFTER` seconds. All tuning is `STRANDED_*` in `Constants`.

## Lobby, maps and distance

- Zones: the lobby (parts tagged `LobbySpawn`) and the round's map. `RoundServiceServer`
  calls `enterMap(spawns, waypoints)` after cloning the map (NPCs are teleported to its
  spawns and roam its `Waypoints` parts, or around the spawns) and `enterLobby()` before
  destroying it.
- An NPC with no player within `DESPAWN_DISTANCE` is parked: not simulated (one packet when it
  stops, then only the periodic full sync). It resumes when a player is within `SPAWN_DISTANCE`
  (smaller, so it does not flicker at the limit). With nobody on the server they are all parked.
  **While a match runs (`armed`) nobody parks** (`Tick.alwaysActive`): the NPCs enter the map and play on
  their own, whether or not a player has joined or is near. This is the server rule; the client's render
  distance above is independent.

## Combat

While a round's map is loaded (`enterMap` .. `enterLobby`) every NPC is **armed**: its `EntityServer`
owns an `NPCFighter` that fights like a player would, and in the lobby nobody carries anything.

- **The tool is real.** The server clones the weapon from `ToolTypes` (default `DEFAULT_WEAPON`, the
  Desert Eagle) into `ReplicatedStorage.NPCTools` with the attribute `NPCId`. Clients
  (`NPCServiceClient:_watchTools`) give it to that NPC's `EntityClient`, which welds the very same
  instance into the avatar's right hand (it goes back to its folder before the avatar is destroyed,
  because destroying the avatar would destroy the replicated tool). That is what lets the normal
  `ShotReplicate` work: the muzzle flash, the sound emitter and the beam start at the tool in the
  NPC's hand. A tool that is not in Workspace (an NPC whose avatar this client does not render) only
  draws the beam from the origin the server sent.
- **Target and weapon** (5 Hz, `NPCFighter:think`, rules in the pure `NPCCombatRules`): the nearest
  visible **player or other NPC** within `FIGHT_RANGE` (everyone is hostile to everyone; line of sight
  by raycast from `EYE_HEIGHT`, an NPC target is aimed at the middle of its hitbox); it sticks to its
  target while it stays visible and forgets it after `LOSE_TARGET_AFTER`. **It keeps walking its
  roam path while it fights** and faces the target (strafing, with the run animation). Within
  `MELEE_ENTER_DISTANCE` it swaps to the Cuffs; beyond `MELEE_EXIT_DISTANCE` it swaps back (a new
  tool each time).
- **Firing** (20 Hz, `NPCFighter:update`): `REACTION_TIME` after acquiring a target, then the weapon
  data's `fireRate`, magazine and reload, with a large `AIM_ERROR_DEGREES` of extra spread (plus
  `AIM_ERROR_MOVING_DEGREES` while walking) so they are deliberately inaccurate. The fighter only aims: it passes a shot (eye CFrame looking at the target, spread in degrees, server time) to `CombatServiceServer:npcShoot`, which resolves it with the weapon's projectile kind (`Hitscan.resolveAuthoritative`) and applies each hit through `applyHit` (same damage and headshot rule as
  a player's shot, assists and kill feed included, and `ShotReplicate` to every client) and sword hits
  through `npcMelee`. `DAMAGE_MULTIPLIER` scales both. A kill on a player fires `Eliminated`
  with the NPC as attacker, so the round scores it (see Rounds below).
- **NPC vs NPC**: `CombatServiceServer:npcShoot` also asks `NPCServiceServer:resolveHit` (the same
  box/head math players' shots use, no rewind, the shooter excluded through its id) for every ray; the
  NPC counts when it is nearer than whatever the cast hit, and the beam ends there. Melee uses
  `npcMeleeNPC`. The shooter is recorded in the victim's `DamageToken` as its **attacker identity**
  (a table `{ UserId, DisplayName, npcId }`, always the same one, so tokens merge), which is what
  `NPCDeath` handlers get from `GetLastDealer()` when an NPC killed it; kills reach the kill feed.
  An NPC that nobody can see (parked) neither shoots nor is a target.
- **Limits**: there
  are no aim or swing animations (the arm just holds the weapon), no chasing (they fight what comes
  within range) and the Cuffs has no swing replication (it is the same for players).

## Perception and damage

- There is no separate perception step: targeting lives in `NPCFighter` (line of sight and range).
- **Health** (`MAX_HEALTH`, in the `Brain`): `NPCServiceServer:damageNPC(id, amount, dealer?)` ->
  `EntityServer:damage` lowers it and records the dealer in the NPC's `DamageToken`. At 0 the NPC
  enters the `Dead` state: it stops, the state travels in the normal snapshot (repeated by the
  periodic full sync), and `EntityClient:despawn(true)` releases its avatar. `RESPAWN_DELAY`
  seconds later it returns with full health at a random point of the zone; a fresh avatar is
  built when a client next sees it. Dead NPCs ignore damage and do not count for perception.
  On the clients the avatar **ragdolls** where it fell (`EntityClient:die`): it is unanchored and its
  Humanoid dies, so the rig drops its animation constraints and the limbs go loose, like a dead
  player's; the weapon goes back to its folder and the hitbox is removed. After `RAGDOLL_TIME` the
  avatar is released. There is no death animation besides that.

## Rounds

NPCs are participants of the round. `FFA` puts every NPC on the scoreboard (key
`RoundMath.npcKey(id)`, the negative of the NPC id, so it never collides with a user id; the score
row and the winners carry `isNpc`) and `RoundServiceServer` counts them in `participants`. Every
kill scores in any direction: a player victim comes from the `Eliminated` signal
(attacker: a Player or an NPC attacker identity), an NPC victim from `NPCDeath`, whose token's
`GetLastDealer()` is the killer (a Player or another NPC). An NPC keeps its stats across its
respawns, and can place among the winners.

## Taking damage

Players kill NPCs through the combat service's `HitTargetRegistry`: `NPCServiceServer` registers a
provider of kind `"NPC"`, so every ray of a shot (and every melee swing without a Humanoid target) is
also tested against the NPCs, server-authoritatively (no client claim is trusted).

- **Hit math** (`server/NPCHitbox`, pure, tested): an oriented box from the NPC's feet position and
  yaw. The body is `HITBOX_SIZE` (2.5 x 5.5 x 2.5, feet on the ground) plus `HIT_PADDING` studs of
  slack (the same magnetism as a player's spherecast). The **head** is a mini box
  `HEAD_HITBOX_SIZE` (2.5 x 1.25 x 2.5) at the top centre of the body, exact: a shot is a headshot
  when the ray touches it and no other part of the body came first. A future critical chance would
  be decided by the caller from that result.
- **Lag compensation**: the service keeps a short position history per NPC (like players') and each
  ray is judged against where the shooter saw the NPC (`PositionHistory.rewindTime`, same
  constants as players). A teleport clears the history.
- **Damage**: `CombatServiceServer._applyRegistryHit` uses the weapon's head damage on a headshot
  (the normal damage otherwise, and for weapons without a head value), calls `damageNPC`, tells
  the shooter with `HitConfirm(damage, headshot, killed, unpredicted)` (`unpredicted`: the client's
  own cast cannot see NPCs, so the hitmarker comes from the server) and, on a kill, announces it in
  the kill feed. A wall (or a character) hit first by the server's own cast blocks the shot.
- **`NPCDeath`**: the `NPCDeath` signal is a signal fired with the `EntityServer` when an NPC
  dies, before it respawns. Its `DamageToken` is still full at that point: `getToken():GetLastDealer()`
  is who landed the final blow; the summed tokens (`GetKillerAndAssists`) hold everyone else, for
  assists. Nothing scores or rewards from it yet (round modes only count player kills).

## Tuning

Every number is in `npc/Constants.luau` (shared by both sides through `duplicated-modules`, as is
`npc/shared/`); `server/` is server only (`context-server`).
