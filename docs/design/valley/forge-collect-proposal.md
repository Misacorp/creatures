# Proposal: a collect moment for the Forge floor (VW07)

Status: chosen: A, built 2026-12-06 (client only). Written 2026-12-02 as a proposal; the build needed no worker change (see the decision "The Forge's collect moment: pieces home since the last look").

## The problem

The UX audit (VW07) found the Forge's Floor drawer flat: two progress bars and "4 pieces wait", and a full floor is a table of numbers. Nothing marks the moment the smiths' work comes home. Today the floor comes home on its own inside the settle pass (`valley-settle.ts`, `forge.collect`), at an arrival or when an anvil's floor is full (`floorPiecesPerAnvil`, 5). The pass counts what came home (`piecesHome`) and then drops it, so the client never learns what arrived and has nothing to reveal.

## Two ways to give it a moment

**A. Show what already came home (recommended).** Keep the automatic pass as it is. The pass already knows which pieces came home; return them (ids, rarity, slot) in the arrival's answer, and the client plays the crate reveal's structure over them the next time the player looks at the Forge. No new endpoint, no new spend, nothing the player must remember to do.

- Database reads: none new. The pieces are already in memory when the pass rolls them. Storing "seen up to" so the reveal shows once is one column on the player's row (`valley_players`), read with the row the pass already reads. Cost: 0 extra rows read per request, 1 row write per reveal.
- Risk: the reveal is after the fact (the pieces are already in the bag). That matches how the crate works today.

**B. The player collects by tapping the floor.** The pass stops bringing the floor home; a new `POST /api/valley/forge/collect` (idempotency key, schema, rate limit) does it on a tap and returns the pieces for the reveal.

- Database reads per tap: the floor rows by the `forge_floor_user` index (at most 5 per anvil, so at most about 15), the sealed crate (at most `crateCap`, 30, only when a rare or epic piece is on the floor), and the bag count (1). About 47 rows at worst; about 1,500 rows a day for a 10-player server tapping three times a day, against a free allowance of 5,000,000. The automatic pass reads the same rows today, so the total barely moves.
- Cost: a new endpoint, a migration-free rule change (the floor stays until tapped, and a full floor already pauses its anvil), tests at the worker layer, and one more thing a player must do. A player who never taps would see the anvils pause.

## Pick

A: the moment, without a chore or a new endpoint. B only if Misa wants collecting to be an action of its own.
