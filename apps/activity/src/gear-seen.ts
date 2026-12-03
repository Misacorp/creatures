import { useRef, useState } from 'preact/hooks';
import type { GearItem } from './gear-types';

/**
 * Which pieces of the bag the player has opened (taste CG08 B: a found piece wears a "New" mark until it is opened once). Kept in this
 * browser only: it never reaches the server and decides nothing in the game (where storage is missing or blocked, as can happen inside
 * Discord, nothing is marked). A piece counts as new when it was made after the player first looked (`since`, set the first time this runs,
 * so a bag that was already full does not light up) and its id is not in `opened`.
 */

/** Where it is kept. */
export const GEAR_SEEN_KEY = 'lc.gear-seen.v1';
/** The most opened ids kept; the oldest go first. */
export const SEEN_MAX = 300;

export interface GearSeen {
  /** UTC epoch ms of the first look; pieces made before it are never new. */
  since: number;
  /** The ids opened, oldest first. */
  opened: readonly string[];
}

const isSeen = (value: unknown): value is GearSeen =>
  typeof value === 'object' &&
  value !== null &&
  'since' in value &&
  typeof value.since === 'number' &&
  'opened' in value &&
  Array.isArray(value.opened) &&
  value.opened.every((id: unknown) => typeof id === 'string');

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function save(seen: GearSeen): void {
  try {
    store()?.setItem(GEAR_SEEN_KEY, JSON.stringify(seen));
  } catch {
    // A convenience: where storage is full or blocked the mark just lasts this session.
  }
}

/** The stored state; the first time (or after bad data) it starts now, with nothing new. */
export function loadSeen(now: number): GearSeen {
  try {
    const raw = store()?.getItem(GEAR_SEEN_KEY) ?? null;
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (isSeen(parsed)) return parsed;
    }
  } catch {
    // Fall through to a fresh start.
  }
  const fresh: GearSeen = { since: now, opened: [] };
  save(fresh);
  return fresh;
}

/** Whether a piece is new: made after the first look, not opened yet and not worn (a worn piece has been looked at). */
export function isFresh(
  item: Pick<GearItem, 'id' | 'createdAt' | 'equippedOn'>,
  seen: GearSeen,
): boolean {
  return item.equippedOn === null && item.createdAt > seen.since && !seen.opened.includes(item.id);
}

/** The state with this id opened (the same state when it already was). */
export function withOpened(seen: GearSeen, id: string): GearSeen {
  if (seen.opened.includes(id)) return seen;
  return { since: seen.since, opened: [...seen.opened, id].slice(-SEEN_MAX) };
}

/**
 * The bag's marks. `enabled` off (the default look): nothing is read or written and nothing is new. On: `isNew` says whether a piece
 * wears the mark and `open` records that it was opened.
 */
export function useGearSeen(enabled: boolean): {
  isNew: (item: Pick<GearItem, 'id' | 'createdAt' | 'equippedOn'>) => boolean;
  open: (id: string) => void;
} {
  const [seen, setSeen] = useState<GearSeen | null>(() => (enabled ? loadSeen(Date.now()) : null));
  // The latest state, so two opens in one render both count.
  const latest = useRef(seen);
  latest.current = seen;
  return {
    isNew: (item) => seen !== null && isFresh(item, seen),
    open: (id) => {
      const current = latest.current;
      if (current === null) return;
      const next = withOpened(current, id);
      if (next === current) return;
      latest.current = next;
      save(next);
      setSeen(next);
    },
  };
}
