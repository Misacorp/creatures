/**
 * The valley's places as a player lives in them (owner: valley; the House: housing; the first-run screens: valley): the map's tray and
 * Places list, the Bonfire in every stage, the School, the weekly Visitor, the Fairground, the House, the Gazette papers, the starter
 * pick, How to play and Settings. The setups follow the valley e2e's scenarios (`e2e-valley.mjs`); the clicks are theirs too.
 */
/* global structuredClone */
import { houseWorld, restingWorld } from './worlds.mjs';

const owner = 'valley';
const valley = { area: 'valley', owner };
const firstRun = { area: 'first-run', owner };
const housing = { area: 'valley', owner: 'housing' };

// --- Handles -----------------------------------------------------------------------------------------------

const VALLEY_MAP = 'ul[aria-label="The valley"]';
const PAPER = 'article[aria-label="The Valley Gazette"]';

/** A programmatic click: works for a target that is off-screen on the map or under a scene's edge. */
const tap = (locator) => locator.first().evaluate((el) => el.click());

/** The map is up with its tray. */
const onMap = async ({ page, waitFor }) => {
  await waitFor(page.locator(VALLEY_MAP), 'attached');
  await waitFor(page.locator('section[aria-label="Your creatures"]'));
};

/** Closes the top drawer (or phone page) the way a player does. */
const escape = async ({ page, pause }) => {
  await page.keyboard.press('Escape');
  await pause(350);
};

/** The map, then one place and its canvas shell. */
const openPlace = async (tools, id, title) => {
  await tools.open(id, title);
  await tools.pause(300);
};

// --- Worlds ------------------------------------------------------------------------------------------------

/** The commons as the e2e's `commonsScene` makes it (`commonsOn` + a scene): every place's level, project, plaque and keepsakes. */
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
      state: 'building',
      buildDays: 2,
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

/** The player's creatures at home, the commons answering (`commonsOn` of the e2e): `extra` is added to the state. */
function commonsWorld(game, scene, extra = {}, tweak = () => undefined) {
  const creatures = game.baseState.creatures.map((c) => ({ ...c, busy: null, away: false }));
  game.stores.scouts.seats = [];
  game.stores.scouts.owned = [];
  game.stores.scouts.ids = creatures.map((c) => c.id);
  game.stores.forgeState.anvils = [];
  if (scene !== undefined) commonsScene(game, scene);
  tweak(creatures);
  game.setState({ creatures, valley: game.valleyBlock(), ...extra });
  return creatures;
}

/** Eight creatures of the player's (the fixture has three), the way the e2e's Bonfire scenario makes them. */
function eightCreatures(game) {
  return Array.from({ length: 8 }, (_, i) => {
    const from = game.baseState.creatures[i % game.baseState.creatures.length];
    return {
      ...from,
      id: i < game.baseState.creatures.length ? from.id : `${from.id}-r${String(i)}`,
      level: 4 + ((i * 3) % 9),
      busy: null,
      away: false,
    };
  });
}

/** Eight at home with no posts; the Bonfire has more than it can seat ("+N more"). */
function crowdWorld(game) {
  const creatures = eightCreatures(game);
  game.stores.scouts.seats = [];
  game.stores.scouts.ids = creatures.map((c) => c.id);
  game.setState({ creatures, valley: game.valleyBlock() });
  return creatures;
}

/** Visitors at the fire, two warming up, a scout and a smith in the raid (the e2e's "bonfire in full"). */
function companyWorld(game) {
  const creatures = eightCreatures(game).slice(0, 6);
  const { scouts, forgeState, bonfire } = game.stores;
  scouts.seats = [
    { id: 'seat-1', destination: 'tidepools', creatureId: creatures[0].id, hours: 30 },
  ];
  forgeState.anvils = [{ id: 'anvil-1', creatureId: creatures[1].id, kit: null, orders: [] }];
  scouts.ids = creatures.map((c) => c.id);
  bonfire.online = [
    {
      name: 'Mia',
      creatures: [{ id: 'v1', species: creatures[2].species, shiny: false, level: 9, name: null }],
    },
    {
      name: 'Tobias',
      creatures: [
        { id: 'v2', species: creatures[3].species, shiny: false, level: 14, name: 'Pebble' },
      ],
    },
  ];
  bonfire.warm = new Set([creatures[4].id, creatures[5].id]);
  bonfire.raid = new Set([creatures[0].id, creatures[1].id]);
  game.setState({ creatures, valley: game.valleyBlock() });
  return creatures;
}

const HEARTH_GIVEN = { acorns: 120, scrap: 200, shards: 20 };
/** The Bonfire at a level of the hearth's project (3: being built; 5: the top, nothing to build). */
function hearthWorld(game, level) {
  const scene = {
    bonfire: {
      level,
      state: 'open',
      size: 900,
      have: HEARTH_GIVEN,
      given: 0,
      plaque: ['Ada', 'Mia'],
      keepsakes: 1,
    },
  };
  return commonsWorld(game, scene, { balances: { ...game.baseState.balances, bait: 1000 } }, () => {
    game.stores.commonsState.hearthBp = level === 3 ? 10800 : 12500;
  });
}

const BRONZE_HONOUR = { honour: 1, tier: 2, boxes: [false, false, false], ready: false };
const TWO_OF_FOUR = { honour: 0, tier: 1, boxes: [true, true, false, false], ready: false };

/** The School as the server says it: where the teacher stands (`away`, `announced`, `here`), who would learn (a count) and honours. */
function schoolWorld(game, phase, wouldCount, { honours = () => ({}), scene, extra = {} } = {}) {
  const { schoolState, trialsState } = game.stores;
  const ids = game.baseState.creatures.map((c) => c.id);
  schoolState.phase = phase;
  schoolState.would = ids.slice(0, wouldCount);
  trialsState.on = true;
  trialsState.ready = 2;
  trialsState.byId = honours(game.baseState.creatures);
  return commonsWorld(game, scene, extra);
}

/** The School's project being built (the builders' corner), with a bag that can pay. */
const SCHOOL_BUILDING = {
  school: {
    level: 1,
    state: 'open',
    size: 600,
    have: { acorns: 60, scrap: 100, shards: 4 },
    given: 0,
  },
};

/** The weekly visitor here or away; the bag answers with the player's piles, as the e2e's `visitorGear`. */
function visitorWorld(game, here) {
  const creatures = commonsWorld(game);
  const visitor = game.stores.visitorState;
  visitor.here = here;
  game.answerOverride.set('/api/gear', () => {
    const gear = game.fixture('gear-state');
    const each = Math.floor(visitor.shards / 5);
    return {
      ...gear,
      parts: {
        ...gear.parts,
        scrap: visitor.scrap,
        'tide-shard': each,
        'ember-shard': each,
        'grove-shard': each,
        'spark-shard': each,
        'mire-shard': each,
      },
    };
  });
  game.setState({
    creatures,
    balances: { ...game.baseState.balances, bait: visitor.bait },
    valley: game.valleyBlock(),
  });
}

// --- The Fairground's games API (the e2e's `fairView`, with the fixture's creatures put in the scenario's place) ----------

const FAIR_IDS = [1, 2, 3, 4, 5].map((n) => `00000000-0000-4000-8500-0000000000a${String(n)}`);
function fairWorld(game, base, { entries = null, wednesday = false } = {}) {
  const creatures = FAIR_IDS.map((id, i) => ({
    ...game.baseState.creatures[i % game.baseState.creatures.length],
    id,
    nickname: ['Splash', 'Toast', 'Sprout', 'Pip', 'Mossy'][i],
    busy: null,
    away: false,
  }));
  game.stores.scouts.seats = [];
  game.stores.scouts.owned = [];
  game.stores.scouts.ids = creatures.map((c) => c.id);
  game.setState({
    creatures,
    valley: game.valleyBlock(),
    serverNow: game.fixture(base).serverNow,
  });
  game.answerOverride.set('/api/games', () => {
    const text = JSON.stringify(game.fixture(base)).replace(
      /00000000-0000-4000-8600-00000000000([1-5])/g,
      (_, n) => FAIR_IDS[Number(n) - 1],
    );
    const view = JSON.parse(text);
    if (entries !== null) view.next.entries = { ...entries };
    if (wednesday) {
      view.stall = {
        ...view.stall,
        open: true,
        opensAt: view.serverNow - 3600000,
        closesAt: view.serverNow + 86400000,
      };
      view.you = { ...view.you, pocket: 12 };
    }
    return view;
  });
}
const FAIR_ENTERED = {
  'melon-run': [FAIR_IDS[0]],
  'log-carry': [FAIR_IDS[1], FAIR_IDS[2], FAIR_IDS[3]],
};

const openFair = async (tools) => {
  await openPlace(tools, 'fair', 'Fairground');
  await tools.pause(400);
};
const fairTarget = (tools, name) => tools.sceneTarget(name);

// --- The House (housing on) ----------------------------------------------------------------------------------

const HOUSE_SCENE = '.house-scene[data-canvas]';
const openHouse = async ({ page, waitFor, pause }) => {
  await waitFor(page.locator(VALLEY_MAP), 'attached');
  await page.locator('button[data-place="house"]').evaluate((el) => el.click());
  await waitFor(page.locator(HOUSE_SCENE));
  await pause(400);
};
const houseTool = (page, name) => page.locator(`.pc-tools button.pc-tool[aria-label^="${name}"]`);
/** A poor house: what the owner holds is little (the app's `sampleOwn('poor')` is not reachable from the walker). */
function houseOwn(game, mode) {
  const own = structuredClone(game.houseSamples.own);
  if (mode === 'poor') {
    own.purse = { bait: 35, scrap: 90, shards: { tide: 2, ember: 0, grove: 1, spark: 0, mire: 0 } };
    for (const key of Object.keys(own.materials))
      own.materials[key].have = Math.min(1, own.materials[key].have);
    own.mailbox = { gifts: 0, acorns: 0, from: [] };
    own.progress = [];
  }
  if (mode === 'empty') {
    own.purse = { bait: 0, scrap: 0, shards: { tide: 0, ember: 0, grove: 0, spark: 0, mire: 0 } };
    own.materials = {};
    own.mailbox = { gifts: 0, acorns: 0, from: [] };
    own.progress = [];
    own.buildable = ['cottage'];
    own.items = { ...own.items, skins: [], blueprints: [], stamps: ['paw-print'] };
  }
  return own;
}
function poorHouse(game, mode) {
  houseWorld(game);
  const own = houseOwn(game, mode);
  game.answerOverride.set('/api/house', () => ({ house: game.houseSamples.house, own }));
}

// --- The welcome-back Gazette -----------------------------------------------------------------------------------

/** One headline, as the server writes it (the e2e's `headline`). */
const headline = (kind, weight, count, extra = {}) => ({
  kind,
  weight,
  count,
  creatureIds: [],
  species: null,
  step: null,
  rarity: null,
  turn: null,
  items: [],
  blueprints: [],
  newcomers: [],
  ...extra,
});

/** A paper over the valley: the server's unread paper of a state, with a scout posted so its choice can show. */
function paperWorld(game, kind) {
  const creatures = game.baseState.creatures.map((c) => ({ ...c, busy: null, away: false }));
  const { scouts, gazette } = game.stores;
  scouts.seats = [
    { id: 'seat-1', destination: 'ember-caves', creatureId: creatures[0].id, hours: 20 },
  ];
  scouts.owned = [];
  scouts.ids = creatures.map((c) => c.id);
  const [a, b, c] = creatures;
  const zero = { acorns: 0, scrap: 0, shards: 0 };
  if (kind === 'short absence' || kind === 'long absence') {
    gazette.paper = game.paperOf(kind, creatures);
  } else if (kind === 'market') {
    gazette.paper = {
      id: '1799760000777',
      at: 1799760000000,
      awayHours: 5,
      headlines: [
        headline('market-open', 120, 0),
        headline('new-species', 100, 1, {
          creatureIds: [a.id],
          species: c.species,
          newcomers: [c.id],
        }),
        headline('resting-xp', 45, 1, { creatureIds: [c.id] }),
      ],
      more: 0,
      brought: zero,
      decision: null,
    };
  } else {
    const { trialsState, schoolState } = game.stores;
    schoolState.phase = 'away';
    trialsState.on = true;
    trialsState.byId = { [a.id]: BRONZE_HONOUR };
    gazette.paper = {
      id: '1799760000888',
      at: 1799760000000,
      awayHours: 30,
      headlines: [
        headline('graduation', 80, 3, { creatureIds: [a.id, b.id, c.id], step: 1 }),
        headline('teacher', 45, 0, { talent: 'first-pounce' }),
        headline('lesson', 35, 1, { creatureIds: [b.id], talent: 'first-pounce' }),
      ],
      more: 0,
      brought: zero,
      decision: null,
    };
  }
  game.setState({ creatures, valley: game.valleyBlock() });
  // "Push on" is answered as the server does: the scout goes deeper and the paper has no choice left.
  game.answerOverride.set('/api/valley/deep', (request) => {
    const body = request.postDataJSON();
    const seat = scouts.seats.find((s) => s.id === body.seatId);
    if (seat !== undefined) seat.deep = body.deep;
    if (gazette.paper !== null) gazette.paper = { ...gazette.paper, decision: null };
    return { seatId: body.seatId, ...game.syncValley() };
  });
}

/** The paper has unfolded (it slides up first). */
const paperUp = async ({ page, waitFor, pause }) => {
  await waitFor(page.locator(PAPER));
  await waitFor(page.locator('h3.gz-headline'));
  await pause(900);
};

// --- The settings page and How to play ------------------------------------------------------------------------------

/** The cog in the HUD opens Settings. */
const openSettings = async ({ page, waitFor, pause }) => {
  await waitFor(page.locator(VALLEY_MAP), 'attached');
  await page.locator('button.hud-gear').first().click();
  await waitFor(page.locator('section[aria-label="Settings"]'));
  await pause(300);
};
/** Settings' own "Open" opens How to play over the page. */
const openHowTo = async (tools) => {
  await openSettings(tools);
  await tools.page.getByRole('button', { name: 'Open How to play' }).click();
  await tools.waitFor(tools.page.locator('.howto[role="dialog"]'));
  await tools.pause(400);
};
/** Scrolls How to play to the section whose title matches. */
const howToSection = async ({ page, pause }, pattern) => {
  const section = page.locator('.howto-section', { has: page.locator('h3', { hasText: pattern }) });
  await section.first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await pause(400);
};
/** Scrolls Settings to the section whose heading matches. */
const settingsSection = async ({ page, pause }, pattern) => {
  const heading = page.locator('section.settings-section h4', { hasText: pattern });
  await heading.first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await pause(300);
};

// --- States ---------------------------------------------------------------------------------------------------

export const VALLEY_LIFE = [
  // ----- the valley map -----
  {
    screen: 'valley',
    state: 'tray-at-work',
    title: 'The tray: one creature scouting, one smithing, one resting',
    ...valley,
    server: (game) => {
      const creatures = restingWorld(game);
      game.stores.scouts.seats = [
        { id: 'seat-1', destination: 'ember-caves', creatureId: creatures[0].id, hours: 30 },
      ];
      game.stores.forgeState.anvils = [
        { id: 'anvil-1', creatureId: creatures[1].id, kit: null, orders: [] },
      ];
      game.setState({ creatures, valley: game.valleyBlock() });
    },
    reach: async ({ page, waitFor }) => {
      await onMap({ page, waitFor });
      await waitFor(page.locator('section[aria-label="Your creatures"] button[data-creature]'));
    },
    check: { scene: '.vy-valley', targets: 'button[data-place]', pans: true },
  },
  {
    screen: 'valley',
    state: 'places',
    title: 'The Places list over the map',
    ...valley,
    base: 'tray-at-work',
    server: (game) => restingWorld(game),
    reach: async (tools) => {
      await onMap(tools);
      await tools.page.getByRole('button', { name: /^Places/ }).click();
      await tools.waitFor(tools.page.locator('ul[aria-label="Places"]'));
      await tools.pause(400);
    },
    check: { scene: '.vy-valley', targets: 'button[data-place]', pans: true },
  },
  {
    screen: 'valley',
    state: 'place-soon',
    title: 'A place not open yet, tapped: the Market before the valley builds it',
    ...valley,
    server: (game) => {
      commonsWorld(game, {
        forge: { level: 1, state: 'waiting' },
        signpost: { level: 1, state: 'waiting' },
        paddock: { level: 1, state: 'waiting' },
        market: { level: 1, state: 'waiting' },
      });
      game.stores.marketState.on = true;
    },
    reach: async (tools) => {
      await openPlace(tools, 'market', 'Market');
      await tools.waitFor(tools.page.getByText('A market will open here, for shards and trades.'));
    },
  },

  // ----- the Bonfire -----
  {
    screen: 'bonfire',
    state: 'more-list',
    title: 'Bonfire with eight resting: "+N more" opens the list in the left drawer',
    ...valley,
    base: 'rest',
    server: crowdWorld,
    reach: async (tools) => {
      const { page, waitFor, leftPanel } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await tap(page.locator('button.cv-target[aria-label*="show everyone resting"]'));
      await waitFor(leftPanel.getByRole('option'));
      await tools.pause(400);
    },
  },
  {
    screen: 'bonfire',
    state: 'more-list-creature',
    title:
      'Bonfire: the list on the left and a creature from it on the right (one page at a time on a phone)',
    ...valley,
    base: 'rest',
    server: crowdWorld,
    reach: async (tools) => {
      const { page, waitFor, leftPanel, rightPanel } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await tap(page.locator('button.cv-target[aria-label*="show everyone resting"]'));
      await waitFor(leftPanel.getByRole('option'));
      await leftPanel.getByRole('option').first().click();
      await waitFor(rightPanel.locator('.cs-summary'));
      await tools.pause(500);
    },
  },
  {
    screen: 'bonfire',
    state: 'company',
    title: 'Bonfire: visitors at the fire, two creatures warming up, scout and smith in the raid',
    ...valley,
    base: 'rest',
    server: companyWorld,
    reach: async (tools) => {
      const { page, waitFor } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await waitFor(page.locator('.cv-plate .nameplate-owner'));
      await tools.pause(300);
    },
  },
  {
    screen: 'bonfire',
    state: 'company-visitor',
    title: 'Bonfire: a visitor tapped, its owner on the plate',
    ...valley,
    base: 'company',
    server: companyWorld,
    reach: async (tools) => {
      const { page, waitFor } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await waitFor(page.locator('.cv-plate .nameplate-owner'));
      await tap(page.locator('button.cv-target[aria-label*="visiting the fire"]'));
      await waitFor(page.locator('.vy-scene .vy-feet-plate .nameplate-owner'));
      await tools.pause(400);
    },
  },
  {
    screen: 'bonfire',
    state: 'level3',
    title: 'Bonfire at level 3: the grand hearth and the builders corner with its helper spot',
    ...valley,
    base: 'rest',
    server: (game) => {
      hearthWorld(game, 3);
    },
    reach: async (tools) => {
      const { page, waitFor, sceneTarget } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await waitFor(sceneTarget("The builders' table"));
      await waitFor(page.locator('button.cv-target[aria-label^="The helper spot"]'));
    },
  },
  {
    screen: 'bonfire',
    state: 'level3-creature',
    title: 'Bonfire level 3: a resting creature, with "Help build the hearth"',
    ...valley,
    base: 'level3',
    server: (game) => {
      hearthWorld(game, 3);
    },
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await tap(page.locator('button.cv-target[aria-label*="by the fire"]'));
      await waitFor(rightPanel.getByRole('button', { name: /^Help build the hearth/ }));
      await tools.pause(400);
    },
  },
  {
    screen: 'bonfire',
    state: 'level3-board',
    title: 'Bonfire level 3: the board drawer with the hearth bonus',
    ...valley,
    base: 'level3',
    server: (game) => {
      hearthWorld(game, 3);
    },
    reach: async (tools) => {
      const { leftPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await tap(sceneTarget("The builders' table"));
      await waitFor(leftPanel.getByText(/The hearth adds 8% to every creature/));
      await tools.pause(500);
    },
  },
  {
    screen: 'bonfire',
    state: 'level3-helper-pick',
    title: 'Bonfire level 3: the empty helper spot opens the list of who helps build',
    ...valley,
    base: 'level3',
    server: (game) => {
      hearthWorld(game, 3);
    },
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await tap(page.locator('button.cv-target[aria-label^="The helper spot"]'));
      await waitFor(rightPanel.getByRole('option').first());
      await tools.pause(500);
    },
  },
  {
    screen: 'bonfire',
    state: 'level3-helper-seated',
    title: 'Bonfire level 3: a helper hammering at the table (the helper spot step done)',
    ...valley,
    base: 'level3',
    server: (game) => {
      hearthWorld(game, 3);
    },
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await tap(page.locator('button.cv-target[aria-label^="The helper spot"]'));
      await waitFor(rightPanel.getByRole('option').first());
      await rightPanel
        .getByRole('option')
        .filter({ hasText: /Sproutle/ })
        .first()
        .click();
      await waitFor(
        page.locator('button.cv-target[aria-label*="at the builders\' table. Change"]'),
      );
      await tools.pause(600);
    },
  },
  {
    screen: 'bonfire',
    state: 'top-level',
    title: 'Bonfire at its top level: no builders corner, the fire is the one tap',
    ...valley,
    base: 'rest',
    server: (game) => {
      hearthWorld(game, 5);
    },
    reach: async (tools) => {
      const { page, waitFor, sceneTarget } = tools;
      await openPlace(tools, 'bonfire', 'Bonfire');
      await waitFor(sceneTarget('The hearth'));
      await waitFor(page.locator('.cv-plate'));
    },
  },

  // ----- the School -----
  {
    screen: 'school',
    state: 'empty',
    title: 'School with no teacher: the empty yard and the graduation stage',
    ...valley,
    server: (game) => {
      schoolWorld(game, 'away', 0, {});
    },
    reach: async (tools) => {
      await openPlace(tools, 'school', 'School');
      await tools.waitFor(tools.sceneTarget('The graduation stage'));
    },
  },
  {
    screen: 'school',
    state: 'graduation',
    title: 'School with no teacher: the graduation stage and the next ceremony',
    ...valley,
    base: 'empty',
    server: (game) => {
      schoolWorld(game, 'away', 0, {});
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The graduation stage'));
      await waitFor(rightPanel.getByText('No teacher at the School right now.'));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'announced',
    title: 'School with the teacher announced: the bell and the lectern at the door',
    ...valley,
    server: (game) => {
      schoolWorld(game, 'announced', 2, {});
    },
    reach: async (tools) => {
      await openPlace(tools, 'school', 'School');
      await tools.waitFor(tools.sceneTarget('The lectern'));
    },
  },
  {
    screen: 'school',
    state: 'announced-lectern',
    title: 'School, teacher announced: the lectern drawer with the days',
    ...valley,
    base: 'announced',
    server: (game) => {
      schoolWorld(game, 'announced', 2, {});
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The lectern'));
      await waitFor(rightPanel.getByText(/A visiting teacher comes \w+ to \w+\./));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'rest',
    title: 'School with the teacher here: lectern, two seats and the graduation stage',
    ...valley,
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        honours: (creatures) => ({ [creatures[1].id]: BRONZE_HONOUR }),
      });
    },
    reach: async (tools) => {
      await openPlace(tools, 'school', 'School');
      await tools.waitFor(tools.sceneTarget('The lectern'));
      await tools.waitFor(
        tools.page
          .locator('button.cv-target[aria-label^="A student seat"]')
          .locator('visible=true'),
      );
    },
  },
  {
    screen: 'school',
    state: 'lectern',
    title: 'School: the lectern drawer with the days, the talent and a Send for each face',
    ...valley,
    base: 'rest',
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        honours: (creatures) => ({ [creatures[1].id]: BRONZE_HONOUR }),
      });
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The lectern'));
      await waitFor(rightPanel.getByText(/The visiting teacher is here \w+ to \w+\./));
      await waitFor(rightPanel.getByText('First Pounce'));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'student',
    title: 'School: a student seated on the bench (wearing its honour), drawer closed',
    ...valley,
    base: 'rest',
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        honours: (creatures) => ({ [creatures[1].id]: BRONZE_HONOUR }),
      });
    },
    reach: async (tools) => {
      const { page, rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The lectern'));
      await waitFor(rightPanel.getByRole('button', { name: /^Send / }));
      await rightPanel
        .getByRole('button', { name: /^Send / })
        .nth(1)
        .click();
      await waitFor(rightPanel.getByText('Learns it by morning'));
      await escape(tools);
      await waitFor(page.locator('button.cv-target[aria-label*="sits at the School"]'));
      await tools.pause(300);
    },
  },
  {
    screen: 'school',
    state: 'student-drawer',
    title: 'School: the seated student in the right drawer, with Take off the seat',
    ...valley,
    base: 'rest',
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        honours: (creatures) => ({ [creatures[1].id]: BRONZE_HONOUR }),
      });
    },
    reach: async (tools) => {
      const { page, rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The lectern'));
      await waitFor(rightPanel.getByRole('button', { name: /^Send / }));
      await rightPanel
        .getByRole('button', { name: /^Send / })
        .nth(1)
        .click();
      await waitFor(rightPanel.getByText('Learns it by morning'));
      await escape(tools);
      await tap(page.locator('button.cv-target[aria-label*="sits at the School"]'));
      await waitFor(rightPanel.getByRole('button', { name: /^Take off the seat/ }));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'seat-pick',
    title: 'School: an empty seat opens the list of faces that would learn it',
    ...valley,
    base: 'rest',
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        honours: (creatures) => ({ [creatures[1].id]: BRONZE_HONOUR }),
      });
    },
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(page.locator('button.cv-target[aria-label^="A student seat"]'));
      await waitFor(rightPanel.getByRole('option').first());
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'none-of-yours',
    title: 'School: the lectern with "None of yours this time."',
    ...valley,
    base: 'rest',
    server: (game) => {
      schoolWorld(game, 'here', 0, {});
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The lectern'));
      await waitFor(rightPanel.getByText('None of yours this time.'));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'corner',
    title: 'School while its project is built: the builders corner beside the yard',
    ...valley,
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        scene: SCHOOL_BUILDING,
        extra: { balances: { ...game.baseState.balances, bait: 1000 } },
      });
    },
    reach: async (tools) => {
      await openPlace(tools, 'school', 'School');
      await tools.waitFor(tools.sceneTarget("The builders' table"));
      await tools.waitFor(tools.page.locator('button.cv-target[aria-label^="The helper spot"]'));
    },
  },
  {
    screen: 'school',
    state: 'board',
    title: 'School: the builders table opens the project board in the left drawer',
    ...valley,
    base: 'corner',
    server: (game) => {
      schoolWorld(game, 'here', 3, {
        scene: SCHOOL_BUILDING,
        extra: { balances: { ...game.baseState.balances, bait: 1000 } },
      });
    },
    reach: async (tools) => {
      const { leftPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget("The builders' table"));
      await waitFor(leftPanel.getByRole('button', { name: /^Give/ }));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'helper',
    title: 'School: the helper spot opens who helps build the School',
    ...valley,
    base: 'corner',
    server: (game) => {
      schoolWorld(game, 'here', 3, { scene: SCHOOL_BUILDING });
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'school', 'School');
      await tap(sceneTarget('The helper spot'));
      await waitFor(rightPanel.getByText(/Who helps build the School/));
      await tools.pause(500);
    },
  },
  {
    screen: 'school',
    state: 'trial-card',
    title: 'A creature card at the Paddock with its next trial as pips and an honour ribbon',
    ...valley,
    server: (game) => {
      schoolWorld(game, 'away', 0, {
        honours: (creatures) => ({
          [creatures[0].id]: TWO_OF_FOUR,
          [creatures[1].id]: BRONZE_HONOUR,
        }),
      });
    },
    reach: async (tools) => {
      const { page, leftPanel, waitFor } = tools;
      await openPlace(tools, 'paddock', 'Paddock');
      await tap(
        page.locator('button.cv-target[aria-label*="your creatures"]').locator('visible=true'),
      );
      await waitFor(leftPanel.locator('li.creature-card'));
      await waitFor(page.locator('button.trial-pips'));
      await tools.pause(400);
    },
    check: { place: false },
  },
  {
    screen: 'school',
    state: 'trial-list',
    title: 'The trial list in its popover, from the pips on a creature card',
    ...valley,
    base: 'trial-card',
    server: (game) => {
      schoolWorld(game, 'away', 0, {
        honours: (creatures) => ({
          [creatures[0].id]: TWO_OF_FOUR,
          [creatures[1].id]: BRONZE_HONOUR,
        }),
      });
    },
    reach: async (tools) => {
      const { page, leftPanel, waitFor } = tools;
      await openPlace(tools, 'paddock', 'Paddock');
      await tap(
        page.locator('button.cv-target[aria-label*="your creatures"]').locator('visible=true'),
      );
      await waitFor(leftPanel.locator('li.creature-card'));
      await page.locator('button.trial-pips').first().click();
      await waitFor(page.locator('ul.trial-list'));
      await tools.pause(400);
    },
    check: { place: false },
  },

  // ----- the weekly Visitor -----
  {
    screen: 'visitor',
    state: 'away',
    title: 'Visitor away: the shuttered stall and its sign ("Back Thursday")',
    ...valley,
    server: (game) => {
      visitorWorld(game, false);
    },
    reach: async (tools) => {
      await openPlace(tools, 'visitor', 'Visitor');
      await tools.waitFor(tools.sceneTarget('The sign'));
    },
  },
  {
    screen: 'visitor',
    state: 'away-sign',
    title: 'Visitor away: the sign opened, "The stall is shuttered. Back Thursday."',
    ...valley,
    base: 'away',
    server: (game) => {
      visitorWorld(game, false);
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'visitor', 'Visitor');
      await tap(sceneTarget('The sign'));
      await waitFor(rightPanel.getByText(/The stall is shuttered/).first());
      await tools.pause(400);
    },
  },
  {
    screen: 'visitor',
    state: 'rest',
    title: "Visitor here: the visitor and this week's blueprint on his counter",
    ...valley,
    server: (game) => {
      visitorWorld(game, true);
    },
    reach: async (tools) => {
      await openPlace(tools, 'visitor', 'Visitor');
      await tools.waitFor(tools.sceneTarget('The visitor'));
      await tools.waitFor(tools.sceneTarget("This week's blueprint"));
    },
  },
  {
    screen: 'visitor',
    state: 'picker',
    title: 'Visitor: the reroll step 1, the list of pieces (worn first) in the right drawer',
    ...valley,
    base: 'rest',
    server: (game) => {
      visitorWorld(game, true);
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'visitor', 'Visitor');
      await tap(sceneTarget('The visitor'));
      await waitFor(rightPanel.locator('.item-tile'));
      await tools.pause(500);
    },
  },
  {
    screen: 'visitor',
    state: 'confirm',
    title: 'Visitor: a piece chosen, its odds, price and the one Reroll button',
    ...valley,
    base: 'rest',
    server: (game) => {
      visitorWorld(game, true);
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'visitor', 'Visitor');
      await tap(sceneTarget('The visitor'));
      await waitFor(rightPanel.locator('.item-tile'));
      await rightPanel
        .getByRole('button', { name: /Emberkeeper/ })
        .first()
        .click();
      await waitFor(rightPanel.getByText(/chance of Tier 4 \/ 5/));
      await tools.pause(400);
    },
  },
  {
    screen: 'visitor',
    state: 'result',
    title: 'Visitor: after the reroll, before and after lines and the next price',
    ...valley,
    base: 'rest',
    server: (game) => {
      visitorWorld(game, true);
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'visitor', 'Visitor');
      await tap(sceneTarget('The visitor'));
      await waitFor(rightPanel.locator('.item-tile'));
      await rightPanel
        .getByRole('button', { name: /Emberkeeper/ })
        .first()
        .click();
      await waitFor(rightPanel.locator('button.action-btn', { hasText: /^Reroll/ }));
      await rightPanel
        .locator('button.action-btn', { hasText: /^Reroll/ })
        .first()
        .click();
      await waitFor(rightPanel.getByText('Before', { exact: true }));
      await waitFor(rightPanel.getByText(/Next reroll/));
      await tools.pause(400);
    },
  },
  {
    screen: 'visitor',
    state: 'blueprint',
    title: 'Visitor: the blueprint on the counter opened, its price and the Buy button',
    ...valley,
    base: 'rest',
    server: (game) => {
      visitorWorld(game, true);
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'visitor', 'Visitor');
      await tap(sceneTarget("This week's blueprint"));
      await waitFor(rightPanel.locator('button.action-btn', { hasText: /^Buy/ }));
      await tools.pause(500);
    },
  },
  {
    screen: 'visitor',
    state: 'bought',
    title: 'Visitor: the blueprint bought ("Bought this week.")',
    ...valley,
    base: 'rest',
    server: (game) => {
      visitorWorld(game, true);
    },
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openPlace(tools, 'visitor', 'Visitor');
      await tap(sceneTarget("This week's blueprint"));
      await waitFor(rightPanel.locator('button.action-btn', { hasText: /^Buy/ }));
      await rightPanel.locator('button.action-btn', { hasText: /^Buy/ }).first().click();
      await waitFor(rightPanel.getByText('Bought this week.'));
      await tools.pause(400);
    },
  },

  // ----- the Fairground -----
  {
    screen: 'fair',
    state: 'rest',
    title: 'Fairground with entries open: three stalls, the Prize Stall, the tent and the rules',
    ...valley,
    server: (game) => fairWorld(game, 'games-entries'),
    reach: async (tools) => {
      await openFair(tools);
      await tools.waitFor(tools.page.locator('.vy-in-fairground'), 'attached');
    },
  },
  {
    screen: 'fair',
    state: 'stall',
    title: 'Fairground: a stall opened, its event and its slot in the right drawer',
    ...valley,
    base: 'rest',
    server: (game) => fairWorld(game, 'games-entries'),
    reach: async (tools) => {
      const { rightPanel, waitFor } = tools;
      await openFair(tools);
      await tap(fairTarget(tools, 'Melon Run'));
      await waitFor(rightPanel.locator('.ge-slot'));
      await waitFor(rightPanel.getByText('A giant watermelon is rolling down the hill'));
      await tools.pause(400);
    },
  },
  {
    screen: 'fair',
    state: 'picker',
    title: 'Fairground: the slot opens the creature list as a step, with Back',
    ...valley,
    base: 'rest',
    server: (game) => fairWorld(game, 'games-entries'),
    reach: async (tools) => {
      const { rightPanel, waitFor } = tools;
      await openFair(tools);
      await tap(fairTarget(tools, 'Melon Run'));
      await waitFor(rightPanel.locator('button.ge-slot'));
      await rightPanel.locator('button.ge-slot').first().click();
      await waitFor(rightPanel.locator('[role="option"]'));
      await tools.pause(400);
    },
  },
  {
    screen: 'fair',
    state: 'entered',
    title: 'Fairground with creatures entered: Melon Run one, the team stall full',
    ...valley,
    base: 'rest',
    server: (game) => fairWorld(game, 'games-entries', { entries: FAIR_ENTERED }),
    reach: async (tools) => {
      await openFair(tools);
      await tools.waitFor(tools.page.locator('.fg-stall[data-event="log-carry"] .vy-creature'));
      await tools.pause(300);
    },
  },
  {
    screen: 'fair',
    state: 'locked',
    title: 'Fairground locked: the stands fill, the stalls shut and "Show in ..."',
    ...valley,
    base: 'rest',
    server: (game) =>
      fairWorld(game, 'games-locked', {
        entries: {
          'melon-run': [FAIR_IDS[0]],
          'log-carry': [FAIR_IDS[1], FAIR_IDS[2]],
        },
      }),
    reach: async (tools) => {
      await openFair(tools);
      await tools.waitFor(tools.page.locator('.cv-plate', { hasText: /Show in/ }));
    },
  },
  {
    screen: 'fair',
    state: 'live',
    title: 'Fairground with the show live: the stage takes the picture, standings beside it',
    ...valley,
    server: (game) => fairWorld(game, 'games-show'),
    reach: async (tools) => {
      const { page, waitFor, leftPanel } = tools;
      await openPlace(tools, 'fair', 'Fairground');
      await waitFor(page.locator(':is(.fg-root, .pc-host) .fg-stage .games-show.is-stage'));
      await tools.pause(1800);
      if (tools.wide) await waitFor(leftPanel.locator('.gs-board'));
    },
  },
  {
    screen: 'fair',
    state: 'live-standings',
    title: "Fairground, show live: the standings board (a corner button's page on a phone)",
    ...valley,
    server: (game) => fairWorld(game, 'games-show'),
    reach: async (tools) => {
      const { page, waitFor, leftPanel } = tools;
      await openPlace(tools, 'fair', 'Fairground');
      await waitFor(page.locator(':is(.fg-root, .pc-host) .fg-stage .games-show.is-stage'));
      if (!tools.wide) await page.locator('button.pc-tool[aria-label^="Standings"]').click();
      await waitFor(leftPanel.locator('.gs-board'));
      await tools.pause(1200);
    },
  },
  {
    screen: 'fair',
    state: 'results',
    title: 'Fairground after the show: rosettes on the tent, the Prize Stall shuttered',
    ...valley,
    server: (game) => fairWorld(game, 'games-after'),
    reach: async (tools) => {
      await openFair(tools);
      await tools.waitFor(tools.page.locator('.cv-plate', { hasText: /^Opens / }));
    },
  },
  {
    screen: 'fair',
    state: 'prize-shuttered',
    title: 'Fairground: the shuttered Prize Stall opened, "Opens ..." and no Buy',
    ...valley,
    base: 'results',
    server: (game) => fairWorld(game, 'games-after'),
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openFair(tools);
      await tap(sceneTarget('The Prize Stall is shuttered'));
      await waitFor(rightPanel.getByText(/^Opens /));
      await tools.pause(400);
    },
  },
  {
    screen: 'fair',
    state: 'rules',
    title: "Fairground: the Rules board, the Games' words",
    ...valley,
    base: 'results',
    server: (game) => fairWorld(game, 'games-after'),
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openFair(tools);
      await tap(sceneTarget('The rules'));
      await waitFor(rightPanel.getByText('Good fit').first());
      await tools.pause(400);
    },
  },
  {
    screen: 'fair',
    state: 'medals',
    title: 'Fairground: the Medals cabinet in the left drawer',
    ...valley,
    base: 'results',
    server: (game) => fairWorld(game, 'games-after'),
    reach: async (tools) => {
      const { page, leftPanel, waitFor } = tools;
      await openFair(tools);
      await page.locator('button.pc-tool[aria-label^="Medals"]').click();
      await waitFor(leftPanel.locator('.gm-cabinet'));
      await tools.pause(400);
    },
  },
  {
    screen: 'fair',
    state: 'last-show',
    title: 'Fairground: Last show, the medals per event and Watch the show',
    ...valley,
    base: 'results',
    server: (game) => fairWorld(game, 'games-after'),
    reach: async (tools) => {
      const { page, leftPanel, waitFor } = tools;
      await openFair(tools);
      await page.locator('button.pc-tool[aria-label^="Last show"]').click();
      await waitFor(leftPanel.locator('.gr-row'));
      await waitFor(leftPanel.getByRole('button', { name: /Watch the show/ }));
      await tools.pause(400);
    },
  },
  {
    screen: 'fair',
    state: 'replay',
    title: 'Fairground: the replay of the last show on the stage',
    ...valley,
    server: (game) => fairWorld(game, 'games-after'),
    reach: async (tools) => {
      const { page, leftPanel, waitFor } = tools;
      await openFair(tools);
      await page.locator('button.pc-tool[aria-label^="Last show"]').click();
      await waitFor(leftPanel.getByRole('button', { name: /Watch the show/ }));
      await leftPanel.getByRole('button', { name: /Watch the show/ }).click();
      await waitFor(page.locator('.fg-stage .games-show.is-stage'));
      await tools.pause(1800);
    },
  },
  {
    screen: 'fair',
    state: 'prize-open',
    title: 'Fairground on a Wednesday: the Prize Stall open, its offers with Buy',
    ...valley,
    base: 'results',
    server: (game) => fairWorld(game, 'games-after', { wednesday: true }),
    reach: async (tools) => {
      const { rightPanel, sceneTarget, waitFor } = tools;
      await openFair(tools);
      await tap(sceneTarget('The Prize Stall is open'));
      await waitFor(rightPanel.getByRole('button', { name: 'Buy' }));
      await tools.pause(400);
    },
  },

  // ----- the House (housing on) -----
  {
    screen: 'house',
    state: 'rest',
    title: 'House: the cutaway at rest with its corner buttons',
    ...housing,
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      await openHouse(tools);
    },
  },
  ...[
    ['build', 'Build', 'House: the Build drawer, the parts to add and their prices'],
    ['catalogue', 'Catalogue', 'House: the Catalogue drawer, what is known and owned'],
    ['visit', 'Visit', "House: the Visit drawer, the other players' houses"],
    ['books', 'Books', 'House: the Books drawer (Journal, Stats, Guestbook, Keepsakes)'],
    [
      'journal',
      'Books',
      'House: the Journal, a book of the Books drawer (finds and firsts)',
      /^Journal/,
    ],
    ['stats', 'Books', 'House: the Stats, a book of the Books drawer (the numbers)', /^Stats/],
  ].map(([id, tool, title, book]) => ({
    screen: 'house',
    state: id,
    title,
    ...housing,
    base: 'rest',
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      await openHouse(tools);
      await houseTool(tools.page, tool).click();
      await tools.waitFor(tools.leftPanel);
      if (book !== undefined) {
        await tools.leftPanel.getByRole('button', { name: book }).first().click();
        await tools.waitFor(tools.leftPanel.getByRole('button', { name: /to the books/ }));
      }
      await tools.pause(500);
    },
  })),
  {
    screen: 'house',
    state: 'build-part',
    title: 'House: a part opened in the Build drawer (a step with Back)',
    ...housing,
    base: 'rest',
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      const { page, leftPanel, waitFor } = tools;
      await openHouse(tools);
      await houseTool(page, 'Build').click();
      await waitFor(leftPanel);
      await leftPanel
        .getByRole('button')
        .filter({ hasText: /upper|wing|cellar|garden/i })
        .first()
        .click();
      await tools.pause(600);
    },
  },
  {
    screen: 'house',
    state: 'mailbox',
    title: 'House: the mailbox fixture opened, gifts waiting and the guestbook',
    ...housing,
    base: 'rest',
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openHouse(tools);
      await tap(page.locator('.house-scene button.house-fixture[aria-label^="Mailbox"]'));
      await waitFor(rightPanel);
      await tools.pause(500);
    },
  },
  {
    screen: 'house',
    state: 'workbench',
    title: 'House: the workbench fixture opened',
    ...housing,
    base: 'rest',
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openHouse(tools);
      await tap(page.locator('.house-scene button.house-fixture[aria-label="Workbench"]'));
      await waitFor(rightPanel);
      await tools.pause(500);
    },
  },
  {
    screen: 'house',
    state: 'room',
    title: 'House: a room fills the stage, its looks as a strip under it',
    ...housing,
    base: 'rest',
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      const { page, waitFor } = tools;
      await openHouse(tools);
      await tap(page.locator('.house-scene button.house-room').locator('visible=true'));
      await waitFor(page.locator('.house-focus[data-canvas]'));
      await tools.pause(500);
    },
  },
  {
    screen: 'house',
    state: 'spot',
    title: 'House: a spot of the room tapped, its drawer to place furniture',
    ...housing,
    base: 'room',
    server: (game) => houseWorld(game),
    reach: async (tools) => {
      const { page, rightPanel, waitFor } = tools;
      await openHouse(tools);
      await tap(page.locator('.house-scene button.house-room').locator('visible=true'));
      await waitFor(page.locator('.house-focus[data-canvas]'));
      await tools.pause(400);
      await tap(page.locator('.house-focus button.house-spot'));
      await waitFor(rightPanel);
      await tools.pause(500);
    },
  },
  {
    screen: 'house',
    state: 'poor',
    title: 'House of a player short of everything: the Build drawer with prices out of reach',
    ...housing,
    base: 'rest',
    server: (game) => poorHouse(game, 'poor'),
    reach: async (tools) => {
      await openHouse(tools);
      await houseTool(tools.page, 'Build').click();
      await tools.waitFor(tools.leftPanel);
      await tools.pause(500);
    },
  },
  {
    screen: 'house',
    state: 'empty',
    title: 'The first house: nothing owned, only the cottage to build',
    ...housing,
    base: 'rest',
    server: (game) => poorHouse(game, 'empty'),
    reach: async (tools) => {
      await openHouse(tools);
      await houseTool(tools.page, 'Build').click();
      await tools.waitFor(tools.leftPanel);
      await tools.pause(500);
    },
  },

  // ----- the Gazette (welcome back) -----
  {
    screen: 'gazette',
    state: 'short',
    title: 'Gazette after a short absence: the lead stories and what the valley brought',
    ...firstRun,
    server: (game) => paperWorld(game, 'short absence'),
    reach: paperUp,
  },
  {
    screen: 'gazette',
    state: 'short-choice',
    title: 'Gazette, short absence: the choice at the end ("Push on")',
    ...firstRun,
    server: (game) => paperWorld(game, 'short absence'),
    reach: async (tools) => {
      await paperUp(tools);
      await tools.page
        .locator('.gz-choice')
        .first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await tools.pause(500);
    },
  },
  {
    screen: 'gazette',
    state: 'long',
    title: 'Gazette after a long absence: the lead stories',
    ...firstRun,
    server: (game) => paperWorld(game, 'long absence'),
    reach: paperUp,
  },
  {
    screen: 'gazette',
    state: 'market-open',
    title: 'Gazette leading with the Market opening',
    ...firstRun,
    server: (game) => paperWorld(game, 'market'),
    reach: paperUp,
  },
  {
    screen: 'gazette',
    state: 'graduation',
    title: 'Gazette telling a graduation at the School, with the teacher and the lesson',
    ...firstRun,
    server: (game) => paperWorld(game, 'graduation'),
    reach: paperUp,
  },

  // ----- the first run -----
  {
    screen: 'first-run',
    state: 'starter',
    title: 'A brand-new player: the starter pick',
    ...firstRun,
    server: (game) => {
      const chosen = game.baseState.creatures[0];
      game.setState({
        starterChosen: false,
        creatures: [],
        pending: [],
        loungerId: null,
        loungeXp: {},
        attention: null,
      });
      game.answerOverride.set('/api/starter', () => {
        game.setState({ creatures: [chosen], pending: [], loungerId: null, loungeXp: {} });
        return {
          state: {
            ...game.baseState,
            creatures: [chosen],
            pending: [],
            loungerId: null,
            loungeXp: {},
            awayRewards: null,
          },
        };
      });
    },
    reach: async ({ page, waitFor, pause }) => {
      await waitFor(page.getByRole('button', { name: /^Choose / }));
      await pause(400);
    },
    check: { place: false },
  },
  {
    screen: 'first-run',
    state: 'valley-one',
    title: 'The valley right after the starter pick, with one creature',
    ...firstRun,
    server: (game) => {
      const chosen = game.baseState.creatures[0];
      game.setState({
        starterChosen: false,
        creatures: [],
        pending: [],
        loungerId: null,
        loungeXp: {},
        attention: null,
      });
      game.answerOverride.set('/api/starter', () => {
        game.setState({ creatures: [chosen], pending: [], loungerId: null, loungeXp: {} });
        return {
          state: {
            ...game.baseState,
            creatures: [chosen],
            pending: [],
            loungerId: null,
            loungeXp: {},
            awayRewards: null,
          },
        };
      });
    },
    reach: async ({ page, waitFor, pause }) => {
      const options = page.getByRole('button', { name: /^Choose / });
      await waitFor(options);
      await options.first().click();
      await waitFor(page.locator(VALLEY_MAP), 'attached');
      await waitFor(page.locator('section[aria-label="Your creatures"] button'));
      await pause(600);
    },
    check: { scene: '.vy-valley', targets: 'button[data-place]', pans: true },
  },

  // ----- How to play and Settings -----
  {
    screen: 'howto',
    state: 'top',
    title: 'How to play from Settings: the top of the page',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: openHowTo,
    check: { place: false },
  },
  {
    screen: 'howto',
    state: 'combat',
    title: 'How to play: the combat section',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: async (tools) => {
      await openHowTo(tools);
      await howToSection(tools, /fight|combat|battle|raid/i);
    },
    check: { place: false },
  },
  {
    screen: 'howto',
    state: 'valley',
    title: 'How to play: the valley sections (A day in the valley)',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: async (tools) => {
      await openHowTo(tools);
      await howToSection(tools, /day in the valley/i);
    },
    check: { place: false },
  },
  {
    screen: 'howto',
    state: 'house',
    title: 'How to play: the Your House section',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: async (tools) => {
      await openHowTo(tools);
      await howToSection(tools, /house/i);
    },
    check: { place: false },
  },
  {
    screen: 'settings',
    state: 'top',
    title: 'Settings from the HUD cog: Help, the notice board and Fights',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: openSettings,
    check: { place: false },
  },
  {
    screen: 'settings',
    state: 'fights',
    title: 'Settings: the Fights section scrolled to the top',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: async (tools) => {
      await openSettings(tools);
      await settingsSection(tools, /^Fights/);
    },
    check: { place: false },
  },
  {
    screen: 'settings',
    state: 'end',
    title: 'Settings: the foot of the page (Discord DMs when the game offers them)',
    ...firstRun,
    server: (game) => restingWorld(game),
    reach: async (tools) => {
      await openSettings(tools);
      await tools.page
        .locator('section.settings-section')
        .last()
        .evaluate((el) => el.scrollIntoView({ block: 'end' }));
      await tools.pause(400);
    },
    check: { place: false },
  },
];
