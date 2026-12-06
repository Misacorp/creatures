/**
 * What the smiths sent home since the player last looked at the Forge (VW07, option A, client only). The server's settle pass brings the
 * floors home into the bag on its own and tells the client nothing, but every piece it brings home is a bag item made at that moment
 * with the source `craft` and no maker (a Workshop craft names the creature that made it). So the client keeps one number per viewer
 * in this browser: the newest `createdAt` among those pieces it has seen. On opening the Forge, those newer than the number are "home
 * since the last look" and get the crate's reveal; the number moves up at once, so the reveal shows once. It decides nothing in the
 * game and never reaches the server.
 *
 * Limits: it is per browser and per viewer (another device has its own number); where storage is missing or blocked (as can happen
 * inside Discord) nothing is revealed and the Forge opens as before; the very first look only sets the number (a full bag is not
 * "new"); pieces dismantled before the look are not shown; pieces that arrive while the Forge is open count as looked at.
 */
import type { CratePiece } from '../api';
import type { GearItem } from '../gear-types';
import type { CrateOpened } from './crate-view';

/** The part of Web Storage this uses (so tests can pass a fake). */
export interface HomeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The most pieces one reveal shows (three anvils' floors of 5, and a crate pushing one out). */
export const HOME_MAX = 16;

export const homeKey = (viewerId: string): string => `lc.forge-home.v1:${viewerId}`;

/** The browser's storage, or null where it is missing or blocked. */
export function browserHomeStorage(): HomeStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

type Looked = Pick<GearItem, 'source' | 'createdAt' | 'madeBy'>;

/** A piece the Forge's floors brought home (a Workshop craft has a maker). */
const isHome = (i: Looked): boolean => i.source === 'craft' && i.madeBy === null;

/** The newest `createdAt` among the pieces the floors brought home (0 for none). */
export function newestHome(items: readonly Looked[]): number {
  return items.reduce((n, i) => (isHome(i) ? Math.max(n, i.createdAt) : n), 0);
}

/** The pieces newer than the last look, oldest first, at most `HOME_MAX` (the newest ones). */
export function cameHome<T extends Looked>(items: readonly T[], mark: number): T[] {
  return items
    .filter((i) => isHome(i) && i.createdAt > mark)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-HOME_MAX);
}

function readMark(storage: HomeStorage, viewerId: string): number | null {
  try {
    const raw = storage.getItem(homeKey(viewerId));
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'mark' in parsed &&
      typeof parsed.mark === 'number' &&
      Number.isFinite(parsed.mark)
    ) {
      return parsed.mark;
    }
  } catch {
    // Unreadable: treated as a first look.
  }
  return null;
}

function writeMark(storage: HomeStorage, viewerId: string, mark: number): void {
  try {
    storage.setItem(homeKey(viewerId), JSON.stringify({ mark }));
  } catch {
    // A convenience: where storage is full or blocked there is just no reveal next time.
  }
}

/**
 * The player looks at the Forge: the pieces home since the last look (none on a first look, or without storage), and the number
 * moved up to what the bag holds now. Used both when the Forge opens (take the result) and as the bag changes while it is open (drop
 * it: what arrives in front of the player is looked at).
 */
export function lookAtForge<T extends Looked>(
  items: readonly T[],
  storage: HomeStorage | null,
  viewerId: string,
): T[] {
  if (storage === null) return [];
  const mark = readMark(storage, viewerId);
  const home = mark === null ? [] : cameHome(items, mark);
  const next = Math.max(mark ?? 0, newestHome(items));
  if (next !== mark) writeMark(storage, viewerId, next);
  return home;
}

/**
 * Pieces the player has just seen in the sealed crate's reveal are seen: the number moves up to the newest of them (when a mark exists;
 * the first look sets it from the whole bag), so opening the crate never comes back as "the smiths sent pieces home".
 */
export function seenInCrate(
  pieces: readonly { item: Pick<GearItem, 'createdAt'> }[],
  storage: HomeStorage | null,
  viewerId: string,
): void {
  if (storage === null) return;
  const mark = readMark(storage, viewerId);
  if (mark === null) return;
  const newest = pieces.reduce((n, p) => Math.max(n, p.item.createdAt), 0);
  if (newest > mark) writeMark(storage, viewerId, newest);
}

/** The pieces as the crate's reveal takes them: a worn one carries the creature that wears it; the smith is not known here. */
export function homeAnswer(items: readonly GearItem[]): CrateOpened {
  const pieces: CratePiece[] = items.map((item) => ({
    item,
    wornBy: item.equippedOn,
    madeBy: null,
  }));
  return { pieces, sealed: 0, bagFull: false };
}
