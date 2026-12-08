/**
 * Migration 71: the reset's own state (`docs/design/reset-build.md`).
 *
 * - `reset_state`: one row per guild, once the reset has looked at it. `phase` is `closed` (working: nothing archived yet), `archived`
 *   (the record is stored, the DMs go out) or `done`. It is a KEPT table (`wipe-tables.ts`): the wipe rebuilds every other table, and
 *   the "done" marker is written in the same transaction as the wipe, so a crash can never leave "wiped but not marked" or "marked but
 *   not wiped". `record_json` holds the record (no Discord ids; the archive key inside it is stored before the first `put`, so a
 *   retry puts the very same record) and is cleared by the same transaction.
 * - `reset_dm`: one row per settler whose goodbye DM was handled (`sent`, `skipped`) or is waiting for a retry (`retry`). A restart
 *   skips the marked ones, so nobody gets two goodbyes. Wiped with everything else.
 * - `new_valley_seen`: the players who dismissed the one-time "A new valley" card. Written only after the reset.
 */
export function resetMigration(sql: SqlStorage): void {
  sql.exec(`CREATE TABLE IF NOT EXISTS reset_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    phase TEXT NOT NULL CHECK (phase IN ('closed', 'archived', 'done')),
    started_at INTEGER NOT NULL,
    archive_key TEXT,
    record_json TEXT,
    receipt_json TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_at INTEGER NOT NULL DEFAULT 0,
    error_logged INTEGER NOT NULL DEFAULT 0,
    wiped INTEGER NOT NULL DEFAULT 0,
    done_at INTEGER
  )`);
  sql.exec(`CREATE TABLE IF NOT EXISTS reset_dm (
    settler_id TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('sent', 'skipped', 'retry')),
    attempts INTEGER NOT NULL DEFAULT 0,
    next_at INTEGER NOT NULL DEFAULT 0
  )`);
  sql.exec(`CREATE TABLE IF NOT EXISTS new_valley_seen (
    user_id TEXT PRIMARY KEY,
    seen_at INTEGER NOT NULL
  )`);
}
