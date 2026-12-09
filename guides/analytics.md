# Analytics

Funnel and economy analytics, events only (no UI). Everything goes through `AnalyticsServiceServer` (`src/features/analytics/`, server only): it is the single owner of `AnalyticsService` calls, but it is only an API: **each service logs its own analytics** by calling it (`self.AnalyticsService = Nodework.Services("AnalyticsServiceServer")` in `onStart`), and it listens to nothing. The client cannot fire events, and every call is behind a `pcall` so analytics never breaks gameplay. Studio logs are not real data: check the Creator Hub dashboards after a live test.

## Events that exist

| Event | Kind | When | Fields |
|---|---|---|---|
| `Joined` | onboarding funnel step 1 | player joins | none |
| `FirstMatch` | onboarding funnel step 2 | `RoundServiceServer._enterMatch`: the player enters a match by pressing Play | none |
| `FirstKill` | onboarding funnel step 3 | `CombatServiceServer._logKill`: a player's first kill of the session (of a player or an NPC); NPC attackers and suicides do not count | none |
| `SessionEnd` | custom event | player leaves | value = seconds in the experience, `CustomField01` = furthest funnel step name (`None` if nothing was logged) |
| Economy event (`LogEconomyEvent`) | economy | every change of a currency logged with `logCurrency`: today the coins a player takes (`PickupServiceServer`, one event per source per collection step) | flow `Source`/`Sink`, currency `Cash`, amount, **true balance after**, `transactionType` from the source (`Constants.TRANSACTION_TYPES`), `itemSku` = the source (`Kill`, `Pickup`, `Purchase`, `Task`, `Reward`) or the item bought, `CustomField01` = mode when inside a match |
| `MatchCashEarned` | custom event | a player's match ends for them (match over, back to the lobby, or they leave) | value = cash earned in that match, `CustomField01` = mode |
| `MatchCashBySource` | custom event | same moment, one per source with earnings | value = cash from that source, `CustomField01` = mode, `CustomField02` = source |
| `MatchCashSpent` | custom event | same moment, only if something was spent | value = cash spent, `CustomField01` = mode |

Currency sources: `Kill` (coins dropped by the player's kills), `Pickup` (any other coins on the floor), `Purchase` (sink, shop), `Task`, `Reward`. Match totals are bookkept by the pure tested `CurrencyRules` ledger: `RoundServiceServer` calls `startMatchLedger` when a player enters a match and `flushMatchLedger` when it ends for them (the analytics service also flushes on leave).

Dashboards: Creator Hub > Analytics > Funnels (onboarding) and Custom events. "First" means first *in the session*: nothing is stored in player data, which matches how the onboarding funnel is measured.

Funnel rules (`FunnelRules`, pure and unit tested in `tests/analytics`): a step is logged at most once per session and only after the previous step, so nobody appears to skip ahead.

## How to add an event

1. **A step of the funnel**: append its name to `Constants.ONBOARDING_STEPS` (order = step number), then call `AnalyticsServiceServer:logFunnelStep(player, "StepName")` from the server code that knows it happened (or hook it in `AnalyticsServiceServer.onStart` next to the existing ones).
2. **A numeric custom event**: add its name to `Constants` (`EVENT_*`) and call `AnalyticsServiceServer:logCustomEvent(player, name, value, field?, field2?)`. Use low-cardinality fields only (mode, weapon or source name), never free text or user ids.
3. **A change of currency** (a shop purchase, a task reward, a daily reward): after changing the balance, call `AnalyticsServiceServer:logCurrency(player, "Source" | "Sink", amount, endingBalance, source, sku?)` from the service that changed it, with a source from `Constants.SOURCES` (add one there first, with its transaction type). It also feeds the match ledger. Never change `cash` without logging it.
4. **Progression, recurring funnels**: add a small wrapper method on the analytics service (the `roblox-analytics-liveops` skill has the `LogProgressionCompleteEvent` / `LogFunnelStepEvent` patterns) so every event name lives in one file.
5. Fire from the **server, on a server-confirmed fact** (a kill, a phase change). Never log because a client request said so.
6. The service that owns the fact makes the call (combat logs kills, round logs matches, pickups log their coins); do not add listeners to `AnalyticsServiceServer`.
7. Add the event to the table above and run `pnpm run docs`.

Ideas not wired yet: match length and result per mode, weapon popularity (custom field = weapon name), vote choices (`RoundVoting` hooks), shop and task sinks / sources once those features exist.
