import {
  isCancelledTrip,
  isExplorerView,
  isSlots,
  isSupplyStock,
  isTrip,
} from './expedition-parse';
import type {
  CancelledTrip,
  ExplorerView,
  Slots,
  Trip,
  TripCatch,
  TripResult,
} from './expedition-types';
import {
  parseBlueprintAnswer,
  parseRerollAnswer,
  parseSchoolSeatAnswer,
  parseSchoolView,
  type SchoolSeatAnswerView,
  type SchoolViewState,
  parseValleyView,
  parseVisitorView,
  type BlueprintAnswerView,
  type RerollAnswerView,
  type VisitorViewState,
  type ReachId,
  type KitName,
  type ValleyView as ValleyVisit,
} from '@creatures/game';
import { isExperienceView, isRibbonView, type ExperienceView, type RibbonView } from './experience';
import { isGearItem, isWornGear } from './gear-parse';
import {
  isCreatureV2Part,
  type CreatureTalentsV2,
  type KnackView,
  type StatsV2,
} from './combat-v2-view';
import { isCreatureTalents, isPendingCatch } from './talent-parse';
import type { CreatureTalents, PendingCatch } from './talent-types';
import type { CreatureGearFields, GearItem, WornGear } from './gear-types';
import {
  isArrayOf,
  isBool,
  isCount,
  isGuardReach,
  isInt,
  isNullableInt,
  isRecord,
  isStr,
} from './parse-core';
import { createReauth, type Reauth } from './reauth';
import { ROOM_SPOTS } from './sprites/room-art';

export interface AppConfig {
  discordClientId: string;
  environment: string;
  version: string;
  /** The deployed branch (shown in the footer, so Misa can see what is on staging); null when unknown. */
  branch: string | null;
  /** "mock" while leet points are simulated; anything else means a real leet source. */
  leetSource: string;
  /** True when the server offers the lounge's live socket (`LOUNGE_LIVE`). */
  loungeLive: boolean;
  /** True when the server offers the finale's live socket (`FINALE_LIVE`; off in production for now). */
  finaleLive: boolean;
  /** True when the server offers the raid board's live socket (`RAID_LIVE`): teammates' placements appear as they are made. */
  raidLive: boolean;
  /** True when the server plays combat v2 (`COMBAT_V2`, staging only for now): the creature page offers Knacks and the v2 talents. */
  combatV2: boolean;
  /** True when the server shows the valley shell (`VALLEY`, staging only until phase 6): a map of places instead of the dock and tabs. */
  valley: boolean;
  /** True when the valley's base systems are on (`VALLEY_SYSTEMS`, needs `VALLEY` and `COMBAT_V2`; staging only until phase 6). Nothing reads it yet. */
  valleySystems: boolean;
  /** True when the server offers the player's house (`HOUSING`; absent from the config when off): the House place is in the navigation. */
  housing: boolean;
}

export interface SessionUser {
  id: string;
  displayName: string;
}

interface SessionResult {
  /** Kept in memory by this module only; callers never need to touch it. */
  accessToken: string;
  user: SessionUser;
  guildId: string;
}

export interface Balances {
  bait: number;
  essence: number;
}

/** How healthy the server's leet sync is. `lastError` is an error kind, never a message. */
export interface LeetSyncStatus {
  source: 'http' | 'mock' | 'disabled';
  lastAttemptAt: number | null;
  lastSyncedAt: number | null;
  lastError: string | null;
  lastDays: number | null;
}

/** The daily Bait allowance the server paid on this request; it tells the player once (see allowance.ts in the worker). */
export interface Allowance {
  /** The game day it is for, as YYYY-MM-DD. */
  day: string;
  /** Whole Bait, more than zero. */
  amount: number;
}

export interface Me {
  user: SessionUser;
  guildId: string;
  balances: Balances;
  /** The allowance this request paid, or null when there is nothing new to tell. */
  allowance: Allowance | null;
  leetSync: LeetSyncStatus;
  /** True only on staging, and only for a player who can manage the server (the debug panel loads). */
  devTools: boolean;
}

export interface LedgerEntry {
  id: number;
  currency: string;
  amount: number;
  source: string;
  createdAt: number;
  meta: Record<string, unknown> | null;
}

/** The code a server answers while it is closed for the reset (503): the client shows the "back soon" card. */
export const CLOSED_FOR_RESET = 'closed_for_reset';

let closedForReset = false;
const closedListeners = new Set<() => void>();

/** True once the server has said it is closed for the reset (until the page is loaded again). */
export function isClosedForReset(): boolean {
  return closedForReset;
}

/** Calls `listener` when the server says it is closed for the reset; answers the way to stop listening. */
export function onClosedForReset(listener: () => void): () => void {
  closedListeners.add(listener);
  return () => {
    closedListeners.delete(listener);
  };
}

/** An API error carrying the server's machine-readable code (for example `guild_required`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    /** Extra detail some errors carry, for example why a nickname was refused. */
    readonly reason: string | null = null,
  ) {
    super(code === null ? `request failed (${String(status)})` : `request failed (${code})`);
    this.name = 'ApiError';
  }
}

// The session token lives only in this module variable: never localStorage, sessionStorage,
// cookies or the URL.
let sessionToken: string | null = null;

function isSessionUser(value: unknown): value is SessionUser {
  return (
    isRecord(value) && typeof value['id'] === 'string' && typeof value['displayName'] === 'string'
  );
}

/**
 * The init of a request that carries a JSON body (a POST unless the route wants another method).
 * Every client request with a body is built here, so the headers and the encoding are the same everywhere.
 */
export function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

// Relative URLs on purpose: inside Discord they go through its proxy to the same origin.
async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  const res = await fetch(path, { ...init, headers });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Non-JSON body: fall through with null.
  }
  if (!res.ok) {
    const code = isRecord(body) && typeof body['error'] === 'string' ? body['error'] : null;
    const reason = isRecord(body) && typeof body['reason'] === 'string' ? body['reason'] : null;
    if (res.status === 503 && code === CLOSED_FOR_RESET) {
      closedForReset = true;
      for (const listener of closedListeners) listener();
    }
    throw new ApiError(res.status, code, reason);
  }
  return body;
}

let reauth: Reauth | null = null;

/** Installs the silent sign-in used when the session expires (for example during a long expedition). */
export function setReauthenticator(reauthenticate: () => Promise<void>): void {
  reauth = createReauth({
    reauthenticate,
    isSessionExpired: (err) =>
      err instanceof ApiError && err.status === 401 && err.code === 'invalid_session',
  });
}

function authedRequest(path: string, init: RequestInit): Promise<unknown> {
  if (sessionToken === null) {
    return Promise.reject(new Error('Not signed in'));
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${sessionToken}`);
  return request(path, { ...init, headers });
}

/**
 * Like `fetch` for the API, but sends the session token as a bearer token. If the session has
 * expired it signs in again silently and retries once with the same request (same body, so the
 * same idempotency key).
 */
export function apiFetch(path: string, init: RequestInit = {}): Promise<unknown> {
  const attempt = () => authedRequest(path, init);
  return reauth === null ? attempt() : reauth.run(attempt);
}

export async function fetchConfig(): Promise<AppConfig> {
  const data = await request('/api/config');
  if (
    !isRecord(data) ||
    typeof data['discordClientId'] !== 'string' ||
    typeof data['environment'] !== 'string' ||
    typeof data['version'] !== 'string' ||
    typeof data['leetSource'] !== 'string'
  ) {
    throw new Error('/api/config returned an unexpected shape');
  }
  return {
    discordClientId: data['discordClientId'],
    environment: data['environment'],
    version: data['version'],
    branch: typeof data['branch'] === 'string' ? data['branch'] : null,
    leetSource: data['leetSource'],
    loungeLive: data['loungeLive'] === true,
    finaleLive: data['finaleLive'] === true,
    raidLive: data['raidLive'] === true,
    combatV2: data['combatV2'] === true,
    valley: data['valley'] === true,
    valleySystems: data['valleySystems'] === true,
    housing: data['housing'] === true,
  };
}

/** Exchanges the Discord OAuth code for a session. Stores the session token in memory. */
export async function createSession(code: string, instanceId: string): Promise<SessionResult> {
  const data = await request('/api/auth/session', jsonRequest('POST', { code, instanceId }));
  if (
    !isRecord(data) ||
    typeof data['sessionToken'] !== 'string' ||
    typeof data['accessToken'] !== 'string' ||
    typeof data['guildId'] !== 'string' ||
    !isSessionUser(data['user'])
  ) {
    throw new Error('/api/auth/session returned an unexpected shape');
  }
  sessionToken = data['sessionToken'];
  return { accessToken: data['accessToken'], user: data['user'], guildId: data['guildId'] };
}

function isBalances(value: unknown): value is Balances {
  return (
    isRecord(value) &&
    typeof value['bait'] === 'number' &&
    Number.isInteger(value['bait']) &&
    typeof value['essence'] === 'number' &&
    Number.isInteger(value['essence'])
  );
}

function isLeetSyncStatus(value: unknown): value is LeetSyncStatus {
  return (
    isRecord(value) &&
    (value['source'] === 'http' || value['source'] === 'mock' || value['source'] === 'disabled') &&
    isNullableInt(value['lastAttemptAt']) &&
    isNullableInt(value['lastSyncedAt']) &&
    (value['lastError'] === null || typeof value['lastError'] === 'string') &&
    isNullableInt(value['lastDays'])
  );
}

/** A well-formed allowance from `/api/me`, or null (absent or malformed: nothing is shown). */
export function parseAllowance(value: unknown): Allowance | null {
  if (!isRecord(value)) return null;
  const { day, amount } = value;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) return null;
  return { day, amount };
}

export async function fetchMe(): Promise<Me> {
  const data = await apiFetch('/api/me');
  if (
    !isRecord(data) ||
    typeof data['guildId'] !== 'string' ||
    !isSessionUser(data['user']) ||
    !isBalances(data['balances']) ||
    !isLeetSyncStatus(data['leetSync'])
  ) {
    throw new Error('/api/me returned an unexpected shape');
  }
  return {
    user: data['user'],
    guildId: data['guildId'],
    balances: data['balances'],
    allowance: parseAllowance(data['allowance']),
    leetSync: data['leetSync'],
    devTools: data['devTools'] === true,
  };
}

function isLedgerEntry(value: unknown): value is LedgerEntry {
  return (
    isRecord(value) &&
    typeof value['id'] === 'number' &&
    typeof value['currency'] === 'string' &&
    typeof value['amount'] === 'number' &&
    typeof value['source'] === 'string' &&
    typeof value['createdAt'] === 'number' &&
    (value['meta'] === null || isRecord(value['meta']))
  );
}

/** The signed-in player's most recent ledger entries, newest first; `baitCredits`: only Bait credits (no spends). */
export async function fetchLedger(limit: number, baitCredits = false): Promise<LedgerEntry[]> {
  const data = await apiFetch(
    `/api/ledger?limit=${String(limit)}${baitCredits ? '&credits=bait' : ''}`,
  );
  if (!isRecord(data) || !Array.isArray(data['entries']) || !data['entries'].every(isLedgerEntry)) {
    throw new Error('/api/ledger returned an unexpected shape');
  }
  return data['entries'];
}

// --- Game state ---

export interface Creature extends CreatureGearFields {
  id: string;
  species: string;
  line: string;
  level: number;
  levelCap: number;
  fusionCount: number;
  /** Fusion points gathered: the level is `fusionCount`, the next one is at `RULES.fusion.thresholds`. */
  fusionPoints: number;
  shiny: boolean;
  nickname: string | null;
  /** The player's private note on it (plain text with line breaks), or null. Only the owner sees it. */
  note: string | null;
  away: boolean;
  /** When it was caught (epoch ms): the older of two equally strong creatures ranks first. */
  caughtAt: number;
  /** Id of the creature's cosmetic personality quirk (text is in the shared lore data); null if unknown. */
  quirk: string | null;
  stats: { hp: number; atk: number; spd: number };
  /**
   * Experience banked towards the next level, and what that level needs (null at the top). Levels come
   * from what the creature does (trips, the dungeon, raids, Workshop jobs), never from Bait.
   */
  exp: number;
  expNeeded: number | null;
  /** It stands at a level it may not leave yet (a ribbon, or its evolution) holding the next level's experience. */
  waiting: boolean;
  /** Ribbons held: 0 none, 1 Bronze, 2 Silver, 3 Gold. */
  ribbons: number;
  /** Its lifetime Valley Games medals, drawn on its card (pins are on its page). */
  medals: CreatureMedals;
  /** What its next level brings ("Scarf" at 7); null at the top. */
  nextUnlock: { level: number; name: string } | null;
  /** The ribbon it waits for at its level, with the price; null when it is not at a gate. */
  ribbon: RibbonView | null;
  /** Bait a treat costs for this creature now (3 + half its level, rounded up). */
  treatCost: number;
  /**
   * The evolution it could reach. `alt` is the second form of a line that grows two ways (the choice is
   * permanent); both cost the same.
   */
  evolution?: {
    toSpecies: string;
    level: number;
    essence: number;
    available: boolean;
    alt?: { toSpecies: string };
  };
  /** The creature's finale ability; null for a species without one. */
  ability: CreatureAbility | null;
  /** What it has earned as an explorer (rank, XP and trips). */
  explorer: ExplorerView;
  /** 1, or 2 for a second creature Kept of a line with two branches. */
  lineSlot: number;
  /** Its talent slots, signature (epic species) and Talent Book. */
  talents: CreatureTalents;
  /**
   * Combat v2 only (the five are sent together, and only while the server's `COMBAT_V2` flag is on): the saved
   * Knack (an id, null for none), the Knacks it knows, its v2 talents and its v2 numbers. `creatureV2()` reads them.
   */
  knack?: string | null;
  knackLocked?: boolean;
  knownKnacks?: KnackView[];
  talentsV2?: CreatureTalentsV2;
  statsV2?: StatsV2;
}

/** A creature's finale ability. `nextId` is the stronger one of its evolved form. */
interface CreatureAbility {
  id: string;
  unlocked: boolean;
  unlockLevel: number;
  nextId?: string;
}

export type CatchResult = TripCatch;

/** What a claimed trip brought home (loot, XP, stars, journal pages, a push-on outcome). */
export type ClaimResult = TripResult;

/** One trip, as GET /api/state lists it (running ones and the recent claimed ones). */
export type Expedition = Trip;

export interface ServerFirst {
  /** `festival` is the first win of a Festival creature (the species is that creature). */
  kind: 'catch' | 'evolve' | 'festival';
  species: string;
  at: number;
  mine: boolean;
  holders: string[];
}

/** The one-time card about the level reset (counts only): levels were halved and the Bait they cost came back. */
export interface LevelResetNotice {
  /** How many creatures had their level halved. */
  creatures: number;
  /** The Bait given back. */
  bait: number;
  /** Worn items that went back to the bag because their creature may no longer wear them. */
  unequipped: number;
  /** Talents that went back to a Talent Book because their slot is not open any more. */
  talentsToBook: number;
}

function isLevelResetNotice(value: unknown): value is LevelResetNotice {
  return (
    isRecord(value) &&
    isInt(value['creatures']) &&
    isInt(value['bait']) &&
    isInt(value['unequipped']) &&
    isInt(value['talentsToBook'])
  );
}

/** The automatic payouts that can be recorded while a player is away (the server's `AWAY_KINDS`). */
export type AwayKind = 'leet' | 'raid' | 'games';

/** What one source paid while the player was away. */
export interface AwaySource {
  kind: AwayKind;
  bait: number;
  essence: number;
  /** Gear pieces and blueprints. */
  items: number;
  creatures: number;
  medals: number;
  xp: number;
}

/**
 * What was paid while the player was away, until they dismiss it (`POST /api/away/dismiss` with `until`), and
 * what waits for them to claim (trips that are home, Workshop jobs that are done).
 */
export interface AwaySummary {
  sources: AwaySource[];
  since: number;
  /** The last payout recorded: what a dismissal names. */
  until: number;
  tripsWaiting: number;
  jobsWaiting: number;
}

const AWAY_KINDS: readonly string[] = ['leet', 'raid', 'games'];

function isAwaySource(value: unknown): value is AwaySource {
  return (
    isRecord(value) &&
    typeof value['kind'] === 'string' &&
    AWAY_KINDS.includes(value['kind']) &&
    ['bait', 'essence', 'items', 'creatures', 'medals', 'xp'].every((k) => isInt(value[k]))
  );
}

/** Checks the while-away summary: absent or null means none; any other shape is refused. */
export function parseAway(value: unknown): AwaySummary | null {
  if (value === undefined || value === null) return null;
  if (
    !isRecord(value) ||
    !Array.isArray(value['sources']) ||
    !value['sources'].every(isAwaySource) ||
    !isInt(value['since']) ||
    !isInt(value['until']) ||
    !isInt(value['tripsWaiting']) ||
    !isInt(value['jobsWaiting'])
  ) {
    throw new Error('the server returned an unexpected while-away summary');
  }
  return {
    sources: value['sources'],
    since: value['since'],
    until: value['until'],
    tripsWaiting: value['tripsWaiting'],
    jobsWaiting: value['jobsWaiting'],
  };
}

export interface GameState {
  serverNow: number;
  balances: Balances;
  starterChosen: boolean;
  starterOptions: string[];
  creatures: Creature[];
  expeditions: Expedition[];
  /** Trips called home when the slots were reset (expeditions v2). */
  cancelled: CancelledTrip[];
  /** The level reset card until the player dismisses it, else null. */
  levelReset: LevelResetNotice | null;
  /** The one-time "A new valley" card, on a server that was reset, until the player dismisses it. */
  newValley: boolean;
  /** What was paid while the player was away until they dismiss it, else null. */
  awayRewards: AwaySummary | null;
  slots: Slots;
  /** Supplies in stock: supply id to amount. */
  supplies: Record<string, number>;
  serverFirsts: ServerFirst[];
  /** Present on GET /api/state only; action responses leave it out. */
  leetSync: LeetSyncStatus | null;
  /** The guild's IANA timezone; present on GET /api/state only (null in action responses). */
  timezone: string | null;
  /** Duplicates waiting for a choice (Teach, Fuse, Release or Keep), oldest first; at most 10. */
  pending: PendingCatch[];
  /** What slotting a talent from a creature's Talent Book costs (Bait). */
  bookSlotBait: number;
  /** The creature that lounges in the living room; null when every creature is busy. */
  loungerId: string | null;
  /** The spot of the living room the player chose for their lounger; null: the room decides. */
  loungeSpot: LoungeSpot | null;
  /**
   * What lounging with company gave each creature this game day (creature id to XP; creatures with none
   * are left out). At `RULES.experience.lounge.dailyCap` the creature is Rested.
   */
  loungeXp: Record<string, number>;
  /** What needs the player (the pips on the tabs); present on GET /api/state only, null otherwise or when unknown. */
  attention: Attention | null;
  /**
   * The valley's resting creatures and allowance (`VALLEY_SYSTEMS` on; GET /api/state only): null with the flag off and in action
   * answers.
   */
  valley: ValleyVisit | null;
}

/**
 * What needs the player, as the server works it out: a dungeon run can start now, raid team
 * creatures are still to be placed this week, and when either could change by itself (server epoch
 * ms; null: no such time).
 */
export interface Attention {
  dungeon: boolean;
  raid: boolean;
  recheckAt: number | null;
}

/** Checks the attention block: absent or null means unknown (null); any other shape is refused. */
export function parseAttention(value: unknown): Attention | null {
  if (value === undefined || value === null) return null;
  if (
    !isRecord(value) ||
    typeof value['dungeon'] !== 'boolean' ||
    typeof value['raid'] !== 'boolean' ||
    !(value['recheckAt'] === undefined || value['recheckAt'] === null || isInt(value['recheckAt']))
  ) {
    throw new Error('the server returned an unexpected attention block');
  }
  return {
    dungeon: value['dungeon'],
    raid: value['raid'],
    recheckAt: value['recheckAt'] ?? null,
  };
}

/** A spot of the living room a player chose (`id` is a `ROOM_SPOTS` id) and the server time it was chosen. */
export interface LoungeSpot {
  id: string;
  at: number;
}

/**
 * Checks a chosen spot: null or `{ id, at }`. A well-formed spot whose id the room art does not have
 * (the spot was removed from the art) counts as no choice, so one stale spot never breaks a response.
 * A missing field (an older answer) also means no choice; any other shape is refused.
 */
export function parseLoungeSpot(value: unknown): LoungeSpot | null {
  if (value === undefined || value === null) return null;
  if (!isRecord(value) || !isStr(value['id']) || !isInt(value['at'])) {
    throw new Error('the server returned an unexpected lounge spot');
  }
  const id = value['id'];
  return ROOM_SPOTS.some((spot) => spot.id === id) ? { id, at: value['at'] } : null;
}

/** The day's lounging XP per creature; absent (an older server) is none. */
export function parseLoungeXp(value: unknown): Record<string, number> {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new Error('the server returned unexpected lounging experience');
  const out: Record<string, number> = {};
  for (const [id, xp] of Object.entries(value)) {
    if (!isInt(xp) || xp < 0) throw new Error('the server returned unexpected lounging experience');
    out[id] = xp;
  }
  return out;
}

function isStats(value: unknown): value is Creature['stats'] {
  return isRecord(value) && isInt(value['hp']) && isInt(value['atk']) && isInt(value['spd']);
}

function isCreatureAbility(value: unknown): value is CreatureAbility {
  return (
    isRecord(value) &&
    isStr(value['id']) &&
    typeof value['unlocked'] === 'boolean' &&
    isInt(value['unlockLevel']) &&
    (value['nextId'] === undefined || isStr(value['nextId']))
  );
}

function isCreatureGear(value: unknown): value is CreatureGearFields['gear'] {
  return isArrayOf(value, isWornGear);
}

function isBusy(value: unknown): value is CreatureGearFields['busy'] {
  return (
    value === null ||
    (isRecord(value) &&
      (value['kind'] === 'expedition' || value['kind'] === 'job') &&
      isStr(value['id']))
  );
}

/** A creature's lifetime Valley Games medals by metal. */
export interface CreatureMedals {
  gold: number;
  silver: number;
  bronze: number;
}

function isCreatureMedals(value: unknown): value is CreatureMedals {
  return (
    isRecord(value) && isInt(value['gold']) && isInt(value['silver']) && isInt(value['bronze'])
  );
}

function isCreature(value: unknown): value is Creature {
  if (!isRecord(value)) return false;
  const evolution = value['evolution'];
  return (
    isStats(value['statsWithGear']) &&
    isInt(value['dodgeBp']) &&
    (value['guardReach'] === undefined || isGuardReach(value['guardReach'])) &&
    isCreatureGear(value['gear']) &&
    isBusy(value['busy']) &&
    isStr(value['id']) &&
    isStr(value['species']) &&
    isStr(value['line']) &&
    isInt(value['level']) &&
    isInt(value['levelCap']) &&
    isInt(value['fusionCount']) &&
    isInt(value['fusionPoints']) &&
    isInt(value['caughtAt']) &&
    typeof value['shiny'] === 'boolean' &&
    (value['nickname'] === null || isStr(value['nickname'])) &&
    (value['note'] === null || isStr(value['note'])) &&
    typeof value['away'] === 'boolean' &&
    (value['quirk'] === null || isStr(value['quirk'])) &&
    isStats(value['stats']) &&
    isInt(value['exp']) &&
    (value['expNeeded'] === null || isInt(value['expNeeded'])) &&
    typeof value['waiting'] === 'boolean' &&
    isInt(value['ribbons']) &&
    isCreatureMedals(value['medals']) &&
    (value['nextUnlock'] === null ||
      (isRecord(value['nextUnlock']) &&
        isInt(value['nextUnlock']['level']) &&
        isStr(value['nextUnlock']['name']))) &&
    (value['ribbon'] === null || isRibbonView(value['ribbon'])) &&
    isInt(value['treatCost']) &&
    (value['ability'] === null || isCreatureAbility(value['ability'])) &&
    isExplorerView(value['explorer']) &&
    isInt(value['lineSlot']) &&
    isCreatureTalents(value['talents']) &&
    isCreatureV2Part(value) &&
    (evolution === undefined ||
      (isRecord(evolution) &&
        isStr(evolution['toSpecies']) &&
        isInt(evolution['level']) &&
        isInt(evolution['essence']) &&
        typeof evolution['available'] === 'boolean' &&
        (evolution['alt'] === undefined ||
          (isRecord(evolution['alt']) && isStr(evolution['alt']['toSpecies'])))))
  );
}

function isServerFirst(value: unknown): value is ServerFirst {
  return (
    isRecord(value) &&
    (value['kind'] === 'catch' || value['kind'] === 'evolve' || value['kind'] === 'festival') &&
    isStr(value['species']) &&
    isInt(value['at']) &&
    typeof value['mine'] === 'boolean' &&
    Array.isArray(value['holders']) &&
    value['holders'].every(isStr)
  );
}

/** Checks the server's state payload and fills in `starterOptions` (absent once a starter is chosen). */
export function parseGameState(data: unknown): GameState {
  if (
    !isRecord(data) ||
    !isInt(data['serverNow']) ||
    !isBalances(data['balances']) ||
    typeof data['starterChosen'] !== 'boolean' ||
    !Array.isArray(data['creatures']) ||
    !data['creatures'].every(isCreature) ||
    !Array.isArray(data['expeditions']) ||
    !data['expeditions'].every(isTrip) ||
    !Array.isArray(data['cancelled']) ||
    !data['cancelled'].every(isCancelledTrip) ||
    !(
      data['levelReset'] === undefined ||
      data['levelReset'] === null ||
      isLevelResetNotice(data['levelReset'])
    ) ||
    !(data['newValley'] === undefined || typeof data['newValley'] === 'boolean') ||
    !isSlots(data['slots']) ||
    !isSupplyStock(data['supplies']) ||
    !Array.isArray(data['serverFirsts']) ||
    !data['serverFirsts'].every(isServerFirst) ||
    !Array.isArray(data['pending']) ||
    !data['pending'].every(isPendingCatch) ||
    !isInt(data['bookSlotBait']) ||
    !(data['leetSync'] === undefined || isLeetSyncStatus(data['leetSync'])) ||
    !(data['timezone'] === undefined || isStr(data['timezone'])) ||
    !(data['loungerId'] === null || isStr(data['loungerId'])) ||
    !(
      data['starterOptions'] === undefined ||
      (Array.isArray(data['starterOptions']) && data['starterOptions'].every(isStr))
    )
  ) {
    throw new Error('the server returned an unexpected game state');
  }
  const valley = parseValleyView(data['valley']);
  if (valley === undefined) throw new Error('the server returned an unexpected valley block');
  return {
    serverNow: data['serverNow'],
    balances: data['balances'],
    starterChosen: data['starterChosen'],
    starterOptions: data['starterOptions'] ?? [],
    creatures: data['creatures'],
    expeditions: data['expeditions'],
    cancelled: data['cancelled'],
    levelReset: data['levelReset'] ?? null,
    newValley: data['newValley'] === true,
    awayRewards: parseAway(data['awayRewards']),
    slots: data['slots'],
    supplies: data['supplies'],
    serverFirsts: data['serverFirsts'],
    pending: data['pending'],
    bookSlotBait: data['bookSlotBait'],
    leetSync: data['leetSync'] ?? null,
    timezone: data['timezone'] ?? null,
    loungerId: data['loungerId'],
    loungeSpot: parseLoungeSpot(data['loungeSpot']),
    loungeXp: parseLoungeXp(data['loungeXp']),
    attention: parseAttention(data['attention']),
    valley,
  };
}

export type { ValleyVisit };

/** What a scout route answers (phase 5 step 2): the player's settled valley, and the game state as usual (its own `valley` is null). */
export interface ValleyAnswer {
  valley: ValleyVisit;
  state: GameState;
}

function valleyAnswer(data: unknown): ValleyAnswer {
  const valley = isRecord(data) ? parseValleyView(data['valley']) : undefined;
  if (valley === undefined || valley === null) {
    throw new Error('the server returned an unexpected valley answer');
  }
  return { valley, state: stateFrom(data) };
}

/**
 * Posts a creature to a scout seat, empties it (`creatureId: null`) or points it at another destination (V-POST-1, V-SCOUT-1).
 * A creature that stands at another seat swaps places with the one here; moving is free, so there is no key.
 */
export async function postScout(body: {
  seatId: string;
  creatureId?: string | null;
  destination?: string;
}): Promise<ValleyAnswer> {
  return valleyAnswer(await apiFetch('/api/valley/seat', jsonRequest('POST', body)));
}

/** Closes the welcome-back Gazette's paper (marks it read; `paperId` is the `id` the state's paper carried). Free and repeatable, no key. */
export async function closeGazette(paperId: string): Promise<boolean> {
  const data = await apiFetch('/api/valley/gazette/close', jsonRequest('POST', { paperId }));
  return isRecord(data) && data['closed'] === true;
}

/**
 * Takes a scout into its destination's deeper area (V-SCOUT-6; only while the unread paper offers it) or back up (free, any time).
 * Free, so no key; asking for the state a seat is already in changes nothing.
 */
export async function setScoutDeep(seatId: string, deep: boolean): Promise<ValleyAnswer> {
  return valleyAnswer(await apiFetch('/api/valley/deep', jsonRequest('POST', { seatId, deep })));
}

/** Buys the player's next scout seat (V-POST-2): a keyed spend of Acorns. */
export async function buyScoutSeat(idempotencyKey: string): Promise<ValleyAnswer> {
  return valleyAnswer(
    await apiFetch('/api/valley/seat/buy', jsonRequest('POST', { idempotencyKey })),
  );
}

/** Buys a kit (a keyed spend of Acorns, once each), or sets an owned kit on a seat for free (`null` takes it off). */
export async function scoutKit(
  request:
    | { action: 'buy'; kit: KitName; idempotencyKey: string }
    | { action: 'set'; seatId: string; kit: KitName | null },
): Promise<ValleyAnswer> {
  return valleyAnswer(await apiFetch('/api/valley/kit', jsonRequest('POST', request)));
}

/** One order of an anvil's queue (V-FORGE-1): what to add, change or take off. Free and repeatable, so no key. */
export type OrderRequest =
  | {
      action: 'add';
      seatId: string;
      blueprintId: string;
      count: number;
      reach?: ReachId;
      /** A patchwork blueprint's shard element (omitted: the pile held most when a piece starts). */
      element?: string;
    }
  | { action: 'add'; seatId: string; forTeam: true; reach?: ReachId }
  | { action: 'edit'; orderId: string; count?: number; reach?: ReachId }
  | { action: 'remove'; orderId: string };

/** Buys the player's next anvil (V-POST-2, V-FORGE-6): a keyed spend of Acorns and scrap. */
export async function buyAnvil(idempotencyKey: string): Promise<ValleyAnswer> {
  return valleyAnswer(
    await apiFetch('/api/valley/anvil/buy', jsonRequest('POST', { idempotencyKey })),
  );
}

/** One piece of an opened crate: the item, who wears it now (a creature's id; null: it is in the bag) and who made it (null: that anvil is gone). */
export interface CratePiece {
  item: GearItem;
  wornBy: string | null;
  madeBy: string | null;
}

/** What opening the Forge's sealed crate answers (V-FORGE-5): the pieces worst first and best last, and what stays sealed. */
export interface CrateAnswer extends ValleyAnswer {
  pieces: CratePiece[];
  /** Pieces still sealed (the bag was full), and whether the bag is why. */
  sealed: number;
  bagFull: boolean;
}

function isCratePiece(value: unknown): value is CratePiece {
  return (
    isRecord(value) &&
    isGearItem(value['item']) &&
    (value['wornBy'] === null || typeof value['wornBy'] === 'string') &&
    (value['madeBy'] === null || typeof value['madeBy'] === 'string')
  );
}

/** Opens the Forge's sealed crate: a keyed call (the pieces are rolled by the server; a retry returns the same answer). */
export async function openForgeCrate(idempotencyKey: string): Promise<CrateAnswer> {
  const data = await apiFetch(
    '/api/valley/forge/crate/open',
    jsonRequest('POST', { idempotencyKey }),
  );
  const pieces = isRecord(data) ? data['pieces'] : undefined;
  if (
    !isRecord(data) ||
    !Array.isArray(pieces) ||
    !pieces.every(isCratePiece) ||
    typeof data['sealed'] !== 'number' ||
    typeof data['bagFull'] !== 'boolean'
  ) {
    throw new Error('the server returned an unexpected crate answer');
  }
  return { ...valleyAnswer(data), pieces, sealed: data['sealed'], bagFull: data['bagFull'] };
}

/** Adds, changes or removes an order of an anvil's queue; the answer carries the settled valley (the order takes effect at once). */
export async function postOrder(request: OrderRequest): Promise<ValleyAnswer> {
  return valleyAnswer(await apiFetch('/api/valley/order', jsonRequest('POST', request)));
}

/** What the exchange answers besides the valley: the shards it gave in all (a crit gives more than one). */
export interface ExchangeAnswer extends ValleyAnswer {
  trades: number;
  gained: number;
}

/** Trades shards for the element `to` (V-FORGE-10), paid from `from` (omitted: the biggest pile that can pay); a keyed spend. */
export async function exchangeShards(request: {
  to: string;
  from?: string | null;
  times: number;
  idempotencyKey: string;
}): Promise<ExchangeAnswer> {
  const data = await apiFetch('/api/valley/exchange', jsonRequest('POST', request));
  const trades = isRecord(data) && Array.isArray(data['trades']) ? data['trades'].length : 0;
  const gained = isRecord(data) && typeof data['gained'] === 'number' ? data['gained'] : 0;
  return { ...valleyAnswer(data), trades, gained };
}

/** What a gift answers besides the valley: what it cost the player, and whether it raised the place. */
export interface GiftAnswer extends ValleyAnswer {
  spent: number;
  levelUp: boolean;
  level: number;
}

/**
 * Gives Acorns, scrap or shards to a place's open project (V-COM-1, 5): a keyed spend. Shards name their element; a part that is full
 * takes only what it needs, so `spent` can be less than `amount` (the rest stays with the player).
 */
export async function giveToProject(request: {
  place: string;
  currency: 'acorns' | 'scrap' | 'shards';
  element?: string;
  amount: number;
  idempotencyKey: string;
}): Promise<GiftAnswer> {
  const data = await apiFetch('/api/valley/gift', jsonRequest('POST', request));
  const spent = isRecord(data) && typeof data['spent'] === 'number' ? data['spent'] : 0;
  const levelUp = isRecord(data) && data['levelUp'] === true;
  const level = isRecord(data) && typeof data['level'] === 'number' ? data['level'] : 0;
  return { ...valleyAnswer(data), spent, levelUp, level };
}

/** Posts a creature to the player's communal seat at a place (it opens the seat the first time), or empties it with `null` (V-COM-14). Free, so no key. */
export async function postCommunal(body: {
  place: string;
  creatureId: string | null;
}): Promise<ValleyAnswer> {
  return valleyAnswer(await apiFetch('/api/valley/communal', jsonRequest('POST', body)));
}

/**
 * Sets what the broker at the Market trades toward (V-FORGE-11): an element it keeps a small stock of besides what the orders wait on, or
 * `null` (only what the orders wait on). Free, so no key.
 */
export async function setBroker(body: {
  seatId: string;
  toward: string | null;
}): Promise<ValleyAnswer> {
  return valleyAnswer(await apiFetch('/api/valley/broker', jsonRequest('POST', body)));
}

export function stateFrom(data: unknown): GameState {
  return parseGameState(isRecord(data) ? data['state'] : undefined);
}

export async function fetchState(): Promise<GameState> {
  return parseGameState(await apiFetch('/api/state'));
}

/** Dismisses the one-time level reset card for good; answers with the new state. */
export async function dismissLevelReset(): Promise<GameState> {
  return stateFrom(await apiFetch('/api/level-reset/dismiss', jsonRequest('POST', {})));
}

/** Dismisses the one-time "A new valley" card for good; answers with the new state. */
export async function dismissNewValley(): Promise<GameState> {
  return stateFrom(await apiFetch('/api/new-valley/dismiss', jsonRequest('POST', {})));
}

/** Clears the while-away card the player was shown (`until` is the summary's last payout); answers with the new state. */
export async function dismissAway(until: number): Promise<GameState> {
  return stateFrom(await apiFetch('/api/away/dismiss', jsonRequest('POST', { until })));
}

export async function chooseStarter(species: string, idempotencyKey: string): Promise<GameState> {
  return stateFrom(
    await apiFetch('/api/starter', jsonRequest('POST', { species, idempotencyKey })),
  );
}

/** What earning a ribbon did: the ribbon, and the experience the creature had banked, spent now. */
export interface RibbonResult {
  creatureId: string;
  ribbon: 'bronze' | 'silver';
  experience: ExperienceView | null;
}

function isRibbonResult(value: unknown): value is RibbonResult {
  return (
    isRecord(value) &&
    isStr(value['creatureId']) &&
    (value['ribbon'] === 'bronze' || value['ribbon'] === 'silver') &&
    (value['experience'] === null || isExperienceView(value['experience']))
  );
}

/**
 * Earns the ribbon a creature waits for (level 10 Bronze, level 20 Silver): materials only. The key makes
 * a retry return the same result and take nothing twice.
 */
export async function earnRibbon(
  creatureId: string,
  idempotencyKey: string,
): Promise<{ result: RibbonResult; state: GameState }> {
  const data = await apiFetch(
    `/api/creatures/${creatureId}/ribbon`,
    jsonRequest('POST', { idempotencyKey }),
  );
  const result = isRecord(data) ? data['result'] : undefined;
  if (!isRibbonResult(result)) throw new Error('the server returned an unexpected ribbon result');
  return { result, state: stateFrom(data) };
}

export async function renameCreature(
  creatureId: string,
  nickname: string | null,
): Promise<GameState> {
  return stateFrom(
    await apiFetch(`/api/creatures/${creatureId}`, jsonRequest('PATCH', { nickname })),
  );
}

/** Saves the player's private note on a creature; null removes it. The server cleans and checks it. */
export async function saveCreatureNote(
  creatureId: string,
  note: string | null,
): Promise<GameState> {
  return stateFrom(
    await apiFetch(`/api/creatures/${creatureId}/note`, jsonRequest('PUT', { note })),
  );
}

export interface EvolveResult {
  /** The species the creature evolved into. */
  species: string;
  firstOnServer: boolean;
  /** How many worn items came off because the new form cannot wear them (a Charm for the old role). */
  unequipped: number;
  state: GameState;
}

/**
 * Evolves a creature for Essence into `species` (one of its forms; the choice is permanent). The
 * idempotency key makes a retry return the same result, so a key belongs to one creature and one form.
 */
export async function evolveCreature(
  creatureId: string,
  species: string,
  idempotencyKey: string,
): Promise<EvolveResult> {
  const data = await apiFetch(
    `/api/creatures/${creatureId}/evolve`,
    jsonRequest('POST', { species, idempotencyKey }),
  );
  if (!isRecord(data) || !isStr(data['species']) || typeof data['firstOnServer'] !== 'boolean') {
    throw new Error('the server returned an unexpected evolve result');
  }
  return {
    species: data['species'],
    firstOnServer: data['firstOnServer'],
    // An older server sends none.
    unequipped: isInt(data['unequipped']) ? data['unequipped'] : 0,
    state: stateFrom(data),
  };
}

/** Makes this creature the one that lounges in the living room. Answers the new lounger's id. */
export async function setLounger(creatureId: string): Promise<string> {
  const data = await apiFetch('/api/lounger', jsonRequest('PUT', { creatureId }));
  if (!isRecord(data) || !isStr(data['loungerId'])) {
    throw new Error('the server returned an unexpected lounger answer');
  }
  return data['loungerId'];
}

/** Chooses where the lounger sits in the living room (`null` clears the choice). Answers the stored choice. */
export async function setLoungeSpot(spotId: string | null): Promise<LoungeSpot | null> {
  const data = await apiFetch('/api/lounge-spot', jsonRequest('PUT', { spotId }));
  if (!isRecord(data) || data['spot'] === undefined) {
    throw new Error('the server returned an unexpected lounge spot answer');
  }
  return parseLoungeSpot(data['spot']);
}

/** One creature of a resident of the living room, as the room and its popover show it. */
export interface RoomCreature {
  id: string;
  species: string;
  shiny: boolean;
  level: number;
  nickname: string | null;
  quirk: string | null;
  craftingLevel: number;
  explorerRank: number;
  /** Its owner holds the "first on server" record for its species or line (the server reads it from its records). */
  firstOnServer: boolean;
  /** The items it wears (like `Creature.gear`), each with the text of its lines. */
  gear: RoomGear[];
}

/** A worn item in the living room: the state view's item fields plus the text of its lines ("Attack +6%"). */
export type RoomGear = WornGear & { lines: string[] };

/** A player in the living room: the name, the lounger (null when all their creatures are busy) and the spot they chose. */
export interface RoomResident {
  userId: string;
  name: string;
  creature: RoomCreature | null;
  /** The spot the player chose, if any; the room seats these first. */
  spot: LoungeSpot | null;
}

function isRoomGear(value: unknown): value is RoomGear {
  return isWornGear(value) && isArrayOf((value as { lines?: unknown }).lines, isStr);
}

function isRoomCreature(value: unknown): value is RoomCreature {
  return (
    isRecord(value) &&
    isStr(value['id']) &&
    isStr(value['species']) &&
    typeof value['shiny'] === 'boolean' &&
    isInt(value['level']) &&
    (value['nickname'] === null || isStr(value['nickname'])) &&
    (value['quirk'] === null || isStr(value['quirk'])) &&
    isInt(value['craftingLevel']) &&
    isInt(value['explorerRank']) &&
    typeof value['firstOnServer'] === 'boolean' &&
    isArrayOf(value['gear'], isRoomGear)
  );
}

function isRoomResident(value: unknown): value is Omit<RoomResident, 'spot'> & { spot?: unknown } {
  return (
    isRecord(value) &&
    isStr(value['userId']) &&
    isStr(value['name']) &&
    (value['creature'] === null || isRoomCreature(value['creature']))
  );
}

/** Checks the answer of POST /api/room. */
export function parseRoom(data: unknown): RoomResident[] {
  if (
    !isRecord(data) ||
    !Array.isArray(data['residents']) ||
    !data['residents'].every(isRoomResident)
  ) {
    throw new Error('/api/room returned an unexpected shape');
  }
  return data['residents'].map((resident) => ({
    userId: resident.userId,
    name: resident.name,
    creature: resident.creature,
    spot: parseLoungeSpot(resident.spot),
  }));
}

/** The loungers of these players (1 to 25 ids); players that are not in this guild are left out. */
export async function fetchRoom(userIds: readonly string[]): Promise<RoomResident[]> {
  return parseRoom(await apiFetch('/api/room', jsonRequest('POST', { userIds })));
}

/**
 * A message a live socket pushes (`docs/design/lounge-live.md`, `docs/design/finale-live.md`). The server
 * only sends `resident` to lounge sockets and `finale` to finale sockets. A finale `snapshot` is passed on
 * unchecked: the finale code checks its shape with `parseLiveSnapshot` (`live-api.ts`).
 */
export type LiveMessage =
  | { type: 'hello'; serverNow: number }
  | { type: 'resident'; resident: RoomResident }
  | ({ type: 'lounge-xp' } & LoungeXpPush)
  | { type: 'finale'; snapshot: unknown }
  | { type: 'raid'; push: unknown };

/**
 * What lounging just paid the player's own lounger (pushed to their own lounge sockets only): the
 * creature, what lounging has paid it today, and its level and banked experience after the payment.
 */
export interface LoungeXpPush {
  creatureId: string;
  paid: number;
  level: number;
  exp: number;
  /** It stands at a level it may not leave yet (a ribbon, or its evolution). */
  waiting: boolean;
}

const LOUNGE_XP_KEYS = ['v', 'type', 'creatureId', 'paid', 'level', 'exp', 'waiting'];

/** The most a pushed frame may be: a finale snapshot with every event of a long fight is the big one. */
const MAX_FRAME_CHARS = 1024 * 1024;
/** Everything but a finale snapshot is small. */
const MAX_SMALL_CHARS = 64 * 1024;

/** Reads one pushed text frame: null for anything that is not a message of version 1 we know. */
export function parseLiveMessage(text: string): LiveMessage | null {
  if (text.length > MAX_FRAME_CHARS) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || data['v'] !== 1) return null;
  if (data['type'] === 'hello') {
    if (text.length > MAX_SMALL_CHARS) return null;
    return isInt(data['serverNow']) ? { type: 'hello', serverNow: data['serverNow'] } : null;
  }
  if (data['type'] === 'finale') {
    return isRecord(data['snapshot']) ? { type: 'finale', snapshot: data['snapshot'] } : null;
  }
  if (data['type'] === 'raid') {
    // One board change (a few cells): small, and checked strictly by `parseBoardPush` (`raid-board-live.ts`).
    return text.length <= MAX_SMALL_CHARS ? { type: 'raid', push: data } : null;
  }
  if (data['type'] === 'lounge-xp') {
    // Exactly these keys: anything else is a shape this client does not know.
    const keys = Object.keys(data);
    if (text.length > MAX_SMALL_CHARS || keys.length !== LOUNGE_XP_KEYS.length) return null;
    if (!LOUNGE_XP_KEYS.every((key) => keys.includes(key))) return null;
    const { creatureId, paid, level, exp, waiting } = data;
    return typeof creatureId === 'string' &&
      creatureId.length > 0 &&
      creatureId.length <= 64 &&
      isCount(paid) &&
      isCount(level) &&
      level > 0 &&
      isCount(exp) &&
      isBool(waiting)
      ? { type: 'lounge-xp', creatureId, paid, level, exp, waiting }
      : null;
  }
  if (data['type'] === 'resident' && text.length <= MAX_SMALL_CHARS) {
    try {
      const [resident] = parseRoom({ residents: [data['resident']] });
      return resident === undefined ? null : { type: 'resident', resident };
    } catch {
      return null;
    }
  }
  return null;
}

/** Asks for the one-time ticket that opens the lounge's live socket (an authenticated request). */
export async function fetchLoungeTicket(): Promise<string> {
  const data = await apiFetch('/api/lounge/ticket', { method: 'POST' });
  if (!isRecord(data) || typeof data['ticket'] !== 'string') {
    throw new Error('/api/lounge/ticket returned an unexpected shape');
  }
  return data['ticket'];
}

/**
 * Asks for the one-time ticket that opens the finale's live socket for one party (an authenticated
 * request; the server refuses a party the player is not in).
 */
export async function fetchFinaleTicket(week: string, party: number): Promise<string> {
  const data = await apiFetch('/api/finale/ticket', jsonRequest('POST', { week, party }));
  if (!isRecord(data) || typeof data['ticket'] !== 'string') {
    throw new Error('/api/finale/ticket returned an unexpected shape');
  }
  return data['ticket'];
}

/**
 * Asks for the one-time ticket that opens the raid board's live socket for one party (an authenticated
 * request; the server refuses a party the raid view would not show this player).
 */
export async function fetchRaidBoardTicket(week: string, party: number): Promise<string> {
  const data = await apiFetch('/api/raid/board/ticket', jsonRequest('POST', { week, party }));
  if (!isRecord(data) || typeof data['ticket'] !== 'string') {
    throw new Error('/api/raid/board/ticket returned an unexpected shape');
  }
  return data['ticket'];
}

/**
 * A socket's address: the page's own host, so inside Discord it goes through the proxy like every
 * other request. The ticket is single-use and lives 30 s, so it may sit in the URL.
 */
function liveSocketUrl(
  path: string,
  ticket: string,
  location: { protocol: string; host: string },
): string {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${location.host}${path}?ticket=${encodeURIComponent(ticket)}`;
}

export const loungeSocketUrl = (
  ticket: string,
  location: { protocol: string; host: string },
): string => liveSocketUrl('/api/lounge/live', ticket, location);

export const finaleSocketUrl = (
  ticket: string,
  location: { protocol: string; host: string },
): string => liveSocketUrl('/api/finale/live', ticket, location);

export const raidBoardSocketUrl = (
  ticket: string,
  location: { protocol: string; host: string },
): string => liveSocketUrl('/api/raid/board/live', ticket, location);

// --- The weekly visitor (phase 5 step 8b) ---

/** The visitor as the server shows him: away, or here with the week's blueprint (and, when asked, one piece's price and odds). */
export type VisitorState = VisitorViewState;

/** Reads the visitor; with `itemId` also that piece's next price and the odds of a reroll. Free. */
export async function fetchVisitor(itemId?: string): Promise<VisitorState> {
  const query = itemId === undefined ? '' : `?item=${encodeURIComponent(itemId)}`;
  const view = parseVisitorView(await apiFetch(`/api/valley/visitor${query}`));
  if (view === undefined) throw new Error('the server returned an unexpected visitor answer');
  return view;
}

/** What a reroll answers: the lines before and after, what it cost, and the next price, with the valley and the state. */
export interface VisitorRerollAnswer extends ValleyAnswer {
  reroll: RerollAnswerView;
}

/** Rerolls every modifier line of one piece (V-VIS-2): a keyed spend of Acorns and scrap; the old lines are gone. */
export async function rerollWithVisitor(request: {
  itemId: string;
  idempotencyKey: string;
}): Promise<VisitorRerollAnswer> {
  const data = await apiFetch('/api/valley/visitor/reroll', jsonRequest('POST', request));
  const reroll = parseRerollAnswer(data);
  if (reroll === undefined) throw new Error('the server returned an unexpected reroll answer');
  return { ...valleyAnswer(data), reroll };
}

/** What the blueprint's purchase answers: whether it was a copy (and its marks), with the valley and the state. */
export interface VisitorBlueprintAnswer extends ValleyAnswer {
  blueprint: BlueprintAnswerView;
}

/** Buys the week's blueprint (V-VIS-5): a keyed spend of Acorns and shards of any kind; once a week. */
export async function buyVisitorBlueprint(idempotencyKey: string): Promise<VisitorBlueprintAnswer> {
  const data = await apiFetch(
    '/api/valley/visitor/blueprint',
    jsonRequest('POST', { idempotencyKey }),
  );
  const blueprint = parseBlueprintAnswer(data);
  if (blueprint === undefined)
    throw new Error('the server returned an unexpected blueprint answer');
  return { ...valleyAnswer(data), blueprint };
}

// --- The School (phase 5 step 9b) ---

/** The School as the server shows it: the teacher (hidden while away), the stay, your student seats and who of yours would learn. */
export type SchoolState = SchoolViewState;

/** Reads the School (V-SCH-11 to 13). Free. */
export async function fetchSchool(): Promise<SchoolState> {
  const view = parseSchoolView(await apiFetch('/api/valley/school'));
  if (view === undefined) throw new Error('the server returned an unexpected School answer');
  return view;
}

/** What seating a student answers: the seat and who sits there now, with the valley and the state. */
export interface SchoolSeatAnswer extends ValleyAnswer {
  seat: SchoolSeatAnswerView;
}

/** Seats a creature at student seat `index`, or empties the seat with `null` (V-SCH-13). Free, so no key; a refusal is a 409 code. */
export async function seatAtSchool(body: {
  index: number;
  creatureId: string | null;
}): Promise<SchoolSeatAnswer> {
  const data = await apiFetch('/api/valley/school/seat', jsonRequest('POST', body));
  const seat = parseSchoolSeatAnswer(data);
  if (seat === undefined) throw new Error('the server returned an unexpected School seat answer');
  return { ...valleyAnswer(data), seat };
}
