import { RULES, createSeededRng } from '@creatures/game';
import { expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { runInDurableObject } from 'cloudflare:test';
import { GAMES_TABLES } from '../src/games-migration';
import { HOUSING_TABLES, housingMigration } from '../src/housing-migration';
import { MIGRATIONS } from '../src/migrations';
import { valleyForgeCrowdMigration } from '../src/valley-forge-crowd-migration';
import { valleyCrateMigration } from '../src/valley-crate-migration';
import { raidStagePayMigration } from '../src/raid-pay-migration';
import { resetMigration } from '../src/reset/reset-migration';
import { valleyTrialsMigration } from '../src/valley-trials-migration';
import { GuildCore, type GuildCoreOptions } from '../src/guild-core';
import { DiscordError, type DiscordApi, type GuildApi } from '../src/discord';
import { createHandler } from '../src/index';
import { formatSessionToken, getSessionKey } from '../src/session';
import type { ActivityInstance, DiscordMember, DiscordRole, DiscordUser } from '../src/schemas';

export const ORIGIN = 'https://creatures.test';

/**
 * Makes every tick of a trip bring a creature (the chance is 100%), for a test that needs catches rather
 * than the chance the game shipped with (a 2 hour trip then brings two creatures). Returns the function
 * that puts the shipped chance back; call it in a `finally`.
 */
export function certainCatches(): () => void {
  // RULES is frozen by type only; the sim's tuning overrides write into it the same way.
  const tick = RULES.expeditions.tick as { creatureBp: number };
  const before = tick.creatureBp;
  tick.creatureBp = 10_000;
  return () => {
    tick.creatureBp = before;
  };
}

export const USER_ID = '111111111111111111';
export const OTHER_USER_ID = '222222222222222222';
export const GUILD_ID = '333333333333333333';
export const ACCESS_TOKEN = 'fake-access-token';

export interface FakeDiscordOptions {
  user?: DiscordUser;
  instance?: ActivityInstance | null;
  exchangeError?: DiscordError;
  userError?: DiscordError;
  instanceError?: DiscordError;
}

export interface FakeDiscord extends DiscordApi {
  calls: { exchangeCode: string[]; getCurrentUser: string[]; getActivityInstance: string[] };
}

export function fakeDiscord(options: FakeDiscordOptions = {}): FakeDiscord {
  const user = options.user ?? { id: USER_ID, username: 'misa', global_name: 'Misa' };
  const instance =
    options.instance === undefined
      ? { location: { guild_id: GUILD_ID }, users: [USER_ID] }
      : options.instance;
  const calls = { exchangeCode: [], getCurrentUser: [], getActivityInstance: [] } as {
    exchangeCode: string[];
    getCurrentUser: string[];
    getActivityInstance: string[];
  };
  return {
    calls,
    exchangeCode(code) {
      calls.exchangeCode.push(code);
      if (options.exchangeError) return Promise.reject(options.exchangeError);
      return Promise.resolve(ACCESS_TOKEN);
    },
    getCurrentUser(accessToken) {
      calls.getCurrentUser.push(accessToken);
      if (options.userError) return Promise.reject(options.userError);
      return Promise.resolve(user);
    },
    getActivityInstance(instanceId) {
      calls.getActivityInstance.push(instanceId);
      if (options.instanceError) return Promise.reject(options.instanceError);
      return Promise.resolve(instance);
    },
  };
}

export interface FakeGuildOptions {
  ownerId?: string;
  /** Roles besides @everyone; an @everyone role (id = the guild id) is added unless given. */
  roles?: DiscordRole[];
  /** The member's role ids per user id; a user not listed is not in the guild. */
  members?: Record<string, string[]>;
  /** Makes every call fail the way the real client does when Discord is down. */
  failure?: DiscordError;
  /** Makes the member lookup answer "not a member" for everyone (a 404). */
  noMembers?: boolean;
}

export interface FakeGuildApi extends GuildApi {
  calls: string[];
}

/** A mocked Discord guild API for the permission check. Records every call as `kind:id`. */
export function fakeGuildApi(guildId: string, options: FakeGuildOptions = {}): FakeGuildApi {
  const calls: string[] = [];
  const roles = options.roles ?? [];
  const allRoles = roles.some((r) => r.id === guildId)
    ? roles
    : [{ id: guildId, permissions: '0' }, ...roles];
  const fail = () => Promise.reject(options.failure ?? new Error('no failure set'));
  return {
    calls,
    getGuildOwnerId(id) {
      calls.push(`guild:${id}`);
      if (options.failure) return fail();
      return Promise.resolve(options.ownerId ?? '999999999999999999');
    },
    getGuildRoles(id) {
      calls.push(`roles:${id}`);
      if (options.failure) return fail();
      return Promise.resolve(allRoles);
    },
    getGuildMember(_id, userId): Promise<DiscordMember | null> {
      calls.push(`member:${userId}`);
      if (options.failure) return fail();
      const memberRoles = options.members?.[userId];
      if (options.noMembers === true || memberRoles === undefined) return Promise.resolve(null);
      return Promise.resolve({ roles: memberRoles });
    },
  };
}

const ctx = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
  props: {},
} as unknown as ExecutionContext;

export type Handler = ReturnType<typeof createHandler>;

export function callHandler(handler: Handler, request: Request): Promise<Response> {
  if (handler.fetch === undefined) throw new Error('handler has no fetch');
  return Promise.resolve(
    handler.fetch(request as Request<unknown, IncomingRequestCfProperties>, env, ctx),
  );
}

export function postAuth(
  handler: Handler,
  body: unknown,
  init: { raw?: boolean } = {},
): Promise<Response> {
  return callHandler(
    handler,
    new Request(`${ORIGIN}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: init.raw === true ? (body as string) : JSON.stringify(body),
    }),
  );
}

export function getWithToken(handler: Handler, path: string, token: string): Promise<Response> {
  return callHandler(
    handler,
    new Request(`${ORIGIN}${path}`, { headers: { Authorization: `Bearer ${token}` } }),
  );
}

export function expectApiHeaders(res: Response): void {
  expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
  expect(res.headers.get('Cache-Control')).toBe('no-store');
  expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
  expect(res.headers.has('Access-Control-Allow-Origin')).toBe(false);
}

/** Builds a correctly signed token the way the Worker does, using the test env's client secret. */
export async function tokenFor(guildId: string, secret: string): Promise<string> {
  return formatSessionToken(await getSessionKey(env.DISCORD_CLIENT_SECRET), guildId, secret);
}

export const T0 = 1_800_000_000_000;

export interface CoreContext {
  guildId: string;
  core: GuildCore;
  clock: { t: number };
  sql: SqlStorage;
  storage: DurableObjectStorage;
  /** The object's state, for a test that needs its sockets (`getWebSockets`, `acceptWebSocket`). */
  state: DurableObjectState;
  request: (secret: string, path?: string, method?: string, body?: unknown) => Promise<Response>;
}

/**
 * Runs `fn` inside the guild's real Durable Object with a GuildCore driven by a fake clock.
 * The GuildCore gets no leet source unless `options.createLeetSource` is given.
 */
export async function runCore<R>(
  guildId: string,
  fn: (ctx: CoreContext) => Promise<R> | R,
  options:
    GuildCoreOptions | ((clock: { t: number }, state: DurableObjectState) => GuildCoreOptions) = {},
): Promise<R> {
  const stub = env.GUILD_WORLD.get(env.GUILD_WORLD.idFromName(guildId));
  return runInDurableObject(stub, async (_instance, state) => {
    const clock = { t: T0 };
    const core = new GuildCore(state.storage, () => clock.t, {
      guildId: () => guildId,
      // The same secret source as the Worker's, so events carry real actor hashes.
      analyticsSecret: env.DISCORD_CLIENT_SECRET,
      // Seeded, so the talents of every creature a test makes are the same on every run (talent tests
      // pass their own `talentRng` through `options`).
      talentRng: createSeededRng('test-talents'),
      // The same for every other live dice: dungeon fights and loot, trips, gear, raid, catches, quirks,
      // games and weather. A test that needs particular dice passes its own through `options`. Each has
      // its own seed, so the streams are independent. (`readinessRng` stays live on purpose: a test
      // checks that it is separate from the raid dice.)
      dungeonRng: createSeededRng('test-dungeon'),
      gearRng: createSeededRng('test-gear'),
      tripRng: createSeededRng('test-trip'),
      raidRng: createSeededRng('test-raid'),
      quirkRng: createSeededRng('test-quirk'),
      gamesRng: createSeededRng('test-games'),
      weatherRng: createSeededRng('test-weather'),
      rng: createSeededRng('test-catch'),
      // Off by default so other features' tests keep exact Bait balances; allowance tests turn it on.
      dailyAllowance: false,
      // Off by default so other features' tests keep exact trip times, loot and experience; the weather
      // tests turn it on.
      weather: false,
      ...(typeof options === 'function' ? options(clock, state) : options),
    });
    const request = async (secret: string, path = '/api/me', method = 'GET', body?: unknown) =>
      core.handle(
        new Request(`${ORIGIN}${path}`, {
          method,
          headers: { Authorization: `Bearer ${await tokenFor(guildId, secret)}` },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      );
    return fn({
      guildId,
      core,
      clock,
      sql: state.storage.sql,
      storage: state.storage,
      state,
      request,
    });
  });
}

/** Puts a database back to before migration 14 (the Auto fire preferences). */
export function undoAutofireMigration(sql: SqlStorage): void {
  undoPacingMigration(sql);
  sql.exec('DROP TABLE IF EXISTS raid_autofire');
  sql.exec('DELETE FROM schema_version WHERE version = 14');
}

/** Tables created by migration 17 (gear, parts, blueprints, the workshop and the Crafting skill). */
export const GEAR_TABLES = [
  'gear_items',
  'gear_legacy',
  'gear_conversion',
  'parts',
  'blueprints',
  'workshop_jobs',
  'crafting_skill',
  'gear_grants',
  'gear_actions',
] as const;

/**
 * Puts a database back to before migration 34 (the dungeon on a map): the steps table goes, and runs and
 * days lose the columns it added (a run that was open is dropped: a database from before had none).
 */
export function undoDungeonPathsMigration(sql: SqlStorage): void {
  undoLoungeCompanyMigration(sql);
  // A test may already have dropped a table (the version 3 test does): only what is there goes.
  const has = (table: string, column: string): boolean =>
    sql.exec(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = '${column}'`).toArray()
      .length > 0;
  sql.exec('DROP TABLE IF EXISTS dungeon_steps');
  sql.exec('DROP INDEX IF EXISTS dungeon_runs_active');
  if (has('dungeon_runs', 'status')) {
    sql.exec("DELETE FROM dungeon_runs WHERE status = 'active'");
    sql.exec('ALTER TABLE dungeon_runs DROP COLUMN status');
  }
  if (has('dungeon_runs', 'state_json'))
    sql.exec('ALTER TABLE dungeon_runs DROP COLUMN state_json');
  if (has('dungeon_runs', 'outcome')) sql.exec('ALTER TABLE dungeon_runs DROP COLUMN outcome');
  if (has('dungeon_days', 'map_json')) sql.exec('ALTER TABLE dungeon_days DROP COLUMN map_json');
  sql.exec('DELETE FROM schema_version WHERE version = 34');
}

/** Puts a database back to before migration 39 (the Valley Games): its tables go. */
export function undoGamesMigration(sql: SqlStorage): void {
  undoGamesBadgesMigration(sql);
  for (const table of GAMES_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec('DELETE FROM schema_version WHERE version = 39');
}

/** Puts a database back to before migration 41 (opt-in Discord DMs): its tables and indexes go. */
export function undoDmNotifyMigration(sql: SqlStorage): void {
  undoGamesIndexMigration(sql);
  for (const table of ['dm_prefs', 'dm_outbox', 'dm_sent'])
    sql.exec(`DROP TABLE IF EXISTS ${table}`);
  for (const index of [
    'expeditions_active_end',
    'expeditions_active_push',
    'workshop_jobs_open_end',
  ]) {
    sql.exec(`DROP INDEX IF EXISTS ${index}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = 41');
}

/** Puts a database back to before migration 42 (the Games' day indexes): the indexes go. */
export function undoGamesIndexMigration(sql: SqlStorage): void {
  undoDbReadsMigration(sql);
  for (const index of ['games_days_unawarded', 'games_days_shown', 'games_days_awarded'])
    sql.exec(`DROP INDEX IF EXISTS ${index}`);
  sql.exec('DELETE FROM schema_version WHERE version = 42');
}

/**
 * Puts a database back to before the housing migration (the last one): its tables go.
 */
export function undoHousingMigration(sql: SqlStorage): void {
  for (const table of HOUSING_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec(
    'DELETE FROM schema_version WHERE version = ?',
    MIGRATIONS.indexOf(housingMigration) + 1,
  );
}

/** Puts a database back to before migration 65 (the School's teacher): its tables and the seat's home column go. */
export function undoValleySchoolMigration(sql: SqlStorage): void {
  sql.exec('DROP TABLE IF EXISTS school_students');
  sql.exec('DROP TABLE IF EXISTS school_weeks');
  const has = sql
    .exec("SELECT 1 FROM pragma_table_info('valley_seats') WHERE name = 'home_seat_id'")
    .toArray();
  if (has.length > 0) sql.exec('ALTER TABLE valley_seats DROP COLUMN home_seat_id');
  sql.exec('DELETE FROM schema_version WHERE version = 65');
}

/** Puts a database back to before migration 71 (the reset's state, the last one): its three tables go. */
export function undoResetMigration(sql: SqlStorage): void {
  for (const table of ['reset_state', 'reset_dm', 'new_valley_seen']) {
    sql.exec(`DROP TABLE IF EXISTS ${table}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = ?', MIGRATIONS.indexOf(resetMigration) + 1);
}

/** Puts a database back to before migration 70 (stage rewards held until the replay ends): its table goes. */
export function undoRaidStagePayMigration(sql: SqlStorage): void {
  undoResetMigration(sql);
  sql.exec('DROP TABLE IF EXISTS raid_stage_pay');
  sql.exec(
    'DELETE FROM schema_version WHERE version = ?',
    MIGRATIONS.indexOf(raidStagePayMigration) + 1,
  );
}

/** Puts a database back to before migration 69 (the Forge sealed crate): its table and the player columns go. */
export function undoValleyCrateMigration(sql: SqlStorage): void {
  undoRaidStagePayMigration(sql);
  sql.exec('DROP TABLE IF EXISTS forge_crate');
  for (const column of ['crate_count', 'crate_best']) {
    const has = sql
      .exec('SELECT 1 FROM pragma_table_info(?) WHERE name = ?', 'valley_players', column)
      .toArray();
    if (has.length > 0) sql.exec(`ALTER TABLE valley_players DROP COLUMN ${column}`);
  }
  sql.exec(
    'DELETE FROM schema_version WHERE version = ?',
    MIGRATIONS.indexOf(valleyCrateMigration) + 1,
  );
}

/** Puts a database back to before the workshop background smiths' migration (`valley_seats_place`). */
export function undoValleyForgeCrowdMigration(sql: SqlStorage): void {
  undoValleyCrateMigration(sql);
  undoHousingMigration(sql);
  sql.exec('DROP INDEX IF EXISTS valley_seats_place');
  sql.exec(
    'DELETE FROM schema_version WHERE version = ?',
    MIGRATIONS.indexOf(valleyForgeCrowdMigration) + 1,
  );
}

/**
 * Puts a database back to before the trials' migration (`creature_trials`, the last one at step 9c): the table goes. Its version is read from
 * its place in the list, so it stays right whatever migrations other steps put before it.
 */
export function undoValleyTrialsMigration(sql: SqlStorage): void {
  undoValleyForgeCrowdMigration(sql);
  sql.exec('DROP TABLE IF EXISTS creature_trials');
  sql.exec(
    'DELETE FROM schema_version WHERE version = ?',
    MIGRATIONS.indexOf(valleyTrialsMigration) + 1,
  );
}

/** Puts a database back to before migration 64 (the weekly visitor): his tables go. */
export function undoValleyVisitorMigration(sql: SqlStorage): void {
  undoValleyTrialsMigration(sql);
  undoValleySchoolMigration(sql);
  sql.exec('DROP TABLE IF EXISTS visitor_rerolls');
  sql.exec('DROP TABLE IF EXISTS visitor_weeks');
  sql.exec('DELETE FROM schema_version WHERE version = 64');
}

/** Puts a database back to before migration 63 (the Market's opening in the paper): the told mark goes. */
export function undoValleyMarketOpenMigration(sql: SqlStorage): void {
  undoValleyVisitorMigration(sql);
  const has = sql
    .exec("SELECT 1 FROM pragma_table_info('valley_gazette') WHERE name = 'market_told'")
    .toArray();
  if (has.length > 0) sql.exec('ALTER TABLE valley_gazette DROP COLUMN market_told');
  sql.exec('DELETE FROM schema_version WHERE version = 63');
}

/** Puts a database back to before migration 62 (the Market's broker): the trading hours go. */
export function undoValleyMarketMigration(sql: SqlStorage): void {
  undoValleyMarketOpenMigration(sql);
  const has = sql
    .exec("SELECT 1 FROM pragma_table_info('valley_creatures') WHERE name = 'trade_hours'")
    .toArray();
  if (has.length > 0) sql.exec('ALTER TABLE valley_creatures DROP COLUMN trade_hours');
  sql.exec('DELETE FROM schema_version WHERE version = 62');
}

/** Puts a database back to before migration 61 (the commons): its tables and columns go. */
export function undoValleyCommonsMigration(sql: SqlStorage): void {
  undoValleyMarketMigration(sql);
  for (const table of [
    'valley_places',
    'valley_gifts',
    'valley_collections',
    'valley_fire_log',
    'valley_keystones',
  ])
    sql.exec(`DROP TABLE IF EXISTS ${table}`);
  const has = (table: string, column: string): boolean =>
    sql.exec(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`, column).toArray()
      .length > 0;
  for (const column of ['visit_mask', 'mask_day', 'joined_day'])
    if (has('valley_players', column)) sql.exec(`ALTER TABLE valley_players DROP COLUMN ${column}`);
  if (has('valley_server', 'weight')) sql.exec('ALTER TABLE valley_server DROP COLUMN weight');
  sql.exec('DELETE FROM schema_version WHERE version = 61');
}

/** Puts a database back to before migration 60 (the bonfire in full): its table, columns and index go. */
export function undoValleyBonfireMigration(sql: SqlStorage): void {
  undoValleyCommonsMigration(sql);
  sql.exec('DROP TABLE IF EXISTS valley_server');
  sql.exec('DROP INDEX IF EXISTS raid_placements_user');
  const has = (table: string, column: string): boolean =>
    sql.exec(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`, column).toArray()
      .length > 0;
  if (has('valley_players', 'catch_target'))
    sql.exec('ALTER TABLE valley_players DROP COLUMN catch_target');
  if (has('valley_creatures', 'moment_day'))
    sql.exec('ALTER TABLE valley_creatures DROP COLUMN moment_day');
  sql.exec('DELETE FROM schema_version WHERE version = 60');
}

/** Puts a database back to before migration 59 (the welcome-back Gazette): its table goes. */
export function undoValleyGazetteMigration(sql: SqlStorage): void {
  undoValleyBonfireMigration(sql);
  sql.exec('DROP TABLE IF EXISTS valley_gazette');
  sql.exec('DELETE FROM schema_version WHERE version = 59');
}

/** Puts a database back to before migration 58 (the Forge loop): its tables go, and the columns it added. */
export function undoValleyForgeMigration(sql: SqlStorage): void {
  undoValleyGazetteMigration(sql);
  for (const table of ['forge_orders', 'forge_floor', 'valley_bag'])
    sql.exec(`DROP TABLE IF EXISTS ${table}`);
  const has = (table: string, column: string): boolean =>
    sql.exec(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`, column).toArray()
      .length > 0;
  for (const column of [
    'floor_count',
    'piece_active',
    'piece_order',
    'piece_blueprint',
    'piece_team',
    'piece_element',
    'piece_rarity',
    'piece_reach',
    'piece_need',
    'piece_progress',
    'wait_reason',
    'wait_element',
    'wait_since',
  ]) {
    if (has('valley_seats', column)) sql.exec(`ALTER TABLE valley_seats DROP COLUMN ${column}`);
  }
  for (const [table, column] of [
    ['valley_creatures', 'smith_hours'],
    ['valley_players', 'forge_carry'],
  ] as const) {
    if (has(table, column)) sql.exec(`ALTER TABLE ${table} DROP COLUMN ${column}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = 58');
}

/** Puts a database back to before migration 57 (the valley's scouts): the seats and kit go, and the columns it added. */
export function undoValleyScoutsMigration(sql: SqlStorage): void {
  undoValleyForgeMigration(sql);
  sql.exec('DROP TABLE IF EXISTS valley_seats');
  sql.exec('DROP TABLE IF EXISTS valley_kit');
  for (const [table, column] of [
    ['valley_creatures', 'scout_hours'],
    ['valley_players', 'first_scout_done'],
    ['pending_catches', 'auto_at'],
  ] as const) {
    const present = sql
      .exec(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`, column)
      .toArray();
    if (present.length > 0) sql.exec(`ALTER TABLE ${table} DROP COLUMN ${column}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = 57');
}

/** Puts a database back to before migration 56 (the valley's per-player tables): the tables go. */
export function undoValleyMigration(sql: SqlStorage): void {
  undoValleyScoutsMigration(sql);
  sql.exec('DROP TABLE IF EXISTS valley_creatures');
  sql.exec('DROP TABLE IF EXISTS valley_players');
  sql.exec('DELETE FROM schema_version WHERE version = 56');
}

/** Puts a database back to before migration 55 (the v2 live finale's columns). */
export function undoRaidLiveV2Migration(sql: SqlStorage): void {
  undoValleyMigration(sql);
  for (const column of ['rules', 'frames']) {
    const present = sql
      .exec("SELECT 1 FROM pragma_table_info('raid_live') WHERE name = ?", column)
      .toArray();
    if (present.length > 0) sql.exec(`ALTER TABLE raid_live DROP COLUMN ${column}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = 55');
}

/** Puts a database back to before migration 54 (swap requests): the table goes. */
export function undoRaidSwapMigration(sql: SqlStorage): void {
  undoRaidLiveV2Migration(sql);
  sql.exec('DROP TABLE IF EXISTS raid_swap_requests');
  sql.exec('DELETE FROM schema_version WHERE version = 54');
}

/** Puts a database back to before migration 53 (the stage carry): the two columns go. */
export function undoRaidPartyCarryMigration(sql: SqlStorage): void {
  undoRaidSwapMigration(sql);
  for (const column of ['carry_json', 'v2_players']) {
    const present = sql
      .exec("SELECT 1 FROM pragma_table_info('raid_parties') WHERE name = ?", column)
      .toArray();
    if (present.length > 0) sql.exec(`ALTER TABLE raid_parties DROP COLUMN ${column}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = 53');
}

/**
 * Puts a database back to before migration 52 (rules version and the track): the columns and the track go. `raid_results` keeps
 * the wider CHECK (the migration makes it again with the rows copied, which works as often as it runs).
 */
export function undoRaidTrackMigration(sql: SqlStorage): void {
  undoRaidPartyCarryMigration(sql);
  sql.exec('DROP TABLE IF EXISTS raid_track');
  for (const column of ['rules_version', 'track_slot']) {
    const present = sql
      .exec("SELECT 1 FROM pragma_table_info('raid_weeks') WHERE name = ?", column)
      .toArray();
    if (present.length > 0) sql.exec(`ALTER TABLE raid_weeks DROP COLUMN ${column}`);
  }
  sql.exec('DELETE FROM schema_version WHERE version = 52');
}

/** Puts a database back to before migration 51 (the v2 Talent Book): the tables go. */
export function undoTalentBookV2Migration(sql: SqlStorage): void {
  undoRaidTrackMigration(sql);
  sql.exec('DROP TABLE IF EXISTS creature_talents_v2');
  sql.exec('DROP TABLE IF EXISTS line_talents');
  sql.exec('DELETE FROM schema_version WHERE version = 51');
}

/** Puts a database back to before migration 50 (the saved Knack): the column goes. */
export function undoKnackMigration(sql: SqlStorage): void {
  undoTalentBookV2Migration(sql);
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('creatures') WHERE name = 'knack'")
    .toArray();
  if (present.length > 0) sql.exec('ALTER TABLE creatures DROP COLUMN knack');
  sql.exec('DELETE FROM schema_version WHERE version = 50');
}

/** Puts a database back to before migration 49 (the marks dropped): the mark column is there again (all zero). */
export function undoDismantleUnmarkMigration(sql: SqlStorage): void {
  undoKnackMigration(sql);
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('gear_items') WHERE name = 'dismantle_mark'")
    .toArray();
  if (present.length === 0) {
    sql.exec('ALTER TABLE gear_items ADD COLUMN dismantle_mark INTEGER NOT NULL DEFAULT 0');
  }
  sql.exec('DELETE FROM schema_version WHERE version = 49');
}

/** Puts a database back to before migration 48 (marked items): the mark column and the day counts go. */
export function undoDismantleMarkMigration(sql: SqlStorage): void {
  undoDismantleUnmarkMigration(sql);
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('gear_items') WHERE name = 'dismantle_mark'")
    .toArray();
  if (present.length > 0) sql.exec('ALTER TABLE gear_items DROP COLUMN dismantle_mark');
  sql.exec('DROP TABLE IF EXISTS dismantle_days');
  sql.exec('DELETE FROM schema_version WHERE version = 48');
}

/** Puts a database back to before migration 47 (creature notes): the column goes. */
export function undoCreatureNoteMigration(sql: SqlStorage): void {
  undoDismantleMarkMigration(sql);
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('creatures') WHERE name = 'note'")
    .toArray();
  if (present.length > 0) sql.exec('ALTER TABLE creatures DROP COLUMN note');
  sql.exec('DELETE FROM schema_version WHERE version = 47');
}

/** Puts a database back to before migration 46 (what was paid while a player was away): the table goes. */
export function undoWhileAwayMigration(sql: SqlStorage): void {
  undoCreatureNoteMigration(sql);
  sql.exec('DROP TABLE IF EXISTS away_rewards');
  sql.exec('DELETE FROM schema_version WHERE version = 46');
}

/** Puts a database back to before migration 45 (the raid view's stored bands and teams): the tables go. */
export function undoRaidReadinessMigration(sql: SqlStorage): void {
  undoWhileAwayMigration(sql);
  sql.exec('DROP TABLE IF EXISTS raid_readiness');
  sql.exec('DROP TABLE IF EXISTS raid_team_cache');
  sql.exec('DELETE FROM schema_version WHERE version = 45');
}

/** Puts a database back to before migration 44 (the history indexes): the indexes go. */
export function undoHistoryIndexMigration(sql: SqlStorage): void {
  undoRaidReadinessMigration(sql);
  for (const index of [
    'expeditions_user_claimed',
    'expeditions_user_cancelled',
    'gear_items_user_worn',
  ])
    sql.exec(`DROP INDEX IF EXISTS ${index}`);
  sql.exec('DELETE FROM schema_version WHERE version = 44');
}

/** Puts a database back to before migration 43 (rows read per day): the table goes. */
export function undoDbReadsMigration(sql: SqlStorage): void {
  undoHistoryIndexMigration(sql);
  sql.exec('DROP TABLE IF EXISTS db_reads');
  sql.exec('DELETE FROM schema_version WHERE version = 43');
}

/** Puts a database back to before migration 40 (the Games' event badges): the table goes. */
export function undoGamesBadgesMigration(sql: SqlStorage): void {
  undoDmNotifyMigration(sql);
  sql.exec('DROP TABLE IF EXISTS games_badges');
  sql.exec('DELETE FROM schema_version WHERE version = 40');
}

/** Puts a database back to before migration 38 (the maintenance mark): the table and the index go. */
export function undoMaintenanceMigration(sql: SqlStorage): void {
  undoGamesMigration(sql);
  sql.exec('DROP INDEX IF EXISTS analytics_daily_metric_day');
  sql.exec('DROP TABLE IF EXISTS maintenance');
  sql.exec('DELETE FROM schema_version WHERE version = 38');
}

/** Puts a database back to before migration 37 (fusion points): the column goes. */
export function undoFusionPointsMigration(sql: SqlStorage): void {
  undoMaintenanceMigration(sql);
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('creatures') WHERE name = 'fusion_points'")
    .toArray();
  if (present.length > 0) sql.exec('ALTER TABLE creatures DROP COLUMN fusion_points');
  sql.exec('DELETE FROM schema_version WHERE version = 37');
}

/**
 * Puts a database back to before migration 36 (Workshop conversions): convert jobs are dropped and the
 * Workshop jobs table goes back to the kinds of migration 29.
 */
export function undoWorkshopConvertMigration(sql: SqlStorage): void {
  undoFusionPointsMigration(sql);
  sql.exec("DELETE FROM workshop_jobs WHERE kind = 'convert'");
  sql.exec('ALTER TABLE workshop_jobs RENAME TO workshop_jobs_v4');
  sql.exec(`CREATE TABLE workshop_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    creature_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('craft', 'improve', 'enchant', 'supply', 'dismantle')),
    gear_id TEXT,
    input_json TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    claimed_at INTEGER,
    result_json TEXT,
    work_minutes INTEGER NOT NULL DEFAULT 0 CHECK (work_minutes >= 0)
  )`);
  sql.exec(`INSERT INTO workshop_jobs
      (id, user_id, creature_id, kind, gear_id, input_json, started_at, ends_at, claimed_at, result_json, work_minutes)
    SELECT id, user_id, creature_id, kind, gear_id, input_json, started_at, ends_at, claimed_at, result_json, work_minutes
    FROM workshop_jobs_v4 ORDER BY rowid`);
  sql.exec('DROP TABLE workshop_jobs_v4');
  sql.exec(
    'CREATE UNIQUE INDEX workshop_jobs_creature_open ON workshop_jobs(creature_id) WHERE claimed_at IS NULL',
  );
  sql.exec(
    'CREATE UNIQUE INDEX workshop_jobs_gear_open ON workshop_jobs(gear_id) WHERE claimed_at IS NULL AND gear_id IS NOT NULL',
  );
  sql.exec('CREATE INDEX workshop_jobs_user ON workshop_jobs(user_id, claimed_at)');
  sql.exec('DELETE FROM schema_version WHERE version = 36');
}

/** Puts a database back to before migration 35 (lounging with company). */
export function undoLoungeCompanyMigration(sql: SqlStorage): void {
  undoWorkshopConvertMigration(sql);
  sql.exec('DROP TABLE IF EXISTS lounge_company');
  sql.exec('DROP TABLE IF EXISTS lounge_rest');
  sql.exec('DELETE FROM schema_version WHERE version = 35');
}

/** Puts a database back to before migration 33 (the lounge message). */
export function undoLoungeMessageMigration(sql: SqlStorage): void {
  undoDungeonPathsMigration(sql);
  sql.exec('DROP TABLE IF EXISTS lounge_instances');
  sql.exec('DROP TABLE IF EXISTS lounge_message');
  sql.exec('DELETE FROM schema_version WHERE version = 33');
}

/** Puts a database back to before migration 32 (who placed each raid creature). */
export function undoPlacedByMigration(sql: SqlStorage): void {
  undoLoungeMessageMigration(sql);
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('raid_placements') WHERE name = 'placed_by'")
    .toArray();
  if (present.length > 0) sql.exec('ALTER TABLE raid_placements DROP COLUMN placed_by');
  sql.exec('DELETE FROM schema_version WHERE version = 32');
}

/**
 * Puts a database back to before migration 31 (Boons and Omens): the weather table goes and trips lose
 * the weather stored with them.
 */
export function undoWeatherMigration(sql: SqlStorage): void {
  undoPlacedByMigration(sql);
  sql.exec('DROP TABLE IF EXISTS weather_days');
  // A test may already have dropped a table (the version 3 test does): only what is there goes.
  const present = sql
    .exec("SELECT 1 FROM pragma_table_info('expeditions') WHERE name = 'weather_json'")
    .toArray();
  if (present.length > 0) sql.exec('ALTER TABLE expeditions DROP COLUMN weather_json');
  sql.exec('DELETE FROM schema_version WHERE version = 31');
}

/**
 * Puts a database back to before migration 30 (creature experience and ribbons, the trip treat and the
 * pity counters): the added columns go.
 */
export function undoCreaturesBMigration(sql: SqlStorage): void {
  undoWeatherMigration(sql);
  // A test may already have dropped a table (the version 3 test does): only what is there goes.
  const drop = (table: string, column: string): void => {
    const present = sql
      .exec(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = '${column}'`)
      .toArray();
    if (present.length > 0) sql.exec(`ALTER TABLE ${table} DROP COLUMN ${column}`);
  };
  drop('creatures', 'exp');
  drop('creatures', 'ribbons');
  drop('expeditions', 'treat');
  drop('player_progress', 'pity_new');
  drop('player_progress', 'pity_creature');
  sql.exec('DELETE FROM schema_version WHERE version = 30');
}

/**
 * Puts a database back to before migration 29 (the crafting loop): the Workshop jobs table goes back to
 * its old kinds (dismantle jobs are dropped) and loses `work_minutes`.
 */
export function undoWorkshopV2Migration(sql: SqlStorage): void {
  undoCreaturesBMigration(sql);
  sql.exec("DELETE FROM workshop_jobs WHERE kind = 'dismantle'");
  sql.exec('ALTER TABLE workshop_jobs RENAME TO workshop_jobs_v3');
  sql.exec(`CREATE TABLE workshop_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    creature_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('craft', 'improve', 'enchant', 'supply')),
    gear_id TEXT,
    input_json TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    claimed_at INTEGER,
    result_json TEXT
  )`);
  sql.exec(`INSERT INTO workshop_jobs
      (id, user_id, creature_id, kind, gear_id, input_json, started_at, ends_at, claimed_at, result_json)
    SELECT id, user_id, creature_id, kind, gear_id, input_json, started_at, ends_at, claimed_at, result_json
    FROM workshop_jobs_v3 ORDER BY rowid`);
  sql.exec('DROP TABLE workshop_jobs_v3');
  sql.exec(
    'CREATE UNIQUE INDEX workshop_jobs_creature_open ON workshop_jobs(creature_id) WHERE claimed_at IS NULL',
  );
  sql.exec(
    'CREATE UNIQUE INDEX workshop_jobs_gear_open ON workshop_jobs(gear_id) WHERE claimed_at IS NULL AND gear_id IS NOT NULL',
  );
  sql.exec('CREATE INDEX workshop_jobs_user ON workshop_jobs(user_id, claimed_at)');
  sql.exec('DELETE FROM schema_version WHERE version = 29');
}

/**
 * Puts a database back to before migration 28 (talents and the duplicate choice): the Talent Book and the
 * pending duplicates go, `creatures` gets its one-creature-per-line constraint back (a second creature of
 * a line is dropped, which a database from before the migration never had) and so does the Festival
 * grants' old outcome check.
 */
export function undoCreaturesAMigration(sql: SqlStorage): void {
  undoWorkshopV2Migration(sql);
  sql.exec('DROP TABLE IF EXISTS creature_talents');
  sql.exec('DROP TABLE IF EXISTS pending_catches');
  sql.exec('DROP INDEX IF EXISTS creatures_user');
  const columns = sql
    .exec<{ name: string }>("SELECT name FROM pragma_table_info('creatures')")
    .toArray()
    .map((r) => r.name);
  if (columns.includes('line_slot')) {
    sql.exec(`CREATE TABLE creatures_old (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      line TEXT NOT NULL,
      species TEXT NOT NULL,
      level INTEGER NOT NULL CHECK (level >= 1),
      fusion_count INTEGER NOT NULL DEFAULT 0 CHECK (fusion_count BETWEEN 0 AND 5),
      shiny INTEGER NOT NULL DEFAULT 0,
      nickname TEXT,
      away_expedition_id TEXT,
      origin TEXT NOT NULL,
      caught_at INTEGER NOT NULL,
      quirk_id TEXT,
      UNIQUE (user_id, line)
    )`);
    sql.exec(`INSERT INTO creatures_old
      (id, user_id, line, species, level, fusion_count, shiny, nickname, away_expedition_id, origin, caught_at, quirk_id)
      SELECT id, user_id, line, species, level, fusion_count, shiny, nickname, away_expedition_id, origin, caught_at, quirk_id
      FROM creatures WHERE line_slot = 1 ORDER BY rowid`);
    sql.exec('DROP TABLE creatures');
    sql.exec('ALTER TABLE creatures_old RENAME TO creatures');
  }
  const hasTalentJson = sql
    .exec("SELECT 1 FROM pragma_table_info('raid_festival_grants') WHERE name = 'talent_json'")
    .toArray();
  if (hasTalentJson.length > 0) {
    sql.exec(`CREATE TABLE raid_festival_grants_old (
      week_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      species TEXT NOT NULL,
      outcome TEXT NOT NULL CHECK (outcome IN ('new', 'fused', 'converted')),
      fusion_count INTEGER,
      bait INTEGER,
      first_on_server INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (week_id, user_id)
    )`);
    sql.exec(`INSERT INTO raid_festival_grants_old
      SELECT week_id, user_id, species,
             CASE outcome WHEN 'duplicate' THEN 'fused' ELSE outcome END,
             fusion_count, bait, first_on_server, created_at
      FROM raid_festival_grants`);
    sql.exec('DROP TABLE raid_festival_grants');
    sql.exec('ALTER TABLE raid_festival_grants_old RENAME TO raid_festival_grants');
  }
  sql.exec('DELETE FROM schema_version WHERE version = 28');
}

/**
 * Puts a database back to before migration 27 (gear v2): the new item table goes, the first version's
 * comes back (empty), and the blueprint marks and the conversion list go.
 */
export function undoGearV2Migration(sql: SqlStorage): void {
  undoCreaturesAMigration(sql);
  sql.exec('DROP TABLE IF EXISTS gear_conversion');
  sql.exec('DROP TABLE IF EXISTS gear_legacy');
  sql.exec('DROP TABLE IF EXISTS gear_items');
  sql.exec(`CREATE TABLE gear_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    base_id TEXT NOT NULL,
    rarity TEXT NOT NULL CHECK (rarity IN ('common', 'rare', 'epic', 'festival')),
    level INTEGER NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 5),
    rolls_json TEXT NOT NULL,
    enchant_id TEXT,
    equipped_on TEXT UNIQUE,
    source TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`);
  sql.exec('CREATE INDEX gear_items_user ON gear_items(user_id, created_at)');
  const hasMarks = sql
    .exec("SELECT 1 FROM pragma_table_info('blueprints') WHERE name = 'marks'")
    .toArray();
  if (hasMarks.length > 0) sql.exec('ALTER TABLE blueprints DROP COLUMN marks');
  sql.exec('DELETE FROM schema_version WHERE version = 27');
}

/** Puts a database back to before migration 26 (the saved dungeon team draft). */
export function undoDungeonDraftMigration(sql: SqlStorage): void {
  undoGearV2Migration(sql);
  sql.exec('DROP TABLE IF EXISTS dungeon_drafts');
  sql.exec('DELETE FROM schema_version WHERE version = 26');
}

/** Puts a database back to before migration 25 (the daily Bait allowance). */
export function undoAllowanceMigration(sql: SqlStorage): void {
  undoDungeonDraftMigration(sql);
  sql.exec('DROP TABLE IF EXISTS daily_allowance');
  sql.exec('DELETE FROM schema_version WHERE version = 25');
}

/** Puts a database back to before migration 24 (the raid difficulty version of a week). */
export function undoDifficultyMigration(sql: SqlStorage): void {
  undoAllowanceMigration(sql);
  const has = sql
    .exec("SELECT 1 FROM pragma_table_info('raid_weeks') WHERE name = 'difficulty_version'")
    .toArray();
  if (has.length > 0) sql.exec('ALTER TABLE raid_weeks DROP COLUMN difficulty_version');
  sql.exec('DELETE FROM schema_version WHERE version = 24');
}

/** Puts a database back to before migration 23 (the living room's chosen spot). */
export function undoLoungeSpotMigration(sql: SqlStorage): void {
  undoDifficultyMigration(sql);
  // Tests that rebuild an older schema may have dropped the table or a column already.
  const columns = sql
    .exec<{ name: string }>("SELECT name FROM pragma_table_info('players')")
    .toArray()
    .map((r) => r.name);
  if (columns.includes('lounge_spot')) sql.exec('ALTER TABLE players DROP COLUMN lounge_spot');
  if (columns.includes('lounge_spot_at'))
    sql.exec('ALTER TABLE players DROP COLUMN lounge_spot_at');
  sql.exec('DELETE FROM schema_version WHERE version = 23');
}

/** Puts a database back to before migration 22 (the raid board repair has no schema to undo). */
export function undoPlacementCapMigration(sql: SqlStorage): void {
  undoLoungeSpotMigration(sql);
  sql.exec('DELETE FROM schema_version WHERE version = 22');
}

/** Puts a database back to before migration 21 (the living room's lounger). */
export function undoLoungerMigration(sql: SqlStorage): void {
  undoPlacementCapMigration(sql);
  // Tests that rebuild an older schema may have dropped the table already.
  const hasColumn = sql
    .exec("SELECT 1 FROM pragma_table_info('players') WHERE name = 'lounger_id'")
    .toArray();
  if (hasColumn.length > 0) sql.exec('ALTER TABLE players DROP COLUMN lounger_id');
  sql.exec('DELETE FROM schema_version WHERE version = 21');
}

/** Puts a database back to before migration 20 (the daily analytics rollups). */
export function undoRollupMigration(sql: SqlStorage): void {
  undoLoungerMigration(sql);
  sql.exec('DROP TABLE IF EXISTS analytics_daily');
  sql.exec('DELETE FROM schema_version WHERE version = 20');
}

/** Tables created by migration 18 (the daily dungeon). */
export const DUNGEON_TABLES = [
  'dungeon_runs',
  'dungeon_progress',
  'dungeon_days',
  'dungeon_steps',
] as const;

/** Puts a database back to before migration 18 (the daily dungeon). */
export function undoDungeonMigration(sql: SqlStorage): void {
  for (const table of DUNGEON_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec('DELETE FROM schema_version WHERE version = 18');
}

/** Tables created by migration 19 (expeditions v2). */
export const EXPEDITION_TABLES = [
  'explorer_progress',
  'familiarity',
  'journal',
  'account_stats',
  'places_visited',
  'supplies',
  'expedition_offers',
] as const;

/**
 * Puts a database back to before migration 19 (expeditions v2): its tables go and `expeditions` gets its
 * old shape back (cancelled trips are dropped, the new columns lost). `workshop_jobs` is rebuilt by the
 * gear undo below. Only version 19 is removed; version 18 (the daily dungeon) stays, see
 * `undoDungeonMigration`.
 */
export function undoExpeditionsMigration(sql: SqlStorage): void {
  undoRollupMigration(sql);
  for (const table of EXPEDITION_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  // A test that rebuilds a much older schema may have dropped the table already.
  const hasTable = sql
    .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'expeditions'")
    .toArray();
  if (hasTable.length === 0) {
    sql.exec('DELETE FROM schema_version WHERE version = 19');
    return;
  }
  sql.exec(`CREATE TABLE expeditions_v1 (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    creature_id TEXT NOT NULL,
    duration TEXT NOT NULL,
    supplies TEXT NOT NULL,
    rolls INTEGER NOT NULL,
    cost INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'claimed')),
    claimed_at INTEGER,
    result TEXT
  )`);
  sql.exec(`INSERT INTO expeditions_v1
      (id, user_id, creature_id, duration, supplies, rolls, cost, started_at, ends_at, status, claimed_at, result)
    SELECT id, user_id, creature_id, duration, supplies, rolls, cost, started_at, ends_at, status, claimed_at, result
    FROM expeditions WHERE status != 'cancelled' ORDER BY rowid`);
  sql.exec('DROP TABLE expeditions');
  sql.exec('ALTER TABLE expeditions_v1 RENAME TO expeditions');
  sql.exec('CREATE INDEX expeditions_user_status ON expeditions(user_id, status)');
  sql.exec('DELETE FROM schema_version WHERE version = 19');
}

/** Puts a database back to before migration 17 (gear and crafting). */
export function undoGearMigration(sql: SqlStorage): void {
  undoExpeditionsMigration(sql);
  undoDungeonMigration(sql);
  for (const table of GEAR_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec('DELETE FROM schema_version WHERE version = 17');
}

/** Tables created by migration 16 (the analytics event log). */
export const ANALYTICS_TABLES = ['analytics_events', 'analytics_seen', 'analytics_once'] as const;

/** Puts a database back to before migration 16 (the analytics event log). */
export function undoAnalyticsMigration(sql: SqlStorage): void {
  undoGearMigration(sql);
  for (const table of ANALYTICS_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec('DELETE FROM schema_version WHERE version = 16');
}

/** Puts a database back to before migration 15 (content-paced live rounds). */
export function undoPacingMigration(sql: SqlStorage): void {
  undoAnalyticsMigration(sql);
  // Tests that rebuild an older schema may have dropped the table already.
  const hasColumn = sql
    .exec("SELECT 1 FROM pragma_table_info('raid_live') WHERE name = 'pacing'")
    .toArray();
  if (hasColumn.length > 0) sql.exec('ALTER TABLE raid_live DROP COLUMN pacing');
  sql.exec('DELETE FROM schema_version WHERE version = 15');
}

/** Puts a database back to before migration 13 (the creature quirk). */
export function undoQuirkMigration(sql: SqlStorage): void {
  undoAutofireMigration(sql);
  // Tests that rebuild an older schema may have dropped the table already.
  const hasColumn = sql
    .exec("SELECT 1 FROM pragma_table_info('creatures') WHERE name = 'quirk_id'")
    .toArray();
  if (hasColumn.length > 0) sql.exec('ALTER TABLE creatures DROP COLUMN quirk_id');
  sql.exec('DELETE FROM schema_version WHERE version = 13');
}

/** Columns migration 12 added to `raid_weeks`. */
export const PROGRESSION_WEEK_COLUMNS = [
  'rank',
  'effective_rank',
  'festival',
  'season_index',
  'festival_species',
  'ladder_at',
  'ladder_won',
  'rank_after',
] as const;

/**
 * Puts a database back to before migration 12 (the Boss Rank ladder). The wider `server_firsts`
 * check stays, as with migration 8 (a migration only ever widens it).
 */
export function undoProgressionMigration(sql: SqlStorage): void {
  undoQuirkMigration(sql);
  for (const column of PROGRESSION_WEEK_COLUMNS) {
    sql.exec(`ALTER TABLE raid_weeks DROP COLUMN ${column}`);
  }
  sql.exec('DROP TABLE IF EXISTS raid_ladder');
  sql.exec('DROP TABLE IF EXISTS raid_festival_grants');
  sql.exec('DELETE FROM schema_version WHERE version = 12');
}

/** Puts a database back to before migration 11 (the pinned announcement channel). */
export function undoChannelPinMigration(sql: SqlStorage): void {
  undoProgressionMigration(sql);
  sql.exec('ALTER TABLE guild_meta DROP COLUMN announce_channel_pinned');
  sql.exec('ALTER TABLE sessions DROP COLUMN channel_id');
  sql.exec('DELETE FROM schema_version WHERE version = 11');
}

/** Tables created by migration 10 (the live finale). */
export const LIVE_TABLES = ['raid_abilities', 'raid_live', 'raid_reveal_seen'] as const;

/** Puts a database back to before migration 10 (the live finale). */
export function undoLiveMigration(sql: SqlStorage): void {
  undoChannelPinMigration(sql);
  for (const table of LIVE_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec('DELETE FROM schema_version WHERE version = 10');
}

/** Tables created by migration 8 (the weekly raid). */
export const RAID_TABLES = [
  'raid_weeks',
  'raid_parties',
  'raid_party_members',
  'raid_opt_outs',
  'raid_teams',
  'raid_placements',
  'raid_results',
  'raid_events',
  'jackpot_pity',
] as const;

/** Puts a database back to before migration 9 (the announcement channel and the post queue). */
export function undoDiscordPostsMigration(sql: SqlStorage): void {
  undoLiveMigration(sql);
  sql.exec('DROP TABLE IF EXISTS discord_posts');
  sql.exec('ALTER TABLE guild_meta DROP COLUMN announce_channel_id');
  sql.exec('DELETE FROM schema_version WHERE version = 9');
}

/**
 * Puts a database back to before migration 7 (reserved), 8 (the raid), 9 (Discord posts) and 10
 * (the live finale), for
 * tests that replay older migrations. The wider `server_firsts` check stays: migration 8 recreates
 * that table with its rows anyway.
 */
export function undoRaidMigration(sql: SqlStorage): void {
  undoDiscordPostsMigration(sql);
  for (const table of RAID_TABLES) sql.exec(`DROP TABLE IF EXISTS ${table}`);
  sql.exec('DELETE FROM schema_version WHERE version IN (7, 8)');
}
