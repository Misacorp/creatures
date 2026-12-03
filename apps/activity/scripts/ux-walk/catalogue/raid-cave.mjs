/**
 * The Arena (the raid) and the Cave (the daily dungeon) on combat v2 (owner: combat).
 *
 * The real game answers for the Arena and the Cave from the v2 fixtures (`v2-raid-*`, `v2-live`, `v2-dungeon-*`) with the creatures
 * of `v2-state`; the walker's default fixtures are v1-shaped and show the old Arena and Cave. A state the fixtures cannot reach
 * (a fight mid-way, a result, a drawer open at load, a held moment of a fight) is a workbench entry of the same screen.
 */
/* global structuredClone */
const area = 'raid-cave';
const owner = 'combat';
const clone = (x) => structuredClone(x);

/** Optional parts of a state, passed through when given. */
const extras = (more) => ({
  ...(more.base === undefined ? {} : { base: more.base }),
  ...(more.sizes === undefined ? {} : { sizes: more.sizes }),
  ...(more.settle === undefined ? {} : { settle: more.settle }),
});

// --- The real game ----------------------------------------------------------------------------------------------------

/** The creatures of the v2 fixtures at home, resting; the clock is the fixture's (`now`: another moment of the same week). */
function v2World(game, now) {
  const creatures = game
    .fixture('v2-state')
    .creatures.map((c) => ({ ...c, busy: null, away: false }));
  game.stores.scouts.seats = [];
  game.stores.scouts.ids = creatures.map((c) => c.id);
  game.setState({ creatures, valley: game.valleyBlock(), serverNow: now });
  return creatures;
}

/** The week the Arena answers with: a fixture (changed by `edit`), and the answers of its stats, replay and live fight. */
function raidWorld(game, { raid = 'v2-raid-open', edit, live = false, now } = {}) {
  const view = clone(game.fixture(raid));
  if (now !== undefined) view.serverNow = now;
  if (edit !== undefined) edit(view);
  v2World(game, view.serverNow);
  game.answerOverride.set('/api/raid', () => view);
  game.answerOverride.set('/api/raid/live', () =>
    live ? clone(game.fixture('v2-live')) : game.fixture('live-none'),
  );
  for (const phase of ['stage1', 'stage2', 'finale', 'phase1', 'phase2']) {
    game.answerOverride.set(`/api/raid/stats/${view.weekId}/1/${phase}`, () =>
      game.fixture('v2-stats'),
    );
    game.answerOverride.set(`/api/raid/replay/${view.weekId}/1/${phase}`, () =>
      game.fixture('v2-replay'),
    );
  }
  return view;
}

const FINALE = 1800208800000;

/** Opens the Arena and waits for the raid canvas. */
async function openArena({ page, open, waitFor }) {
  await open('arena', 'Arena');
  await waitFor(page.locator('.rc-scene'));
  await page.waitForTimeout(700);
}

const BOARD = ['.rc-board', '.rc-boss-art'];

/** A state of the Arena in the real game. */
const arena = (state, title, world, more = {}) => ({
  screen: 'raid',
  state,
  title,
  area,
  owner,
  server: (game) => world(game),
  reach: async (tools, game) => {
    await openArena(tools);
    if (more.reach !== undefined) await more.reach(tools, game);
  },
  check: { centred: BOARD, ...more.check },
  ...extras(more),
});

/** The seat at `slot` on the board. */
const seat = ({ page }, slot) => page.locator(`.rc-board button[data-slot="${String(slot)}"]`);
/** A creature of yours in the tray (by its place from the left). */
const trayCreature = ({ page }, n = 0) =>
  page
    .locator(
      '.rc-tray [data-creature], .cave-tray [data-creature], [aria-label^="Your creatures"] [data-creature]',
    )
    .nth(n);
const plate = ({ page }, name) =>
  page.locator('.rc-plate', { hasText: name }).locator('visible=true');

/** A tap that opens the right drawer: on a phone the first tap may show a popover with an Open button instead. */
async function tapOpen(tools, locator) {
  await locator.first().click();
  const drawer = tools.rightPanel.first();
  const shown = await drawer
    .waitFor({ state: 'visible', timeout: 1500 })
    .then(() => true)
    .catch(() => false);
  if (!shown) {
    await tools.page.getByRole('button', { name: 'Open', exact: true }).first().click();
    await tools.waitFor(tools.rightPanel);
  }
  await tools.pause(300);
}

/** A tap that opens the left drawer (a plate). */
async function openLeft(tools, name) {
  await plate(tools, name).first().click();
  await tools.waitFor(tools.leftPanel);
  await tools.pause(300);
}

/**
 * Lifts a creature from the tray and holds it over a seat with the button still down. The runner moves the pointer away before the
 * picture, so that one move is swallowed, and the button is let go when the next page loads.
 */
async function holdOver(tools, creature, target) {
  const { page } = tools;
  const from = await creature.boundingBox();
  const to = await target.boundingBox();
  if (from === null || to === null) throw new Error('no creature or seat to drag between');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y - 40, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await tools.pause(300);
  const move = page.mouse.move.bind(page.mouse);
  page.mouse.move = async () => {
    delete page.mouse.move;
  };
  page.once('framenavigated', () => {
    page.mouse.up().catch(() => undefined);
    delete page.mouse.move;
    void move;
  });
}

const placing = (game) => raidWorld(game);
const fullBoard = (game) =>
  raidWorld(game, {
    edit: (view) => {
      const others = view.party.row.filter((s) => s.creature !== null && !s.creature.mine);
      view.party.row = view.party.row.map((s, i) =>
        s.creature === null ? { ...s, creature: { ...others[i % others.length].creature } } : s,
      );
    },
  });
const emptyBoard = (game) =>
  raidWorld(game, {
    edit: (view) => {
      view.party.row = view.party.row.map((s) =>
        s.creature?.mine === true ? { ...s, creature: null } : s,
      );
      const mine = new Set(view.you.team.creatures.map((c) => c.creatureId));
      view.you.team = { creatures: [] };
      view.v2.creatures = view.v2.creatures.filter((c) => !mine.has(c.creatureId));
    },
  });
const between = (game) => raidWorld(game, { raid: 'v2-raid-stage1' });
const finaleWeek = (game, now, live) => raidWorld(game, { raid: 'v2-raid-stage1', now, live });

// --- The Cave, the real game -------------------------------------------------------------------------------------------

/** The day of the fixture dungeon: the clock and the creatures of `v2-state`; `edit` changes what `/api/dungeon/today` says. */
function caveWorld(game, { edit, act } = {}) {
  const today = clone(game.fixture('v2-dungeon-today'));
  if (edit !== undefined) edit(today);
  v2World(game, today.serverNow);
  game.answerOverride.set('/api/dungeon/today', () => today);
  game.answerOverride.set('/api/dungeon/start', () => clone(game.fixture('v2-dungeon-start')));
  game.answerOverride.set('/api/dungeon/act', () =>
    clone(game.fixture(act ?? 'v2-dungeon-act-fight')),
  );
  return today;
}

/** Before a run: today is open, nothing started, the team stands at the cave mouth. */
const beforeRun = (today) => {
  today.active = null;
  today.canRun = true;
  today.blocked = null;
  today.attemptsToday = 0;
};

/** Opens the Cave and waits for the scene (the mouth before a run, the map in one). */
async function openCave({ page, open, waitFor }) {
  await open('cave', 'Cave');
  // A page the Cave opens by itself (a reason, a choice) covers the scene on a phone, so the scene is only there, not shown.
  await waitFor(page.locator('.cave-scene'), 'attached');
  await page.waitForTimeout(800);
}

/** A state of the Cave in the real game. */
const cave = (state, title, world, more = {}) => ({
  screen: 'cave',
  state,
  title,
  area,
  owner,
  server: (game) => world(game),
  reach: async (tools, game) => {
    await openCave(tools);
    if (more.reach !== undefined) await more.reach(tools, game);
  },
  check: { ...more.check },
  ...extras(more),
});

/** The cave mouth's own button (its figures are buttons too). */
const mouthButton = ({ page }) => page.locator('button[aria-label^="The cave mouth"]').first();

/** A room of the map by its name plate. */
const room = ({ page }, id) => page.locator(`li[data-node="${id}"] button`).first();

// --- The workbench ----------------------------------------------------------------------------------------------------

/** A workbench state of the raid canvas (`RaidCanvas`). */
const canvas = (id, state, title, props = {}, more = {}) => ({
  screen: 'raid',
  state: id,
  title,
  area,
  owner,
  workbench: { entry: 'RaidCanvas', props: { state, ...props } },
  check: { place: false, centred: BOARD, ...more.check },
  ...(more.reach === undefined ? {} : { reach: more.reach }),
  ...extras(more),
});

/** A workbench page of another entry on the raid screen (the fight, the summary, the boss card). */
const raidPage = (id, entry, title, props = {}, more = {}) => ({
  screen: 'raid',
  state: id,
  title,
  area,
  owner,
  workbench: { entry, props },
  check: { place: false, ...more.check },
  ...(more.reach === undefined ? {} : { reach: more.reach }),
  ...extras(more),
});

/** A workbench state of the cave canvas (`CaveCanvas`). */
const caveCanvas = (id, state, title, props = {}, more = {}) => ({
  screen: 'cave',
  state: id,
  title,
  area,
  owner,
  workbench: { entry: 'CaveCanvas', props: { state, ...props } },
  check: { place: false, ...more.check },
  ...(more.reach === undefined ? {} : { reach: more.reach }),
  ...extras(more),
});

/** From a creature's drawer in the raid or the Cave: its page, a step of the same drawer. */
async function openCreaturePage(tools) {
  await tools.rightPanel
    .getByRole('button', { name: /Creature page/ })
    .first()
    .click();
  await tools.waitFor(tools.rightPanel.locator('.creature-page'));
  await tools.pause(300);
}

export const RAID_CAVE = [
  // --- Arena, the real game ---
  arena('placing', 'Arena: placing, three of yours on the board and the tray under it', placing),
  arena('empty-board', 'Arena: none of yours on the board, the others placed', emptyBoard),
  arena('full-board', 'Arena: every seat taken', fullBoard),
  arena('picked-up', 'Arena: a creature lifted from the tray, held over an empty seat', placing, {
    base: 'placing',
    reach: async (tools) => {
      await holdOver(tools, trayCreature(tools, 3), seat(tools, 12));
    },
  }),
  arena('your-creature', 'Arena: your creature on the board open in the right drawer', placing, {
    base: 'placing',
    reach: async (tools) => {
      await tapOpen(tools, seat(tools, 0));
    },
  }),
  arena(
    'creature-page',
    "Arena: your creature's page, the next step of the same drawer (Back returns to the creature)",
    placing,
    {
      base: 'placing',
      reach: async (tools) => {
        await tapOpen(tools, seat(tools, 0));
        await openCreaturePage(tools);
      },
    },
  ),
  arena(
    'their-creature',
    "Arena: another player's creature open (read only, Ask to swap)",
    placing,
    {
      base: 'placing',
      reach: async (tools) => {
        await tapOpen(tools, seat(tools, 3));
      },
    },
  ),
  arena('empty-seat', 'Arena: an empty seat open (pick a creature)', placing, {
    base: 'placing',
    reach: async (tools) => {
      await tapOpen(tools, seat(tools, 12));
    },
  }),
  arena('tray-creature', 'Arena: a tray creature open in the right drawer', placing, {
    base: 'placing',
    reach: async (tools) => {
      await tapOpen(tools, trayCreature(tools, 4));
    },
  }),
  arena('boss-move', 'Arena: a boss move open (what it does, when it comes)', placing, {
    base: 'placing',
    reach: async (tools) => {
      await tapOpen(tools, tools.page.locator('.rc-move'));
    },
  }),
  arena('drawer-weekend', 'Arena: the Weekend drawer (timeline)', placing, {
    base: 'placing',
    reach: (tools) => openLeft(tools, 'Weekend'),
  }),
  arena('drawer-boss', 'Arena: the Boss drawer (rule cards, moves, rank)', placing, {
    base: 'placing',
    reach: (tools) => openLeft(tools, 'Boss'),
  }),
  arena('drawer-players', 'Arena: the Players drawer', placing, {
    base: 'placing',
    reach: (tools) => openLeft(tools, 'Players'),
  }),
  arena(
    'both-drawers',
    'Arena: the left and the right drawer open together (wide windows)',
    placing,
    {
      base: 'placing',
      sizes: ['desktop', 'hd'],
      reach: async (tools) => {
        await tapOpen(tools, seat(tools, 3));
        await openLeft(tools, 'Players');
      },
    },
  ),
  arena(
    'stage-playing',
    'Arena: a stage playing on the scene (live, mid-round)',
    (game) => raidWorld(game, { raid: 'v2-raid-stage1-playing' }),
    { settle: 1500 },
  ),
  arena('between-stages', 'Arena: between stages (carried HP, the result of stage 1)', between),
  arena('stage-result', 'Arena: the stage 1 result card (stats) in the Weekend drawer', between, {
    base: 'between-stages',
    reach: async (tools) => {
      await openLeft(tools, 'Weekend');
      await tools.page
        .getByRole('button', { name: /Stage 1: open the result/ })
        .first()
        .click();
      await tools.pause(600);
    },
  }),
  arena('stage-replay', 'Arena: the replay of stage 1 (Watch)', between, {
    base: 'between-stages',
    settle: 1500,
    reach: async (tools) => {
      await openLeft(tools, 'Weekend');
      await tools.page
        .getByRole('button', { name: /Watch Stage 1/ })
        .first()
        .click();
      await tools.pause(1500);
    },
  }),
  arena(
    'finale-start',
    'Arena: the live finale just started (round 1, your order under the scene)',
    (game) => finaleWeek(game, FINALE + 5 * 1000, true),
    { settle: 1500 },
  ),
  arena(
    'finale-live',
    'Arena: the live finale mid-fight (round 3, low boss HP, Rally waiting)',
    (game) => finaleWeek(game, FINALE + 60 * 1000, true),
    { settle: 1500 },
  ),
  arena('finale-lobby', 'Arena: an hour before the finale (the order under the scene)', (game) =>
    finaleWeek(game, FINALE - 3600 * 1000, false),
  ),

  // --- Cave, the real game ---
  cave(
    'before-run',
    'Cave: before a run, the team at the cave mouth with Enter and the tray under it',
    (game) => caveWorld(game, { edit: beforeRun }),
    { check: { centred: ['.cave-mouth'] } },
  ),
  cave(
    'enter',
    'Cave: the cave mouth open (depth, treats, Enter) in the right drawer',
    (game) => caveWorld(game, { edit: beforeRun }),
    {
      base: 'before-run',
      reach: async (tools) => {
        await tapOpen(tools, mouthButton(tools));
      },
    },
  ),
  cave(
    'team-creature',
    'Cave: a creature of the team open in the right drawer',
    (game) => caveWorld(game, { edit: beforeRun }),
    {
      base: 'before-run',
      reach: async (tools) => {
        await tapOpen(tools, tools.page.locator('.cave-place button.cave-creature').first());
      },
    },
  ),
  cave(
    'creature-page',
    "Cave: a team creature's page, the next step of the same drawer (Back returns to the creature)",
    (game) => caveWorld(game, { edit: beforeRun }),
    {
      base: 'before-run',
      reach: async (tools) => {
        await tapOpen(tools, tools.page.locator('.cave-place button.cave-creature').first());
        await openCreaturePage(tools);
      },
    },
  ),
  cave(
    'team-drag',
    'Cave: a creature lifted from the tray, held over the cave mouth',
    (game) => caveWorld(game, { edit: beforeRun }),
    {
      base: 'before-run',
      reach: async (tools) => {
        await holdOver(tools, trayCreature(tools, 2), mouthButton(tools));
      },
    },
  ),
  cave(
    'map',
    "Cave: today's map mid-run, the team at the entrance choosing the next room",
    (game) => caveWorld(game),
    { check: { centred: ['.cave-map'] } },
  ),
  cave('room', 'Cave: a room open in the right drawer (the foe, Go)', (game) => caveWorld(game), {
    base: 'map',
    reach: async (tools) => {
      await tapOpen(tools, room(tools, 'f0l0'));
    },
  }),
  cave(
    'fight',
    'Cave: a room fight starting (the FIGHT banner over the scene)',
    (game) => caveWorld(game),
    {
      settle: 200,
      reach: async (tools) => {
        await tapOpen(tools, room(tools, 'f0l0'));
        await tools.page.getByRole('button', { name: /^Go/ }).first().click();
        await tools.waitFor(tools.page.getByText('FIGHT', { exact: true }));
        await tools.pause(300);
      },
    },
  ),
  cave('done', 'Cave: done for today (quiet)', (game) =>
    caveWorld(game, {
      edit: (t) => {
        t.active = null;
        t.attemptsToday = 2;
        t.canRun = false;
        t.blocked = 'already_run';
      },
    }),
  ),
  cave(
    'done-scene',
    'Cave: done for today, the reason closed (the scene alone)',
    (game) =>
      caveWorld(game, {
        edit: (t) => {
          t.active = null;
          t.attemptsToday = 2;
          t.canRun = false;
          t.blocked = 'already_run';
        },
      }),
    {
      base: 'done',
      reach: async (tools) => {
        await tools.page
          .getByRole('button', { name: /^(Close|Back)/ })
          .first()
          .click();
        await tools.pause(500);
      },
    },
  ),
  cave(
    'full-bag',
    'Cave: the full-bag note before a run',
    (game) => {
      caveWorld(game, { edit: beforeRun });
      game.answerOverride.set('/api/gear', () => {
        const gear = game.fixture('gear-state');
        return { ...gear, inventory: { ...gear.inventory, used: gear.inventory.cap, reserved: 0 } };
      });
    },
    {
      base: 'enter',
      reach: async (tools) => {
        await tapOpen(tools, mouthButton(tools));
        await tools.waitFor(tools.page.locator('.bag-full-note'));
      },
    },
  ),

  // --- Arena, the workbench ---
  canvas(
    'none',
    'no raid',
    'Arena: no raid this week (the boss alone)',
    {},
    { check: { centred: ['.rc-boss-art'] } },
  ),
  canvas(
    'before-weekend',
    'before the weekend',
    'Arena: before the weekend (nothing of yours placed yet)',
  ),
  canvas(
    'swap-request',
    'placing',
    'Arena: a swap request waiting (the now line and the open request)',
    { open: 'a swap request' },
  ),
  canvas('partner-setter', 'placing', 'Arena: a setter touched, its reaction partners lit', {
    touch: 'a setter',
  }),
  canvas('partner-payoff', 'placing', 'Arena: a payoff touched, its reaction partners lit', {
    touch: 'a payoff',
  }),
  canvas('partner-both', 'placing', 'Arena: a creature that sets and cashes marks touched', {
    touch: 'a creature that does both',
  }),
  canvas(
    'popover-first',
    'placing',
    'Arena: a seat tap shows a popover first',
    { creatureTap: 'popover-first' },
    {
      reach: async (tools) => {
        await seat(tools, 3).click();
        await tools.pause(500);
      },
    },
  ),
  canvas('finale-order', 'finale lobby', 'Arena: the finale order open in the drawer', {
    open: 'finale order',
  }),
  canvas(
    'log',
    'stage playing',
    'Arena: the Log drawer while a stage plays',
    { open: 'log' },
    { settle: 1500 },
  ),
  canvas(
    'after-finale',
    'after the finale',
    'Arena: after the finale, the reveal card over the scene',
    {},
    { sizes: ['desktop', 'hd'] },
  ),
  canvas('boss-fell', 'boss fell early', 'Arena: the boss fell in stage 2 (no finale)'),

  // --- Fight and results, the workbench ---
  raidPage('fight-start', 'StageV2', 'Fight: the first beat, boss and board before any hit', {
    moment: 'start',
    slot: 4,
    players: 5,
    party: 'mixed',
  }),
  raidPage(
    'fight-announced',
    'StageV2',
    'Fight: marks on the boss and a move announced on the creatures it will hit',
    { moment: 'marks and an announced move' },
  ),
  raidPage(
    'fight-guard-save',
    'StageV2',
    'Fight: a Guard save (the shield on the covered creature)',
    { slot: 4, players: 5, party: 'mixed', moment: 'a Guard save' },
  ),
  raidPage('fight-reaction', 'StageV2', 'Fight: a reaction cashed (its name over the boss)', {
    slot: 4,
    players: 5,
    party: 'mixed',
    moment: 'a reaction is cashed',
  }),
  raidPage('fight-knockout', 'StageV2', 'Fight: a knock-out (greyed creature)', {
    slot: 5,
    moment: 'a knock-out',
  }),
  raidPage('fight-end', 'StageV2', 'Fight: the end of stage 1 (low boss HP)', {
    moment: 'the end',
  }),
  raidPage(
    'fight-playing',
    'StageV2',
    'Fight: stage 1 playing by itself',
    { view: 'replay', slot: 4, players: 5, party: 'mixed' },
    { settle: 3000 },
  ),
  raidPage('live-round3', 'StageV2', 'Live finale: round 3 with Rally waiting', {
    view: 'live',
    slot: 4,
    stage: 3,
    round: 3,
  }),
  raidPage('live-shield-wall', 'StageV2', 'Live finale: Shield Wall with the row picker', {
    view: 'live',
    slot: 4,
    stage: 3,
    round: 2,
    ability: 'shield-wall',
  }),
  raidPage('live-over', 'StageV2', 'Live finale: the fight is over (round 8)', {
    view: 'live',
    slot: 4,
    stage: 3,
    round: 8,
  }),
  raidPage('results-list', 'StageV2', 'Results list: the stages played, Stage 1 open', {
    view: 'results',
    slot: 4,
    stage: 3,
    open: 1,
  }),
  raidPage('summary-win', 'RaidSummaryCard', 'Finale summary: cleared, 11 players', {
    sample: 'Finale cleared, 11 players',
  }),
  raidPage('summary-loss', 'RaidSummaryCard', 'Finale summary: not cleared, 11 players', {
    sample: 'Finale not cleared, 11 players',
  }),
  raidPage('summary-wiped', 'RaidSummaryCard', 'Finale summary: wiped, 3 players', {
    sample: 'Finale wiped, 3 players',
  }),

  // --- Cave, the workbench ---
  caveCanvas(
    'mystery-room',
    'mystery room',
    'Cave: a mystery room open (the event and its choices)',
  ),
  caveCanvas(
    'fight-mid',
    'a fight',
    'Cave: a room fight mid-way in the scene (the foe and the team)',
    { drawers: 'closed' },
    { settle: 6000 },
  ),
  caveCanvas('camp', 'camp', 'Cave: the camp open (rest, swap, keepsakes)'),
  caveCanvas('pack-drawer', 'pack drawer', 'Cave: the Pack drawer on the left'),
  caveCanvas('way-down', 'way down', 'Cave: the way down open (the floor boss fell, descend)'),
  caveCanvas(
    'undercroft',
    'undercroft',
    'Cave: the Undercroft band below the floor boss',
    { drawers: 'closed' },
    { settle: 1500 },
  ),
  caveCanvas('result', 'result', 'Cave: the run ended, the result in the drawer'),
  caveCanvas(
    'result-scene',
    'result',
    'Cave: the run ended, the scene alone',
    { drawers: 'closed' },
    { base: 'result' },
  ),
  caveCanvas('blocked', 'blocked', 'Cave: not today (the reason in the drawer)'),
  caveCanvas('retry', 'retry', 'Cave: the first-day retry card'),
  caveCanvas('loading', 'loading', 'Cave: loading (the rock and now line before today has loaded)'),
  caveCanvas(
    'partner-setter',
    'before a run',
    'Cave: a setter touched, its reaction partners lit',
    { drawers: 'closed', touch: 'a setter' },
    { base: 'before-run' },
  ),
];
