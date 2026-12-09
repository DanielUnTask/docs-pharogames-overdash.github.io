# Replication

How server state reaches the clients. Code: `src/features/replica/` (`ReplicaServer`, `ReplicaClient`); the public functions are in `docs/reference/replica.md`. The design follows MadStudio's Replica (tokens, `replicate` / `subscribe`, `OnNew`), on our own `Value` class (`src/core/classes/Value.luau`) and the Warp event `ReplicaEvent`.

## Model

- A **replica** is a `Value` tree owned by the server. The client holds a read-only mirror.
- It has a numeric **id** (on the wire) and a **token** (its kind: `"PlayerData"`, `"Loadout"`, `"NPCRoster"`). Several replicas may share a token, for example one `"Loadout"` per player; each client only receives the ones it can see.
- `ReplicaServer:create(token, data)` only builds it. Nobody sees it until:
  - `ReplicaServer:replicate(replica)`: every player, including the ones who join later (use it for world state such as the NPC roster);
  - `ReplicaServer:subscribe(replica, player)`: one player (use it for personal state such as `"PlayerData"` and `"Loadout"`); `unsubscribe` hides it again.
- `ReplicaServer:destroy(replica)` removes it from every client that holds it.
- Writes are plain `Value` calls on the server (`replica.slots.Insert(x)`, `replica.count(5)`); each one is sent to the players that hold the replica.

## Wire protocol (`ReplicaEvent`, reliable)

| Message | Direction | Payload |
|---|---|---|
| `Request` | client -> server | none: "send me my initial data" |
| `Create` | server -> client | list of `{ id, token, data }` (a copy of the data) |
| `Request` | server -> client | none: the acknowledgement that makes the client ready |
| `Update` | server -> client | `id, kind ("set" / "insert" / "remove"), path, ...value args` |
| `Remove` | server -> client | `id` |

## Handshake

1. `ReplicaClient.onInit` fires `Request` and repeats it every 2 s until the acknowledgement arrives (`isReady`).
2. The server answers **every** request with a `Create` snapshot of all replicas that client can see (replicated ones and those it is subscribed to) and the acknowledgement. It never ignores a repeated request: the first reply can be lost (Warp drops events sent before the client's network layer is ready), and a one-shot server would leave that client without data forever. The client skips ids it already has, so repeats are harmless.
3. From then on the client is a **holder** of those replicas and receives their `Update` / `Remove` messages. Writes sent to a client that has no snapshot yet are dropped on arrival; the snapshot already holds them.
4. `replicate` / `subscribe` after the client is ready send a `Create` for that replica right away. Before it is ready they are included in its snapshot.

## Using a replica on the client

```luau
ReplicaClient:OnNew("Loadout", function(replica)
	-- runs for the existing "Loadout" replica and for any created later
	const disconnect = replica.slots.Changed(function() ... end)
	return function() -- optional: runs when the replica is destroyed
		disconnect()
	end
end)
```

- `OnNew(token, observer)` is the normal way: it needs no waiting, so **never block a service's `onInit`** (Nodework starts no `onStart` until every `onInit` returns).
- `ReplicaClient:getReplicaAsync(token)` returns a Promise for a one-off wait (add `:timeout(seconds)`); `getReplica(token)` is the immediate lookup.
- Read with `replica.path()` and watch with `Changed`, `OnInsert`, `OnRemove`; never write on the client.

## Rules

- Per-player data: `create` + `subscribe(replica, player)`, and `destroy` when the player leaves.
- World data: `create` + `replicate`, created when the service starts (it must not depend on a player being present).
- New replica kinds: pick a token (put it in the feature's `Constants`), create it on the server, observe it on the client with `OnNew`.
- Do not mutate a table after handing it to `Value`'s `Insert`/`set` expecting clients not to see it: the server sends writes as they happen and sends snapshots as copies.
