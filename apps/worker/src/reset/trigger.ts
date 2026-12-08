/**
 * The reset's trigger (`docs/design/reset.md` section 4, `docs/design/reset-build.md`): the one place that archives a guild's settlers,
 * sends their goodbye DMs and wipes the guild. It runs only when the Worker var `SETTLERS_RESET` is "on" (`GuildWorld` makes no trigger
 * otherwise), and only from the object's alarm, never inside a player's request.
 *
 * The state is one row of `reset_state` (a table the wipe keeps), loaded once at object start:
 * - no row: the object looks at its players once. No real player (none, or only `dev-guest-*`): the row is written as `done` at once,
 *   nothing is archived, sent or wiped (the simulated players exist only where the dev tools are on). Otherwise the row is `closed`.
 * - `closed` / `archived`: the guild is CLOSED. `GuildWorld` answers every request with the "closed for the reset" response and runs
 *   nothing of the game; each alarm calls `step()`.
 * - `done`: the object does nothing more, for ever, and the check costs one row read at object start.
 *
 * The steps, in order, each safe to repeat after a crash:
 * 1. Build the record (`buildSettlersRecord`) once and store its JSON, with the archive key in it, in `reset_state` BEFORE the first `put`,
 *    so every retry puts the very same record (the archive refuses a different record under a stored key).
 * 2. `put` it into the archive and keep the receipt (`phase = archived`). A failure, a missing or short `SETTLER_HMAC_KEY`, a bad
 *    receipt: the guild stays closed, retries with backoff, logs the kind once, and never wipes.
 * 3. One goodbye DM per settler (`goodbyeMessage`), also to players with reminder DMs off, paced for Discord's limits. The Discord id of a
 *    settler is found again by the keyed hash of each player's id (the record has no ids), so nothing but the record is stored. A closed
 *    DM is skipped. Each handled settler leaves a `reset_dm` mark, so a restart never sends to the same settler twice (the only window is
 *    a crash between Discord's answer and the mark).
 * 4. When every settler is sent or skipped, or 24 hours have passed since the archive stored the record, `wipeGuild` with the receipt. The "done"
 *    marker is written in the wipe's own transaction (`finish`), so "wiped but not marked" and "marked but not wiped" cannot happen.
 *    Then `afterWipe` (the object builds a fresh `GuildCore` and runs `migrate()`).
 */
import * as v from 'valibot';
import type { DmSender } from '../dm-send';
import { MAX_POST_ATTEMPTS, POST_BACKOFF_MS } from '../discord-posts';
import { goodbyeMessage } from './goodbye-dm';
import { ArchiveReceiptSchema, SettlersRecordSchema, type SettlersRecord } from './record-schema';
import { MIN_HMAC_KEY_CHARS, buildSettlersRecord, hmacHex } from './settlers-record';
import { wipeGuild, WipeRefused } from './wipe';

/** The wipe goes ahead after this long even if some DMs never went out (a stuck DM never blocks the reset). */
export const RESET_CAP_MS = 24 * 60 * 60 * 1000;
/** Settlers handled per alarm, and the pause between two DMs (Discord's DM channel opening is rate limited). */
export const DM_BATCH = 5;
export const DM_PACE_MS = 1000;
/** Wait after the 1st, 2nd, ... failed archive or wipe attempt; the last value repeats. */
export const BLOCKED_BACKOFF_MS: readonly number[] = [
  30_000, 120_000, 600_000, 1_800_000, 7_200_000,
];

/** What the response of a closed guild says: the client shows the "back soon" card for this code. */
export const CLOSED_ERROR = 'closed_for_reset';

/** Why the guild stays closed without wiping (a log kind: never an id, a key or a text). */
export type BlockedKind = 'config' | 'archive' | 'receipt' | 'wipe' | 'internal';

class Blocked extends Error {
  constructor(readonly kind: BlockedKind) {
    super(`reset blocked: ${kind}`);
    this.name = 'Blocked';
  }
}

/** The archive as the trigger sees it (the `SettlerArchive` stub fits). */
export interface ArchiveClient {
  put(archiveKey: string, record: unknown): Promise<unknown>;
}

export interface ResetDeps {
  storage: { sql: SqlStorage; transactionSync<T>(closure: () => T): T };
  archive: ArchiveClient;
  dmSender: DmSender;
  /** The Worker secret `SETTLER_HMAC_KEY` (undefined when not set). */
  hmacKey: string | undefined;
  /** The leet source kind the guild object configures (what the wipe writes into `leet_sync`). */
  leetSource: 'http' | 'mock';
  timezone(): string;
  /** Real time (the dev clock never applies to the reset). */
  now(): number;
  sleep(ms: number): Promise<void>;
  setAlarm(at: number): Promise<void>;
  /** Called synchronously right after the wipe committed: the object drops its in-memory state and starts again. */
  afterWipe(): void;
  /** Logs a kind, once per reset. */
  logBlocked(kind: BlockedKind): void;
}

type StateRow = {
  phase: 'closed' | 'archived' | 'done';
  started_at: number;
  archive_key: string | null;
  record_json: string | null;
  receipt_json: string | null;
  attempts: number;
  next_at: number;
  error_logged: number;
  wiped: number;
  done_at: number | null;
};

type DmMark = {
  settler_id: string;
  status: 'sent' | 'skipped' | 'retry';
  attempts: number;
  next_at: number;
};

export class ResetTrigger {
  private working = false;
  private wipeAt: number | null = null;

  constructor(private readonly d: ResetDeps) {}

  /** True while the guild is closed for the reset. */
  get closed(): boolean {
    return this.working;
  }

  /** When this guild's data was archived and wiped (UTC ms), or null: the "A new valley" card is for the guilds that have one. */
  get wipedAt(): number | null {
    return this.wipeAt;
  }

  private get sql(): SqlStorage {
    return this.d.storage.sql;
  }

  private row(): StateRow | null {
    return (
      this.sql
        .exec<StateRow>(
          'SELECT phase, started_at, archive_key, record_json, receipt_json, attempts, next_at, error_logged, wiped, done_at FROM reset_state WHERE id = 1',
        )
        .toArray()[0] ?? null
    );
  }

  /**
   * Loads the state, once, when the object starts (after its migrations). Writes the row the first time a guild is seen. Reads one row
   * (two the first time).
   */
  init(): void {
    const row = this.row();
    if (row !== null) {
      this.working = row.phase !== 'done';
      this.wipeAt = row.wiped === 1 ? row.done_at : null;
      return;
    }
    const now = this.d.now();
    const real =
      this.sql.exec("SELECT 1 FROM players WHERE user_id NOT LIKE 'dev-guest-%' LIMIT 1").toArray()
        .length > 0;
    if (!real) {
      this.sql.exec(
        "INSERT INTO reset_state (id, phase, started_at, wiped, done_at) VALUES (1, 'done', ?, 0, ?)",
        now,
        now,
      );
      this.working = false;
      return;
    }
    this.sql.exec("INSERT INTO reset_state (id, phase, started_at) VALUES (1, 'closed', ?)", now);
    this.working = true;
  }

  /** When the alarm must come next while the guild is closed (the object arms it at start and after each step). */
  async arm(): Promise<void> {
    if (!this.working) return;
    const row = this.row();
    await this.d.setAlarm(Math.max(this.d.now(), row?.next_at ?? 0));
  }

  /**
   * One alarm's work. Never throws: a failure is logged by kind, counted, and the alarm is armed for a later try.
   * Answers `done` once the guild is wiped and marked (the object then starts again).
   */
  async step(): Promise<'working' | 'done'> {
    if (!this.working) return 'done';
    try {
      await this.run();
    } catch (err) {
      await this.retryLater(err instanceof Blocked ? err.kind : 'internal');
    }
    return this.working ? 'working' : 'done';
  }

  private async retryLater(kind: BlockedKind): Promise<void> {
    const row = this.row();
    if (row === null) return;
    const attempts = row.attempts + 1;
    const wait = BLOCKED_BACKOFF_MS[Math.min(attempts, BLOCKED_BACKOFF_MS.length) - 1] ?? 7_200_000;
    const next = this.d.now() + wait;
    this.sql.exec(
      'UPDATE reset_state SET attempts = ?, next_at = ?, error_logged = 1 WHERE id = 1',
      attempts,
      next,
    );
    if (row.error_logged === 0) this.d.logBlocked(kind);
    await this.d.setAlarm(next);
  }

  private async run(): Promise<void> {
    let row = this.row();
    if (row === null) throw new Blocked('internal');
    if (row.next_at > this.d.now()) {
      await this.d.setAlarm(row.next_at);
      return;
    }
    if (row.phase === 'closed') {
      await this.archive(row);
      row = this.row();
      if (row === null) throw new Blocked('internal');
    }
    if (row.phase === 'archived') await this.deliver(row);
  }

  private hmacKey(): string {
    const key = this.d.hmacKey;
    if (key === undefined || key.length < MIN_HMAC_KEY_CHARS) throw new Blocked('config');
    return key;
  }

  /** Steps 1 and 2: the record is stored durably, then put into the archive. */
  private async archive(row: StateRow): Promise<void> {
    const hmacKey = this.hmacKey();
    let json = row.record_json;
    if (json === null) {
      const record = await buildSettlersRecord(this.sql, {
        tz: this.d.timezone(),
        now: this.d.now(),
        hmacKey,
      });
      json = JSON.stringify(record);
      this.sql.exec(
        'UPDATE reset_state SET archive_key = ?, record_json = ? WHERE id = 1',
        record.archiveKey,
        json,
      );
    }
    const record = parseRecord(json);
    let answer: unknown;
    try {
      answer = await this.d.archive.put(record.archiveKey, record);
    } catch {
      throw new Blocked('archive');
    }
    const receipt = v.safeParse(ArchiveReceiptSchema, answer);
    if (!receipt.success || receipt.output.archiveKey !== record.archiveKey) {
      throw new Blocked('receipt');
    }
    this.sql.exec(
      "UPDATE reset_state SET phase = 'archived', receipt_json = ?, attempts = 0, next_at = 0, error_logged = 0 WHERE id = 1",
      JSON.stringify(receipt.output),
    );
  }

  private marks(): Map<string, DmMark> {
    return new Map(
      this.sql
        .exec<DmMark>('SELECT settler_id, status, attempts, next_at FROM reset_dm')
        .toArray()
        .map((m) => [m.settler_id, m]),
    );
  }

  /** Steps 3 and 4. */
  private async deliver(row: StateRow): Promise<void> {
    if (row.record_json === null || row.receipt_json === null) throw new Blocked('internal');
    const record = parseRecord(row.record_json);
    // The 24 hours run from the moment the archive stored the record, not from the start: an outage before it must not cost the goodbyes.
    const stored = v.safeParse(ArchiveReceiptSchema, JSON.parse(row.receipt_json));
    if (!stored.success) throw new Blocked('internal');
    const capAt = stored.output.storedAt + RESET_CAP_MS;
    const capped = this.d.now() >= capAt;
    if (!capped) {
      const users = await this.userByHash();
      let marks = this.marks();
      let sent = 0;
      for (const settler of record.settlers) {
        const mark = marks.get(settler.id);
        if (mark !== undefined && mark.status !== 'retry') continue;
        if (mark !== undefined && mark.next_at > this.d.now()) continue;
        if (sent >= DM_BATCH) break;
        if (sent > 0) await this.d.sleep(DM_PACE_MS);
        sent += 1;
        await this.sendOne(settler, users.get(settler.idHash), mark?.attempts ?? 0);
      }
      marks = this.marks();
      const open = record.settlers.filter((s) => {
        const m = marks.get(s.id);
        return m === undefined || m.status === 'retry';
      });
      if (open.length > 0) {
        // Back soon for the next batch or the earliest retry, and never later than the cap.
        const waiting = open.map((s) => marks.get(s.id)?.next_at ?? 0);
        const at = Math.min(Math.min(...waiting), capAt);
        await this.d.setAlarm(Math.max(at, this.d.now() + DM_PACE_MS));
        return;
      }
    }
    this.wipe(row, record);
  }

  /** Discord id of every real player by the keyed hash of the id: the record has none, so the hash finds the player again. */
  private async userByHash(): Promise<Map<string, string>> {
    const key = this.hmacKey();
    const ids = this.sql
      .exec<{ user_id: string }>("SELECT user_id FROM players WHERE user_id NOT LIKE 'dev-guest-%'")
      .toArray();
    const map = new Map<string, string>();
    for (const { user_id } of ids) map.set(await hmacHex(key, user_id), user_id);
    return map;
  }

  private async sendOne(
    settler: SettlersRecord['settlers'][number],
    userId: string | undefined,
    attempts: number,
  ): Promise<void> {
    const mark = (status: DmMark['status'], tries: number, next: number): void => {
      this.sql.exec(
        `INSERT INTO reset_dm (settler_id, status, attempts, next_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(settler_id) DO UPDATE SET status = excluded.status, attempts = excluded.attempts, next_at = excluded.next_at`,
        settler.id,
        status,
        tries,
        next,
      );
    };
    // The player is gone (or never matched): nobody to send to.
    if (userId === undefined) {
      mark('skipped', attempts, 0);
      return;
    }
    const opened = await this.d.dmSender.openChannel(userId);
    let outcome: { kind: 'sent' } | { kind: 'retry'; afterMs: number | null } | { kind: 'skip' };
    if (opened.kind === 'ok') {
      const result = await this.d.dmSender.send(
        opened.channelId,
        JSON.stringify(goodbyeMessage(settler)),
      );
      outcome =
        result.kind === 'sent'
          ? { kind: 'sent' }
          : result.kind === 'retry'
            ? { kind: 'retry', afterMs: result.afterMs }
            : { kind: 'skip' };
    } else {
      outcome =
        opened.kind === 'retry' ? { kind: 'retry', afterMs: opened.afterMs } : { kind: 'skip' };
    }
    const tries = attempts + 1;
    if (outcome.kind === 'sent') mark('sent', tries, 0);
    else if (outcome.kind === 'skip' || tries >= MAX_POST_ATTEMPTS) mark('skipped', tries, 0);
    else {
      const wait =
        outcome.afterMs ?? POST_BACKOFF_MS[Math.min(tries, POST_BACKOFF_MS.length) - 1] ?? 60_000;
      mark('retry', tries, this.d.now() + wait);
    }
  }

  /** Step 4. Only here, and only with the receipt this guild's archive answered. */
  private wipe(row: StateRow, record: SettlersRecord): void {
    const receipt: unknown = row.receipt_json === null ? null : JSON.parse(row.receipt_json);
    const doneAt = this.d.now();
    try {
      wipeGuild(this.d.storage, {
        archiveKey: record.archiveKey,
        receipt,
        switchDay: record.switchDay,
        leetSource: this.d.leetSource,
        finish: (sql) => {
          sql.exec(
            "UPDATE reset_state SET phase = 'done', wiped = 1, done_at = ?, record_json = NULL, receipt_json = NULL, attempts = 0, next_at = 0 WHERE id = 1",
            doneAt,
          );
        },
      });
    } catch (err) {
      if (err instanceof WipeRefused) throw new Blocked('wipe');
      throw err;
    }
    this.working = false;
    this.wipeAt = doneAt;
    this.d.afterWipe();
  }
}

function parseRecord(json: string): SettlersRecord {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Blocked('internal');
  }
  const parsed = v.safeParse(SettlersRecordSchema, raw);
  if (!parsed.success) throw new Blocked('internal');
  return parsed.output;
}
