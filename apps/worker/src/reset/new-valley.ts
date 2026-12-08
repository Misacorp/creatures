/**
 * The one-time "A new valley" card (`docs/design/reset.md`, section 5): shown to each player of a guild that was reset, on their first
 * open after it, until they dismiss it. Modelled on the level reset's card (`level-reset.ts`): the server remembers the dismissal.
 *
 * It is for the people who knew the old valley, so it ends 14 days after the wipe; a player who joins a reset guild later is not
 * told about a valley they never saw. A guild that was never reset (or `SETTLERS_RESET` off) has no `doneAt`: no card and no read.
 * Players who have dismissed it are remembered in memory too, so the card costs one row read per undismissed player and call, then none.
 */
export const NEW_VALLEY_DAYS = 14;

export class NewValleyNotice {
  private readonly seen = new Set<string>();

  constructor(
    private readonly sql: SqlStorage,
    /** When this guild was wiped (UTC ms), or null if it never was. */
    private readonly wipedAt: () => number | null,
    private readonly now: () => number,
  ) {}

  pending(userId: string): boolean {
    const at = this.wipedAt();
    if (at === null || this.now() - at > NEW_VALLEY_DAYS * 86_400_000) return false;
    if (this.seen.has(userId)) return false;
    const row = this.sql
      .exec('SELECT 1 FROM new_valley_seen WHERE user_id = ?', userId)
      .toArray()[0];
    if (row !== undefined) {
      this.seen.add(userId);
      return false;
    }
    return true;
  }

  dismiss(userId: string): void {
    if (this.wipedAt() === null) return;
    this.sql.exec(
      'INSERT OR IGNORE INTO new_valley_seen (user_id, seen_at) VALUES (?, ?)',
      userId,
      this.now(),
    );
    this.seen.add(userId);
  }
}
