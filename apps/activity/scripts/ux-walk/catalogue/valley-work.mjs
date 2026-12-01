/**
 * The valley's working places as they will ship: the Forge, the Signpost, the Market and the Paddock, each at rest and with every
 * drawer and step a player can reach (owner: valley). The setups and the clicks follow the valley e2e's scenarios
 * (`scripts/e2e-valley.mjs`); here they are data.
 */
/* global document */

const area = 'valley';
const owner = 'valley';

// --- The server's side ----------------------------------------------------------------------------------------------------

/** The commons' places with a few open or built (the e2e's `commonsScene`), for a state that wants project boards. */
function commonsScene(game, overrides = {}) {
  const commons = game.stores.commonsState;
  commons.on = true;
  commons.hearthBp = 10000;
  commons.communal = {};
  commons.sockets = {
    forge: [null, 'Mia', null, null, 'Ada'],
    signpost: [null, null, null, null, null],
  };
  commons.places = {
    bonfire: {
      level: 1,
      state: 'open',
      size: 400,
      have: { acorns: 60, scrap: 100, shards: 4 },
      given: 60,
    },
    forge: {
      level: 2,
      state: 'open',
      size: 800,
      have: { acorns: 140, scrap: 260, shards: 20 },
      given: 30,
      plaque: ['Ada', 'Mia', 'Tobias'],
      keepsakes: 1,
    },
    signpost: {
      level: 2,
      state: 'open',
      size: 900,
      have: { acorns: 120, scrap: 200, shards: 20 },
      plaque: ['Ada', 'Mia', 'Tobias', 'You'],
      keepsakes: 1,
    },
    paddock: { level: 1, state: 'open', size: 600, have: { acorns: 180, scrap: 360, shards: 45 } },
    school: { level: 1, state: 'waiting' },
    market: { level: 2, state: 'done', plaque: ['Ada'] },
    ...overrides,
  };
}

const ANVIL_ORDER = { id: 'order-1', blueprintId: 'kelp-cap', count: 2, reach: 'none' };

/**
 * One world for a state. Every option is plain data or a function of the creatures:
 * `seats`, `anvils`, `crowd`, `crate`, `waitShard`, `commons` (overrides of `commonsScene`, `true` for none), `helpers`
 * (place -> creature index), `market` (`{ built, broker }`), `bait`, `pending` (a creature list from a fixture), `state` (extra state).
 */
function world(game, o = {}) {
  const { stores, baseState } = game;
  const given = (v) => (typeof v === 'function' ? v(creatures) : v);
  let creatures = baseState.creatures.map((c) => ({ ...c, busy: null, away: false }));
  let extra = {};
  if (o.fixture !== undefined) {
    const waiting = game.fixture(o.fixture);
    creatures = waiting.creatures.map((c) => ({
      ...c,
      busy: null,
      away: false,
      level: 15,
      ...(c.evolution === undefined ? {} : { evolution: { ...c.evolution, available: true } }),
    }));
    extra = { pending: waiting.pending };
  }
  stores.scouts.seats = given(o.seats) ?? [];
  stores.scouts.owned = [];
  stores.scouts.ids = creatures.map((c) => c.id);
  stores.forgeState.anvils = given(o.anvils) ?? [];
  stores.forgeState.crowd = o.crowd ?? [];
  stores.forgeState.crate = o.crate ?? [];
  stores.forgeState.waitShard = o.waitShard ?? null;
  if (o.commons !== undefined && o.commons !== false) {
    commonsScene(game, o.commons === true ? {} : o.commons);
    for (const [place, index] of Object.entries(o.helpers ?? {}))
      stores.commonsState.communal[place] = creatures[index].id;
  }
  if (o.market !== undefined) {
    stores.marketState.on = true;
    stores.marketState.built = o.market.built === true;
    stores.marketState.creatureId =
      o.market.broker === undefined ? null : creatures[o.market.broker].id;
  }
  game.setState({
    creatures,
    ...(o.bait === true ? { balances: { ...baseState.balances, bait: 1000 } } : {}),
    ...extra,
    ...(o.state ?? {}),
    valley: o.valley === undefined ? game.valleyBlock() : o.valley(game.valleyBlock()),
  });
  return creatures;
}

// --- Worlds ------------------------------------------------------------------------------------------------------------------

/** Another player's smith at work, for the workshop's background. */
const CROWD = [
  {
    owner: 'Bea',
    creature: { id: 'far-1', species: 'splashet', shiny: false, level: 5, name: 'Dot' },
    working: true,
  },
];
const twoAnvils = (cs) => [
  { id: 'anvil-1', creatureId: cs[0].id, kit: null, orders: [ANVIL_ORDER] },
  {
    id: 'anvil-2',
    creatureId: cs[1].id,
    kit: null,
    orders: [{ id: 'order-2', blueprintId: 'kelp-cap', count: 3, reach: 'rare' }],
  },
];
const FORGE = {
  empty: (game) => world(game, { commons: true, bait: true, crowd: CROWD }),
  oneAnvil: (game) =>
    world(game, {
      commons: true,
      bait: true,
      crowd: CROWD,
      anvils: [{ id: 'anvil-1', creatureId: null, kit: null, orders: [] }],
    }),
  full: (game) =>
    world(game, {
      commons: true,
      bait: true,
      crowd: CROWD,
      crate: ['rare', 'rare', 'epic'],
      anvils: twoAnvils,
    }),
  building: (game) =>
    world(game, {
      commons: { forge: { level: 2, state: 'building', buildDays: 2, plaque: ['Ada', 'Mia'] } },
      bait: true,
      anvils: twoAnvils,
    }),
  waiting: (game, built) => {
    world(game, {
      commons: built
        ? { market: { level: 2, state: 'done', plaque: ['Ada', 'You'], keepsakes: 1 } }
        : {
            market: {
              level: 1,
              state: 'open',
              size: 700,
              have: { acorns: 150, scrap: 300, shards: 0 },
              given: 40,
            },
          },
      market: { built },
      bait: true,
      waitShard: 'grove',
      anvils: (cs) => [
        { id: 'anvil-1', creatureId: cs[1].id, kit: null, orders: [{ ...ANVIL_ORDER }] },
      ],
    });
  },
};

/** The full world with the valley's bag at its cap (the Forge reads the bag's count from the valley block). */
const FULL_BAG = (game) =>
  world(game, {
    commons: true,
    bait: true,
    crowd: CROWD,
    crate: ['rare', 'rare', 'epic'],
    anvils: twoAnvils,
    valley: (block) => ({ ...block, forge: { ...block.forge, bag: { count: 200, cap: 200 } } }),
  });

const SEATS = (hours1, hours2) => (cs) => [
  { id: 'seat-1', destination: 'ember-caves', creatureId: cs[1].id, hours: hours1 },
  { id: 'seat-2', destination: 'tidepools', creatureId: cs[2].id, hours: hours2 },
];
const SIGNPOST = {
  empty: (game) => world(game, { commons: true, bait: true }),
  oneSeat: (game) =>
    world(game, {
      commons: true,
      bait: true,
      seats: [{ id: 'seat-1', destination: 'tidepools', creatureId: null, hours: 0 }],
    }),
  seats: (game) => world(game, { commons: true, bait: true, seats: SEATS(30, 50) }),
  fullPack: (game) => world(game, { commons: true, bait: true, seats: SEATS(80, 30) }),
  board: (game) => world(game, { commons: true, bait: true, seats: SEATS(30, 50) }),
  helper: (game) =>
    world(game, { commons: true, bait: true, seats: SEATS(30, 50), helpers: { signpost: 0 } }),
};

const MARKET = {
  notOpen: (game) =>
    world(game, {
      commons: {
        forge: { level: 1, state: 'waiting' },
        signpost: { level: 1, state: 'waiting' },
        paddock: { level: 1, state: 'waiting' },
        market: { level: 1, state: 'waiting' },
      },
      market: { built: false },
    }),
  building: (game) =>
    world(game, {
      commons: {
        market: {
          level: 1,
          state: 'open',
          size: 700,
          have: { acorns: 150, scrap: 300, shards: 0 },
          given: 40,
        },
      },
      market: { built: false },
      bait: true,
    }),
  noBroker: (game) =>
    world(game, {
      commons: { market: { level: 2, state: 'done', plaque: ['Ada', 'You'], keepsakes: 1 } },
      market: { built: true },
    }),
  broker: (game) =>
    world(game, {
      commons: { market: { level: 2, state: 'done', plaque: ['Ada', 'You'], keepsakes: 1 } },
      market: { built: true, broker: 1 },
    }),
};

const PADDOCK = {
  rest: (game) => world(game, { fixture: 'creatures-state' }),
  quiet: (game) => world(game, {}),
  board: (game) => world(game, { commons: true, bait: true }),
  helper: (game) => world(game, { commons: true, bait: true, helpers: { paddock: 1 } }),
};

// --- The clicks --------------------------------------------------------------------------------------------------------------

/** Opens a place from the map and waits for its title and a thing that shows the scene is there. */
const enter = (id, title, ready) => async (t) => {
  await t.open(id, title);
  if (ready !== undefined) await ready(t);
};
const forgeReady = (t) => t.waitFor(t.sceneTarget('The furnace'));
const inForge = enter('forge', 'Forge', forgeReady);
const inSignpost = enter('signpost', 'Signpost', async (t) => {
  await t.waitFor(t.page.locator('.world-map.fill'));
  await t.waitFor(t.place('ember-caves'));
  await t.waitFor(mapTool(t, 'The packs'));
});
const inMarket = enter('market', 'Market', (t) =>
  t.waitFor(t.page.locator(':is(.pc-root, .pc-host) .vy-in-market'), 'attached'),
);
const inPaddock = enter('paddock', 'Paddock', (t) =>
  t.waitFor(t.page.locator(':is(.pc-root, .pc-host) .vy-in-paddock')),
);

/** The expedition map's corner buttons. */
const mapTool = (t, name) =>
  t.page
    .locator(`:is(button.sg-map-tool, button.pc-tool)[aria-label^="${name}"]`)
    .locator('visible=true');
/** The pin of a place on the expedition map. */
const pin = (t, id) => t.place(id).locator('.wm-pin');
const drawers = (t) => t.page.locator('.pc-side, .pc-page');
const heading = (t, name) => drawers(t).getByRole('heading', { name });
const button = (t, name) => drawers(t).getByRole('button', { name });
/** A scene thing by the start of its name, clicked by script (a drawer may lie over it). */
const tap = (t, name) =>
  t
    .sceneTarget(name)
    .first()
    .evaluate((el) => el.click());
const roamers = (t) =>
  t.page.locator('button.cv-target[aria-label*="at home in the Paddock"]').locator('visible=true');

// Each place's states, as [state, title, world, reach, extra]. `base` names the state of the same place at rest.
const state = (screen, id, title, server, reach, extra = {}) => ({
  screen,
  state: id,
  title,
  area,
  owner,
  server,
  reach,
  ...extra,
});

const forgeStates = [
  state('forge', 'empty', 'Forge at rest, no anvil bought', FORGE.empty, inForge),
  state(
    'forge',
    'full',
    'Forge at rest: two anvils with smiths and orders, the crowd, the sealed crate',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.waitFor(t.sceneTarget('The sealed crate'));
      await t.waitFor(t.sceneTarget("Bea's Dot"));
    },
  ),
  state(
    'forge',
    'one-anvil',
    'Forge at rest: one anvil bought, nobody posted',
    FORGE.oneAnvil,
    async (t) => {
      await inForge(t);
      await t.waitFor(t.sceneTarget('Anvil 1: nobody posted'));
    },
  ),
  state(
    'forge',
    'anvil',
    'Forge: an anvil in the right drawer (smith, pace, orders)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1:').click();
      await t.waitFor(t.rightPanel.locator('button.fg-order'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'smith-pick',
    'Forge: who smiths here (an anvil nobody posted)',
    FORGE.oneAnvil,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1: nobody posted').click();
      await t.waitFor(heading(t, 'Who smiths here?'));
    },
    { base: 'one-anvil' },
  ),
  state(
    'forge',
    'buy',
    'Forge: the buy-an-anvil step',
    FORGE.empty,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('A new anvil').click();
      await t.waitFor(heading(t, 'A new anvil'));
    },
    { base: 'empty' },
  ),
  state(
    'forge',
    'order-what',
    'Forge: the order step, what to make (blueprints)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1:').click();
      await button(t, /^Add an order/).click();
      await t.waitFor(heading(t, 'What to make'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'order-editor',
    'Forge: the order editor (one more piece, reach for Rare)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1:').click();
      await button(t, /^Add an order/).click();
      await t.waitFor(heading(t, 'What to make'));
      await drawers(t).locator('ul[aria-label="Blueprints"] button').nth(1).click();
      await t.waitFor(heading(t, 'The order'));
      await button(t, /One more piece/).click();
      await button(t, /Reach for Rare/).click();
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'order-change',
    'Forge: changing an order already in the queue',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1:').click();
      await t.waitFor(t.rightPanel.locator('button.fg-order'));
      await t.rightPanel.locator('button.fg-order').first().click();
      await t.waitFor(heading(t, 'Change the order'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'board',
    'Forge: the furnace, the fire and the project board (left drawer)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The furnace').click();
      await t.waitFor(t.leftPanel.locator('section[aria-label="Forge project"]'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'fire',
    'Forge: the fire, level and numbers (a step of the board)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The furnace').click();
      const fire = drawers(t).getByRole('button', { name: /^The fire\./ });
      await t.waitFor(fire);
      await fire.scrollIntoViewIfNeeded();
      await fire.click();
      await t.waitFor(heading(t, /The fire, level/));
    },
    { base: 'full' },
  ),
  state('forge', 'building', 'Forge while its next level is being built', FORGE.building, inForge),
  state(
    'forge',
    'building-board',
    'Forge being built: the project board',
    FORGE.building,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The furnace').click();
      await t.waitFor(t.leftPanel.getByText(/being built, 2 days left/));
    },
    { base: 'building' },
  ),
  state(
    'forge',
    'plans',
    'Forge: Plans, the blueprints you know (left drawer)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The plans').click();
      await t.waitFor(t.leftPanel.locator('ul[aria-label="Blueprints"], .bp-list, li').first());
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'bag',
    'Forge: Bag (left drawer)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The bag').click();
      await t.waitFor(t.leftPanel.getByText(/Bag: \d+ \/ \d+/));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'bag-card',
    'Forge: an item card open beside the bag list',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The bag').click();
      await t.waitFor(t.leftPanel.getByText(/Bag: \d+ \/ \d+/));
      await drawers(t).locator('.bag-grid button.item-tile').first().click();
      await t.pause(400);
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'floor',
    'Forge: Floor, the finished pieces (left drawer)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The floor').click();
      await t.waitFor(t.leftPanel.locator('ul[aria-label="The floors"]'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'both-drawers',
    'Forge: Plans on the left and an anvil on the right (wide windows; a phone shows one page)',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The plans').click();
      await t.waitFor(t.leftPanel);
      if (t.wide) {
        await tap(t, 'Anvil 1:');
        await t.waitFor(t.rightPanel.locator('button.fg-order'));
      }
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'full-bag',
    'Forge with a full bag: the chest carries a warning',
    FULL_BAG,
    async (t) => {
      await inForge(t);
      await t.waitFor(t.sceneTarget('The bag, full'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'full-bag-open',
    'Forge with a full bag: the Bag drawer with its count over the cap',
    FULL_BAG,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The bag, full').click();
      await t.waitFor(t.leftPanel.locator('.bag-count.over'));
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'crate-first',
    'Forge: the sealed crate opens, the first (worst) piece',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The sealed crate').click();
      await t.waitFor(t.page.getByRole('dialog', { name: 'The sealed crate is open' }));
      await t.waitFor(t.page.locator('.cr-reveal button.cr-piece'));
      await t.pause(900);
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'crate-second',
    'Forge: the crate reveal mid-way, the second piece',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The sealed crate').click();
      const reveal = t.page.getByRole('dialog', { name: 'The sealed crate is open' });
      await t.waitFor(reveal.locator('button.cr-piece'));
      await t.pause(900);
      await reveal.getByRole('button', { name: 'Next' }).click();
      await t.page.waitForFunction(() =>
        /2 \/ 3/.test(document.querySelector('.cr-count')?.textContent ?? ''),
      );
      await t.pause(700);
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'crate-summary',
    'Forge: the crate reveal summary of everything',
    FORGE.full,
    async (t) => {
      await inForge(t);
      await t.sceneTarget('The sealed crate').click();
      const reveal = t.page.getByRole('dialog', { name: 'The sealed crate is open' });
      await t.waitFor(reveal.locator('button.cr-piece'));
      await reveal.getByRole('button', { name: 'Skip' }).click();
      await t.waitFor(reveal.locator('.cr-summary'));
      await t.pause(500);
    },
    { base: 'full' },
  ),
  state(
    'forge',
    'wait-line',
    'Forge: a smith waits for a shard, the Market not built yet',
    (game) => FORGE.waiting(game, false),
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1: ').click();
      await t.waitFor(t.page.getByRole('button', { name: /Go to the Market/ }));
    },
  ),
  state(
    'forge',
    'wait-line-market',
    'Forge: a smith waits for a shard, the Market built (trade there)',
    (game) => FORGE.waiting(game, true),
    async (t) => {
      await inForge(t);
      await t.sceneTarget('Anvil 1: ').click();
      await t.waitFor(t.page.getByRole('button', { name: /Trade at the Market/ }));
    },
  ),
];

const signpostStates = [
  state('signpost', 'empty', 'Signpost map at rest, no seat bought', SIGNPOST.empty, inSignpost),
  state(
    'signpost',
    'one-seat',
    'Signpost map: one seat bought, nobody posted',
    SIGNPOST.oneSeat,
    inSignpost,
  ),
  state(
    'signpost',
    'seats',
    'Signpost map with two seats and scouts out',
    SIGNPOST.seats,
    async (t) => {
      await inSignpost(t);
      await t.waitFor(t.place('ember-caves').locator('.wm-chip'));
      await t.waitFor(t.place('tidepools').locator('.wm-chip'));
    },
  ),
  state(
    'signpost',
    'full-pack',
    'Signpost map: a seat with a full pack (FULL flag)',
    SIGNPOST.fullPack,
    async (t) => {
      await inSignpost(t);
      await t.waitFor(t.place('ember-caves').locator('.wm-flag'));
    },
  ),
  state(
    'signpost',
    'buy',
    'Signpost: the buy-a-seat step (left drawer)',
    SIGNPOST.empty,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The packs').click();
      await t.leftPanel
        .getByRole('button', { name: /^A new seat\. Buy it/ })
        .first()
        .click();
      await t.waitFor(heading(t, 'A new scout seat'));
    },
    { base: 'empty' },
  ),
  state(
    'signpost',
    'place',
    'Signpost: a destination in the right drawer (Send a scout here)',
    SIGNPOST.oneSeat,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await t.waitFor(heading(t, 'Ember Caves'));
      await t.waitFor(button(t, /^Send a scout here/));
    },
    { base: 'one-seat' },
  ),
  state(
    'signpost',
    'send-who',
    'Signpost: sending a scout, who scouts here',
    SIGNPOST.oneSeat,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await button(t, /^Send a scout here/).click();
      await t.waitFor(heading(t, 'Who scouts here?'));
    },
    { base: 'one-seat' },
  ),
  state(
    'signpost',
    'send-seat',
    'Signpost: sending a scout, which seat',
    SIGNPOST.oneSeat,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await button(t, /^Send a scout here/).click();
      await t.waitFor(heading(t, 'Who scouts here?'));
      await drawers(t).getByRole('option').first().click();
      await t.waitFor(heading(t, 'Which seat?'));
    },
    { base: 'one-seat' },
  ),
  state(
    'signpost',
    'send-kit',
    'Signpost: sending a scout, the kit',
    SIGNPOST.oneSeat,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await button(t, /^Send a scout here/).click();
      await drawers(t).getByRole('option').first().click();
      await t.waitFor(heading(t, 'Which seat?'));
      await button(t, /^Seat 1/).click();
      await t.waitFor(heading(t, 'Kit'));
    },
    { base: 'one-seat' },
  ),
  state(
    'signpost',
    'send-confirm',
    'Signpost: sending a scout, the confirm',
    SIGNPOST.oneSeat,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await button(t, /^Send a scout here/).click();
      await drawers(t).getByRole('option').first().click();
      await t.waitFor(heading(t, 'Which seat?'));
      await button(t, /^Seat 1/).click();
      await t.waitFor(heading(t, 'Kit'));
      await button(t, /^No kit/).click();
      await t.waitFor(heading(t, /Send a scout to Ember Caves/));
    },
    { base: 'one-seat' },
  ),
  state(
    'signpost',
    'closed',
    'Signpost: a destination that is not open (closed until a Festival week)',
    SIGNPOST.seats,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'festival-grounds').click();
      await t.waitFor(drawers(t).getByText(/Closed until a Festival week/));
    },
    { base: 'seats' },
  ),
  state(
    'signpost',
    'scout',
    'Signpost: a scout at its place, its pack and pace (right drawer)',
    SIGNPOST.seats,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await button(t, /^Seat 1: /).click();
      await t.waitFor(drawers(t).getByText('In the pack'));
    },
    { base: 'seats' },
  ),
  state(
    'signpost',
    'move',
    'Signpost: moving a scout to another place',
    SIGNPOST.seats,
    async (t) => {
      await inSignpost(t);
      await pin(t, 'ember-caves').click();
      await button(t, /^Seat 1: /).click();
      await t.waitFor(drawers(t).getByText('In the pack'));
      await button(t, /^Move to another place/).click();
      await t.waitFor(heading(t, 'Move the scout'));
    },
    { base: 'seats' },
  ),
  state(
    'signpost',
    'packs',
    'Signpost: Packs, every seat (left drawer)',
    SIGNPOST.fullPack,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The packs').click();
      await t.waitFor(t.leftPanel.getByRole('button', { name: /^Seat 1.*Pack full/ }));
    },
    { base: 'full-pack' },
  ),
  state(
    'signpost',
    'pack',
    'Signpost: one full pack opened from Packs (right drawer over the list)',
    SIGNPOST.fullPack,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The packs').click();
      await t.leftPanel
        .getByRole('button', { name: /^Seat 1.*Pack full/ })
        .first()
        .click();
      await t.waitFor(drawers(t).getByText('In the pack'));
      await t.pause(500);
    },
    { base: 'full-pack' },
  ),
  state(
    'signpost',
    'board',
    'Signpost: Board, the project board (left drawer)',
    SIGNPOST.board,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The project board').click();
      await t.waitFor(t.page.locator('section[aria-label="Signpost project"]'));
    },
    { base: 'seats' },
  ),
  state(
    'signpost',
    'board-helper',
    'Signpost: the project board with a helper posted',
    SIGNPOST.helper,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The project board').click();
      const board = t.page.locator('section[aria-label="Signpost project"]');
      await t.waitFor(board);
      await t.waitFor(board.getByRole('button', { name: /^Signpost: .*helping/ }));
      await board.first().scrollIntoViewIfNeeded();
    },
    { base: 'seats' },
  ),
  state(
    'signpost',
    'board-helper-pick',
    'Signpost: the board, picking a helper',
    SIGNPOST.board,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The project board').click();
      const board = t.page.locator('section[aria-label="Signpost project"]');
      await t.waitFor(board);
      const seat = board.getByRole('button', { name: /^Signpost: nobody helps/ });
      await seat.scrollIntoViewIfNeeded();
      await seat.click();
      await t.waitFor(heading(t, /Who helps build/));
    },
    { base: 'seats' },
  ),
  state(
    'signpost',
    'both-drawers',
    'Signpost: Packs on the left and a destination on the right (wide; a phone shows one page)',
    SIGNPOST.seats,
    async (t) => {
      await inSignpost(t);
      await mapTool(t, 'The packs').click();
      await t.waitFor(t.leftPanel.getByRole('button', { name: /^Seat 1/ }));
      if (t.wide) {
        await pin(t, 'tidepools').evaluate((el) => el.click());
        await t.waitFor(t.rightPanel);
        await t.pause(300);
      }
    },
    { base: 'seats' },
  ),
];

const marketStates = [
  state(
    'market',
    'not-open',
    'Market not open yet (the guided start has not reached it)',
    MARKET.notOpen,
    async (t) => {
      await t.open('market', 'Market');
      await t.waitFor(t.page.getByText('A market will open here, for shards and trades.'));
    },
  ),
  state(
    'market',
    'building',
    'Market building site: the project is being built',
    MARKET.building,
    async (t) => {
      await inMarket(t);
      await t.waitFor(t.sceneTarget("The builders' table"));
    },
  ),
  state(
    'market',
    'building-board',
    'Market building site: the project board (left drawer)',
    MARKET.building,
    async (t) => {
      await inMarket(t);
      await t.sceneTarget("The builders' table").click();
      await t.waitFor(t.leftPanel.locator('section[aria-label="Market project"]'));
      await t.pause(300);
    },
    { base: 'building' },
  ),
  state(
    'market',
    'building-give',
    'Market building site: giving shards to the board (the give list)',
    MARKET.building,
    async (t) => {
      await inMarket(t);
      await t.sceneTarget("The builders' table").click();
      const board = t.leftPanel.locator('section[aria-label="Market project"]');
      await t.waitFor(board);
      await board.getByRole('button', { name: /^Give/ }).click();
      await t.waitFor(t.leftPanel.getByRole('button', { name: /^Ember Shard/ }));
    },
    { base: 'building' },
  ),
  state(
    'market',
    'building-helper',
    "Market building site: picking a helper for the builders' table (right drawer)",
    MARKET.building,
    async (t) => {
      await inMarket(t);
      await t.sceneTarget('The helper spot').click();
      await t.waitFor(t.rightPanel.getByRole('option').first());
    },
    { base: 'building' },
  ),
  state(
    'market',
    'no-broker',
    'Market built, no broker (the stall and the empty broker seat)',
    MARKET.noBroker,
    async (t) => {
      await inMarket(t);
      await t.waitFor(t.sceneTarget('The shard stall'));
      await t.waitFor(t.page.locator('button.cv-target[aria-label^="The broker seat"]'));
    },
  ),
  state(
    'market',
    'broker-pick',
    'Market built: choosing a broker (right drawer)',
    MARKET.noBroker,
    async (t) => {
      await inMarket(t);
      await t.page
        .locator('button.cv-target[aria-label^="The broker seat"]')
        .locator('visible=true')
        .first()
        .click();
      await t.waitFor(t.rightPanel.getByRole('option').first());
      await t.pause(300);
    },
    { base: 'no-broker' },
  ),
  state('market', 'broker', 'Market built, a broker trading', MARKET.broker, async (t) => {
    await inMarket(t);
    await t.waitFor(
      t.page.locator('button.cv-target[aria-label*="the broker."]').locator('visible=true'),
    );
  }),
  state(
    'market',
    'broker-rates',
    "Market: the broker's drawer (what it swaps, its rates)",
    MARKET.broker,
    async (t) => {
      await inMarket(t);
      await t.page
        .locator('button.cv-target[aria-label*="the broker."]')
        .locator('visible=true')
        .first()
        .click();
      await t.waitFor(t.rightPanel.getByText(/Swaps\s+12\s+for\s+5/));
      await t.pause(300);
    },
    { base: 'broker' },
  ),
  state(
    'market',
    'trade-toward',
    "Market: the broker's 'trades toward' step",
    MARKET.broker,
    async (t) => {
      await inMarket(t);
      await t.page
        .locator('button.cv-target[aria-label*="the broker."]')
        .locator('visible=true')
        .first()
        .click();
      await t.rightPanel
        .getByRole('button', { name: /^Trades toward: / })
        .first()
        .click();
      await t.waitFor(t.rightPanel.getByText(/It never trades the few shards you keep/));
      await t.pause(300);
    },
    { base: 'broker' },
  ),
  state(
    'market',
    'exchange',
    'Market: the exchange at the shard stall (right drawer)',
    MARKET.broker,
    async (t) => {
      await inMarket(t);
      await t.sceneTarget('The shard stall').click();
      await t.waitFor(t.rightPanel.getByRole('button', { name: /^Trade\b.*× \d/ }));
      await t.pause(300);
    },
    { base: 'broker' },
  ),
];

const paddockStates = [
  state(
    'paddock',
    'rest',
    'Paddock at rest: roaming creatures and the gate with newcomers',
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(roamers(t));
      await t.waitFor(
        t.page.locator('button.cv-target[aria-label^="The gate"]').locator('visible=true'),
      );
    },
  ),
  state(
    'paddock',
    'quiet',
    'Paddock at rest with nobody waiting at the gate',
    PADDOCK.quiet,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(roamers(t));
    },
  ),
  state(
    'paddock',
    'creature',
    'Paddock: a creature in the right drawer',
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(roamers(t));
      await roamers(t)
        .first()
        .evaluate((el) => el.click());
      await t.waitFor(t.rightPanel.getByRole('button', { name: /^Open its page/ }));
    },
    { base: 'rest' },
  ),
  state(
    'paddock',
    'creature-page',
    "Paddock: a creature's own page one step on (right drawer)",
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(roamers(t));
      await roamers(t)
        .first()
        .evaluate((el) => el.click());
      await t.rightPanel.getByRole('button', { name: /^Open its page/ }).click();
      await t.waitFor(t.rightPanel.getByRole('button', { name: /Back/ }));
      await t.pause(300);
    },
    { base: 'rest' },
  ),
  state(
    'paddock',
    'evolve',
    'Paddock: the evolve step inside the creature drawer',
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(roamers(t));
      await roamers(t)
        .first()
        .evaluate((el) => el.click());
      await t.rightPanel.getByRole('button', { name: /^Open its page/ }).click();
      await t.rightPanel
        .getByRole('button', { name: /^Evolve/ })
        .first()
        .click();
      await t.waitFor(t.rightPanel.locator('.evolve-forms'));
    },
    { base: 'rest' },
  ),
  state(
    'paddock',
    'gate',
    "Paddock: the gate's newcomers (waiting catches, Confirm)",
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.page
        .locator('button.cv-target[aria-label^="The gate"]')
        .locator('visible=true')
        .first()
        .click();
      await t.waitFor(t.rightPanel.getByRole('button', { name: /^Confirm/ }));
      await t.pause(300);
    },
    { base: 'rest' },
  ),
  state(
    'paddock',
    'creatures',
    'Paddock: the Creatures list (left drawer)',
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.page
        .locator('button.cv-target[aria-label*="your creatures"]')
        .locator('visible=true')
        .first()
        .click();
      await t.waitFor(t.leftPanel.locator('li.creature-card'));
      await t.pause(300);
    },
    { base: 'rest' },
  ),
  state(
    'paddock',
    'creatures-and-creature',
    'Paddock: the Creatures list on the left and a creature on the right (wide; a phone shows one page)',
    PADDOCK.rest,
    async (t) => {
      await inPaddock(t);
      await t.page
        .locator('button.cv-target[aria-label*="your creatures"]')
        .locator('visible=true')
        .first()
        .click();
      await t.waitFor(t.leftPanel.locator('li.creature-card'));
      if (t.wide) {
        await roamers(t)
          .first()
          .evaluate((el) => el.click());
        await t.waitFor(t.rightPanel.getByRole('button', { name: /^Open its page/ }));
      }
      await t.pause(300);
    },
    { base: 'rest' },
  ),
  state(
    'paddock',
    'building',
    'Paddock with its project part built (scaffolding, builders corner)',
    PADDOCK.board,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(t.sceneTarget("The builders' table"));
    },
  ),
  state(
    'paddock',
    'board',
    "Paddock: the project board in the builders' corner (left drawer)",
    PADDOCK.board,
    async (t) => {
      await inPaddock(t);
      await t.sceneTarget("The builders' table").click();
      await t.waitFor(t.leftPanel.locator('section[aria-label="Paddock project"]'));
    },
    { base: 'building' },
  ),
  state(
    'paddock',
    'helper-pick',
    'Paddock: picking a helper at the builders table (right drawer)',
    PADDOCK.board,
    async (t) => {
      await inPaddock(t);
      await t.sceneTarget('The helper spot').click();
      await t.waitFor(t.rightPanel.getByRole('option').first());
    },
    { base: 'building' },
  ),
  state(
    'paddock',
    'helper',
    'Paddock: a helper at work at the builders table',
    PADDOCK.helper,
    async (t) => {
      await inPaddock(t);
      await t.waitFor(
        t.page
          .locator('button.cv-target[aria-label*="helping build the Paddock at the builders"]')
          .locator('visible=true'),
      );
    },
    { base: 'building' },
  ),
];

export const VALLEY_WORK = [...forgeStates, ...signpostStates, ...marketStates, ...paddockStates];
