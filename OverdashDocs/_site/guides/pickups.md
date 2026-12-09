# Pickups (coins and heals)

Things lying in the world that a player (or an NPC) walks over to take. Feature `features/pickup`, data in
`game/template/PickupData.luau`.

## Why it is built this way

- **Server-authoritative and data only.** A pickup is a record in `PickupServiceServer` (no Instance on the
  server). The server checks distances every `COLLECT_INTERVAL` and decides who took it; a client only draws
  what it is told. An exploiter cannot collect from far away or take someone else's coins.
- **A spawn of coins is many pickups.** `spawn(Coins, position, 20, owner)` makes 20 pieces worth 1 (up to
  `MAX_PIECES`; a bigger amount makes pieces worth more, the total is kept: `PickupRules.split`). They fly in
  an arc from `position` and land scattered between `SCATTER_MIN_RADIUS` and `SCATTER_RADIUS`
  (`PickupRules.scatterOffset`: even angles with jitter), each on the floor under its point. A piece cannot be
  taken until it lands (`SCATTER_TIME`). A heal (`split = false`) is a single pickup at `position`.
- **Visibility per spawn.** `spawn(kind, position, amount, owner?)`: with an `owner` the `PickupEvent` goes only
  to that player and only they can collect it (the coins of their kill); without one everyone sees it.
- **Magnet.** A profile with `magnetRadius` (coins: 15 studs) pulls the pickup to the nearest allowed player inside it. The server decides (`pickMagnet`, `Attract` action with the flight time) and takes it when the flight ends; the client only animates the flight to the player's live position. Why: the server must stay the one that says who took it.
- **One collector.** The nearest allowed candidate inside the radius takes it (`PickupRules.pickCollector`),
  so a global heal is taken exactly once, by a player or an NPC. A heal needs someone hurt.
- **Late joiners** send `Sync` when their client starts and get every pickup they can see (a spawn fired
  before their Warp was ready would be lost).

## Kill drops

`PickupServiceServer` counts each player's kills (session, players and NPCs). On a kill:

| Drop | When | Who sees / takes it | Amount |
|---|---|---|---|
| Coins | every `COINS_EVERY_KILLS` kills | only the killer | `COINS_PER_PLAYER_KILL` / `COINS_PER_NPC_KILL` pieces of 1 |
| Heal | every `HEAL_EVERY_KILLS` kills | everyone, players and NPCs (one of them) | `HEAL_AMOUNT` health |

The heal lies on the floor under the victim and the coins scatter around it; they expire after the profile's `lifetime`
and are all cleared when the match phase ends. Tuning: `features/pickup/Constants.luau`.

## Client

- `PickupServiceClient` draws each pickup (arc from its drop point, then bob + spin) from `Assets/VFX/Pickups/<template>`, or a built-in
  billboard (coin icon `ImageIds.Currency.coin`, a green "+" for heals) while the asset does not exist.
- When the local player takes one it fires `collected(kind, amount, position)`; the `PickupPops` HUD app sends
  one coin icon per piece to the coin counter and shows one "+N" for everything taken within `POP_MERGE_TIME`.
  The `Currency` HUD reveals itself for `CURRENCY_SHOW_TIME` during a match, counts up to the new `cash` and
  pulses as coins land. It sits at `{0.5, 0}, {0.015, 0}` in the lobby and slides to `{0.93, 0}, {0.015, 0}`
  while the player is in a match (`PlayerServiceClient.inMatch`).
- Coins taken in one collection step are added to `cash` with a single write per player.

## Adding a kind

1. A `Kinds` id and a `Profiles` entry in `PickupData` (collectors, radius, lifetime, visual).
2. What taking it does: a branch in `PickupServiceServer._collect`.
3. Optional: a template in `Assets/VFX/Pickups/<name>` and a screen reaction in `PickupPops`.
