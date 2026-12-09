# Playtest checklist

Run this in Studio before a roadmap phase is closed (and after any large content batch). Unit tests (`pnpm check`) do not cover engine behaviour; this list does. Related: `write-tests` skill (section 3 and 4), `scene-analysis` skill, [performance-baseline.md](performance-baseline.md).

Use **Test > Clients and Servers** with 2 clients where a line says "2 clients". Read the server **and** client Output at the end of every section (`get_console_output` through the Studio MCP). Any red line or new warning is a failed item.

## 0. Before you start

- [ ] `pnpm check` passes on the commit being tested.
- [ ] Output is clear (no errors from a previous run).
- [ ] Note the commit hash in the results table at the bottom.

## 1. Full FFA match with NPCs

- [ ] Boot: no errors; services start (Data, Round, NPC, Combat, UI).
- [ ] Intermission countdown runs; Status shows INTERMISSION with the clock.
- [ ] NPCs spawn in the lobby, walk and are visible on the client.
- [ ] Mode vote then map vote: cards appear, NPC avatars vote, tallies move, the winner is applied. A vote lasts its whole time.
- [ ] The match starts by itself after the votes; the map loads and NPCs fight with nobody near.
- [ ] Play joins the match (button enabled only while Playing and not joined); a joined player spawns on a map spawn with the loadout weapon equipped and first person forced.
- [ ] Shooting: hitmarker, head/body damage, kill feed row, assists, kill sound, killstreak banner at 3/5/7/10.
- [ ] NPCs shoot the player and each other; kills show in the kill feed and on the scoreboard (Tab).
- [ ] Match timer ends the match; Results shows placement, podium, countdown and PLAY AGAIN.
- [ ] After Results the loop returns to Intermission and a second match completes with no errors.

## 2. Death, respawn and lobby return

- [ ] Death screen shows the killer, the progress bar fills, respawn works by key and by the automatic timer.
- [ ] Spectating a killer NPC works (first-person view, switches when it dies).
- [ ] Respawn with a weapon equipped immediately after spawn (no flicker, no stuck viewmodel).
- [ ] Back to Lobby leaves the match, locks the tools (1/2/3 do nothing in the lobby) and Play works again.
- [ ] Picking a weapon in the Loadout window updates its slot card at once and the new tool reaches the Backpack; 1/2/3/Q switch weapons in a match; after a death the same weapons come back and the first one is held.
- [ ] Void and Reset deaths show the right kill feed row.
- [ ] 2 clients: a player who joins mid-match sees the lobby UI until Play, then enters correctly.
- [ ] 2 clients: a player leaving mid-match leaves no errors and the scoreboard updates.

## 3. Settings and input

- [ ] Settings opens with P, pages cycle with Q/E, fades in and out, sliders change sensitivity/FOV/volume live.
- [ ] A keybind can be rebound (primary and secondary) and the action works with the new key.
- [ ] Crosshair editor preview matches the HUD reticle.
- [ ] Abilities: Jump, Slide, LongJump, Run in Trigger and Hold modes.

## 4. Mobile (Studio Device Simulator)

Test at least a small phone (portrait is not supported, use landscape) and a tablet.

- [ ] Touch HUD appears, default jump button hidden, auto-run on.
- [ ] Fire/aim/reload/switch/melee buttons are reachable by thumbs and not overlapping.
- [ ] Aim assist pulls the camera and auto-fires under the crosshair on touch.
- [ ] Home, Vote, Settings, Results and Death are readable and tappable (min 44 px targets).
- [ ] No text is cut off; panels fit the screen.

## 5. Console and leaks

- [ ] No errors or warnings in client and server Output for the whole run.
- [ ] Scene Analysis on **Client and Server** after one match and after a second match (see `scene-analysis` skill). Unparented Instances and Animation Memory are flat between matches; compare with the baseline and add a row to [performance-baseline.md](performance-baseline.md).
- [ ] Scene Analysis on **Edit** with Studio stopped, compared with the baseline.

## Results log

Add one row per run. Never delete rows.

| Date | Commit | Phase | Sections passed | Failures / notes |
|---|---|---|---|---|
| 2026-12-04 | the Phase 1 close commit (no animations) | 1 | 1 (boot, votes, Play, a joined player in 3 matches, Results screen with placement / podium / PLAY AGAIN / countdown, next intermission), 2 (death screen and "RESET" kill feed row, respawn with Space, weapon re-equipped, HUD back; 10+ forced deaths), 5 (Scene Analysis Edit, Client and Server; console clean) | Not run: two clients (late joiner, leaving mid-match), Back to Lobby from the death screen, the Device Emulator (mobile section: it cannot be switched on from the Studio MCP), keybind rebinding and the Effects quality slider. Found and fixed: `MovementAudio` kept 3 instances per death. Open: ViewModelRender unbind warning, NPC path warnings |
