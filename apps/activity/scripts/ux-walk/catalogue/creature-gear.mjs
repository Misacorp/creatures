/**
 * The creature page, the bag, the item card and the pickers (owner: combat). Every state is the real game on the captured fixtures,
 * reached the way a player does: the Paddock's creature drawer, the Creatures list, the tray, the Forge's bag, the Cave's team.
 * A state that cannot be reached that way says "workbench" in its title.
 *
 * The roster is the fixture of combat v2 (five creatures with Knacks, talent books and stats), wearing the pieces of the gear
 * fixture: `world` puts both in the game's answers, and a state changes either before it does.
 */
/* global getComputedStyle, structuredClone */

const area = 'creature-gear';
const owner = 'combat';

const clone = (value) => structuredClone(value);

/** The creatures of the walk, by role: the one that wears a full set, a half set, nothing, a rare with a locked third slot, a big one. */
const FULL = 0;
const HALF = 1;
const BARE = 2;

/** The ids of the gear fixture's wearers, mapped to the walk's creatures. */
const WEARERS = {
  '00000000-0000-4000-8500-000000000007': FULL,
  '00000000-0000-4000-8500-000000000008': FULL,
  '00000000-0000-4000-8500-000000000005': FULL,
  '00000000-0000-4000-8500-000000000001': HALF,
  '00000000-0000-4000-8500-000000000009': HALF,
};

let serial = 100;
/** A bag item of a base, made from a piece of the fixture so every field is the server's shape. */
export function piece(template, base, rarity, level, extra = {}) {
  serial += 1;
  const item = clone(template);
  return {
    ...item,
    id: `00000000-0000-4000-8500-${String(serial).padStart(12, '0')}`,
    baseId: base.id,
    slot: base.slot,
    tag: base.tag,
    rarity,
    itemLevel: level,
    equippedOn: null,
    ...extra,
  };
}

/** Bases for the pieces a state adds (a set piece, other slots), with the tag the content gives them. */
const BASES = {
  cowl: { id: 'tidepool-cowl', slot: 'hat', tag: 'tide' },
  stole: { id: 'tidepool-stole', slot: 'scarf', tag: 'tide' },
  locket: { id: 'tidepool-locket', slot: 'charm', tag: 'tide' },
  bonnet: { id: 'forge-warm-bonnet', slot: 'hat', tag: 'ember' },
  sash: { id: 'forge-warm-sash', slot: 'scarf', tag: 'ember' },
  cap: { id: 'trail-cap', slot: 'hat', tag: 'neutral' },
  kelp: { id: 'kelp-cap', slot: 'hat', tag: 'neutral' },
  shawl: { id: 'bark-shawl', slot: 'scarf', tag: 'neutral' },
  crown: { id: 'emberkeepers-crown', slot: 'hat', tag: 'ember' },
};

/**
 * The game's answers for a roster and a bag. `edit({ creatures, gear, tools })` changes them before they are served (the worn
 * pieces of every creature follow the items' `equippedOn`, whatever `edit` does). Returns what it served.
 */
export function world(game, edit = () => undefined) {
  const creatures = game
    .fixture('v2-state')
    .creatures.map((c) => ({ ...c, busy: null, away: false }));
  const gear = game.fixture('gear-state');
  for (const item of gear.items) {
    const at = WEARERS[item.id];
    item.equippedOn = at === undefined ? null : creatures[at].id;
  }
  const served = { creatures, gear, game };
  edit(served);
  for (const c of creatures)
    c.gear = gear.items
      .filter((i) => i.equippedOn === c.id)
      .map((i) => ({
        id: i.id,
        baseId: i.baseId,
        slot: i.slot,
        rarity: i.rarity,
        itemLevel: i.itemLevel,
      }));
  gear.inventory = { ...gear.inventory, used: Math.min(gear.items.length, gear.inventory.cap) };
  game.stores.scouts.seats = served.seats ?? [];
  game.stores.scouts.ids = creatures.map((c) => c.id);
  if (served.anvils !== undefined) game.stores.forgeState.anvils = served.anvils;
  // The Forge says "Bag: n / cap" from its own block of the valley's answer.
  const valley = game.valleyBlock();
  valley.forge = {
    ...valley.forge,
    bag: { count: gear.inventory.used, cap: gear.inventory.cap },
  };
  game.setState({
    creatures,
    valley,
    ...(served.balances === undefined ? {} : { balances: served.balances }),
  });
  game.answerOverride.set('/api/gear', () => gear);
  return served;
}

/** The level a creature is set to, with its talent slots open or locked as the rules have them (a second slot opens at 20). */
export function atLevel(c, level) {
  c.level = level;
  c.exp = 0;
  for (const s of c.talentsV2.slots) {
    s.open = level >= s.opensAt;
    if (!s.open) s.talent = null;
  }
  for (const b of c.talentsV2.book)
    if (b.slot !== null && !c.talentsV2.slots[b.slot - 1].open) b.slot = null;
}

/** Many pieces for a long bag (a mix of slots and rarities). */
function manyPieces(gear, count) {
  const template = gear.items[0];
  const bases = Object.values(BASES);
  const rarities = ['common', 'common', 'rare', 'epic'];
  for (let n = 0; n < count; n += 1)
    gear.items.push(
      piece(template, bases[n % bases.length], rarities[n % rarities.length], 3 + (n % 14)),
    );
}

// --- Reaching things the way a player does ------------------------------------------------------------------------

/** A creature of the Paddock, by the name on its plate. */
const roamer = ({ page }, name) =>
  page.locator(`button.cv-target[aria-label^="${name}"]`).locator('visible=true').first();

/** The Paddock, a tap on the creature: it opens in the right drawer (a page on a phone). */
async function paddockCreature(tools, name) {
  await tools.open('paddock', 'Paddock');
  await tools.waitFor(tools.page.locator('button.cv-target').locator('visible=true'));
  await tools.pause(400);
  if ((await roamer(tools, name).count()) > 0) {
    await roamer(tools, name).evaluate((el) => el.click());
  } else {
    // A small window draws only some of the creatures: the rest are behind "+N more", in the Creatures list.
    await tools.page
      .locator('button.cv-target[aria-label*="your creatures"]')
      .locator('visible=true')
      .first()
      .click();
    await tools.waitFor(listCard(tools, name));
    await listCard(tools, name).scrollIntoViewIfNeeded();
    await listCard(tools, name).click();
  }
  await tools.waitFor(tools.page.locator('.pc-side .creature-page, .pc-page .creature-page'));
  await tools.pause(300);
}

/** The creature's page, a step of the same drawer. */
async function paddockPage(tools, name) {
  await paddockCreature(tools, name);
  await tools.waitFor(tools.rightPanel.locator('.creature-page'));
  await tools.waitFor(tools.rightPanel.locator('.creature-page'));
  await tools.pause(300);
}

/** The Creatures list: the Paddock's left drawer (a page on a phone). */
async function creaturesList(tools) {
  const { page, waitFor } = tools;
  await tools.open('paddock', 'Paddock');
  const button = page
    .locator('button.cv-target[aria-label*="your creatures"]')
    .locator('visible=true');
  await waitFor(button);
  await button.first().evaluate((el) => el.click());
  await waitFor(tools.leftPanel.locator('li.creature-card'));
  await tools.pause(300);
}

/** A tap on a creature of the tray under the map: the game walks to its place (the Paddock for a resting creature) with it in hand. */
async function trayTap(tools) {
  const { page, waitFor } = tools;
  await waitFor(page.locator('ul[aria-label="The valley"]'), 'attached');
  const card = page.locator('section[aria-label="Your creatures"] button').first();
  await waitFor(card);
  await card.click();
  await waitFor(tools.heading('Paddock'));
  await tools.pause(600);
}

/** A card of the Creatures list, by the creature's name. */
const listCard = (tools, name) =>
  tools.leftPanel.locator(`li.creature-card[aria-label^="${name}"]`).first();

/** The creature's page from a card of the Creatures list. */
async function listPage(tools, name) {
  await creaturesList(tools);
  await listCard(tools, name).scrollIntoViewIfNeeded();
  await listCard(tools, name).click();
  await tools.waitFor(tools.page.locator('.pc-side .creature-page, .pc-page .creature-page'));
  await tools.pause(300);
}

/**
 * Scrolls a part of the creature's page (the heading with this text) to the top of its drawer, moving only the drawer's own scroller
 * (never the window, which would be a page scroll of the game). `'end'` scrolls the drawer to its bottom.
 */
async function toPart(tools, title) {
  // The page is the right drawer's from the Paddock and the left drawer's from the Creatures list (a page on a phone either way).
  const panel = tools.page
    .locator('.pc-side:has(.creature-page), .pc-page:has(.creature-page)')
    .first();
  const heading =
    title === 'end'
      ? panel.locator('.creature-page').first()
      : panel.locator('h3, button', { hasText: title }).first();
  await tools.waitFor(heading);
  await heading.evaluate((el, last) => {
    let box = el.parentElement;
    while (
      box !== null &&
      !(
        box.scrollHeight > box.clientHeight + 4 &&
        /auto|scroll/.test(getComputedStyle(box).overflowY)
      )
    )
      box = box.parentElement;
    if (box === null) return;
    box.scrollTop = last
      ? box.scrollHeight
      : box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }, title === 'end');
  await tools.pause(300);
}

/** A button of the open creature page by the start of its name. */
const pageButton = ({ rightPanel }, name) => rightPanel.getByRole('button', { name }).first();

// --- Creature ----------------------------------------------------------------------------------------------------

const creatureStates = [
  {
    state: 'paddock-drawer',
    title: 'Creature: a tap in the Paddock opens it in the right drawer (a page on a phone)',
    server: (game) => world(game),
    reach: (t) => paddockCreature(t, 'Voltaro'),
  },
  {
    state: 'page-top',
    title: 'Creature page from the Paddock: header, stats (a full set worn)',
    server: (game) => world(game),
    reach: (t) => paddockPage(t, 'Voltaro'),
  },
  {
    state: 'page-gear-worn',
    title: 'Creature page: Gear with all three slots worn',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'Gear');
    },
  },
  {
    state: 'page-gear-mixed',
    title: 'Creature page: Gear with a worn hat and charm and an empty scarf',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Fogwyrm');
      await toPart(t, 'Gear');
    },
  },
  {
    state: 'page-gear-empty',
    title: 'Creature page: Gear with every slot empty',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Magmole');
      await toPart(t, 'Gear');
    },
  },
  {
    state: 'page-gear-set',
    title: 'Creature page: Gear that wears a set (two Tidepool pieces)',
    server: (game) =>
      world(game, ({ gear, creatures }) => {
        const template = gear.items[0];
        const wearer = creatures[BARE].id;
        gear.items.push(piece(template, BASES.cowl, 'rare', 8, { equippedOn: wearer }));
        gear.items.push(piece(template, BASES.stole, 'rare', 8, { equippedOn: wearer }));
      }),
    reach: async (t) => {
      await paddockPage(t, 'Magmole');
      await toPart(t, 'Gear');
    },
  },
  {
    state: 'page-knack',
    title: 'Creature page: Knack, saved (its closed slot)',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'Knack');
    },
  },
  {
    state: 'page-talents',
    title: 'Creature page: Talents, one filled, one empty',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'Talents');
    },
  },
  {
    state: 'page-talents-three',
    title: 'Creature page: Talents of a rare, a third slot not open yet',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Tempestray');
      await toPart(t, 'Talents');
    },
  },
  {
    state: 'page-about',
    title: 'Creature page: About, rename and note at the bottom',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'end');
    },
  },
  {
    state: 'page-honour',
    title: 'Creature page: a creature with a Bronze honour and a trial ticked',
    server: (game) => {
      const { creatures } = world(game);
      game.stores.trialsState.on = true;
      game.stores.trialsState.byId = {
        [creatures[FULL].id]: { honour: 1, tier: 2, boxes: [true, false, false], ready: false },
      };
      game.setState({ creatures, valley: game.valleyBlock() });
    },
    reach: (t) => paddockPage(t, 'Voltaro'),
  },
  {
    state: 'page-evolve-ready',
    title: 'Creature page: ready to evolve (the Evolve button under the name)',
    server: (game) =>
      world(game, ({ creatures }) => {
        const c = creatures[BARE];
        c.species = 'zipmouse';
        c.line = 'zipmouse';
        c.nickname = null;
        c.knownKnacks = c.knownKnacks.slice(0, 2);
        c.knack = 'zoom';
        atLevel(c, 15);
        c.evolution = {
          toSpecies: 'voltaro',
          level: 15,
          essence: 20,
          available: true,
          alt: { toSpecies: 'ohmouse' },
        };
      }),
    reach: async (t) => {
      await paddockPage(t, 'Zipmouse');
    },
  },
  {
    state: 'evolve-step',
    title: 'Creature: the Evolve step of the same drawer (forms to choose)',
    server: (game) =>
      world(game, ({ creatures }) => {
        const c = creatures[BARE];
        c.species = 'zipmouse';
        c.line = 'zipmouse';
        c.knownKnacks = c.knownKnacks.slice(0, 2);
        c.knack = 'zoom';
        atLevel(c, 15);
        c.evolution = {
          toSpecies: 'voltaro',
          level: 15,
          essence: 20,
          available: true,
          alt: { toSpecies: 'ohmouse' },
        };
      }),
    reach: async (t) => {
      await paddockPage(t, 'Zipmouse');
      await pageButton(t, /^Evolve/).click();
      await t.waitFor(t.rightPanel.locator('.evolve-forms'));
      await t.pause(300);
    },
  },
  {
    state: 'page-shiny',
    title: 'Creature page: a shiny',
    server: (game) =>
      world(game, ({ creatures }) => {
        creatures[FULL].shiny = true;
      }),
    reach: (t) => paddockPage(t, 'Voltaro'),
  },
  {
    state: 'page-low-level',
    title: 'Creature page: level 3, gear slots and the second talent slot locked',
    server: (game) =>
      world(game, ({ creatures, gear }) => {
        atLevel(creatures[BARE], 3);
        creatures[BARE].statsV2 = { ...creatures[BARE].statsV2, hp: 70, atk: 20 };
        // The bag keeps only what a level-3 creature may wear.
        gear.slotOpens = { hat: 1, scarf: 7, charm: 13 };
      }),
    reach: async (t) => {
      await paddockPage(t, 'Magmole');
      await toPart(t, 'Gear');
    },
  },
  {
    state: 'page-max-level',
    title: 'Creature page: at its top level (30), all slots open and filled',
    server: (game) =>
      world(game, ({ creatures }) => {
        const c = creatures[FULL];
        atLevel(c, 30);
        c.levelCap = 30;
        c.exp = 0;
        c.expNeeded = 0;
        c.ribbons = 3;
        c.nextUnlock = null;
      }),
    reach: (t) => paddockPage(t, 'Voltaro'),
  },
  {
    state: 'creatures-list',
    title: "Creatures list: the Paddock's left drawer (a page on a phone)",
    server: (game) => world(game),
    reach: (t) => creaturesList(t),
  },
  {
    state: 'from-list-page',
    title:
      'Creature page from a card of the Creatures list: it opens in place of the list, with Back and Prev / Next',
    server: (game) => world(game),
    reach: (t) => listPage(t, 'Voltaro'),
  },
  {
    state: 'from-list-gear',
    title: 'Creature page from the Creatures list, scrolled to Gear (Fogwyrm, a half set)',
    server: (game) => world(game),
    reach: async (t) => {
      await listPage(t, 'Fogwyrm');
      await toPart(t, 'Gear');
    },
  },
  {
    state: 'from-tray-paddock',
    title: 'Creature from the tray: a tap on a card under the map takes it to the Paddock in hand',
    server: (game) => world(game),
    reach: async (t) => {
      await trayTap(t);
    },
  },
  {
    state: 'from-tray-drawer',
    title: 'Creature from the tray: in the Paddock, a tap on it opens the right drawer',
    server: (game) => world(game),
    reach: async (t) => {
      await trayTap(t);
      await roamer(t, 'Voltaro').evaluate((el) => el.click());
      await t.waitFor(t.rightPanel.locator('.creature-page'));
      await t.pause(300);
    },
  },
];

// --- Pickers opened from the creature page -----------------------------------------------------------------------

/** Opens the gear picker of a slot on a creature's page (from the Paddock), `button` being the start of the slot's name. */
async function gearPicker(tools, who, slot, then) {
  await paddockPage(tools, who);
  await toPart(tools, 'Gear');
  await tools.rightPanel
    .getByRole('button', { name: new RegExp(`^${slot}: `) })
    .first()
    .click();
  await tools.waitFor(tools.page.locator(':is(.picker-drawer, .ps-step)'));
  await tools.pause(300);
  if (then !== undefined) await then(tools);
}

/** Taps a tile of the open picker, by the start of its name. */
const tapTile = async (tools, name) => {
  await tools.page
    .locator(`:is(.picker-drawer, .ps-step) button.item-tile[aria-label^="${name}"]`)
    .first()
    .click();
  await tools.pause(400);
};

/** A guard-only charm and a high-level hat in the bag, a piece Fogwyrm wears: what the picker greys out. */
const gearPickerStates = [
  {
    state: 'empty-slot',
    title: 'Gear picker: opened from an empty hat slot (Magmole), the hats of the bag',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Magmole', 'Hat'),
  },
  {
    state: 'empty-slot-picked',
    title:
      'Gear picker: an item picked for the empty slot (detail panel, Equip, Compare against nothing)',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Magmole', 'Hat', (x) => tapTile(x, 'Thundercap')),
  },
  {
    state: 'replace-worn',
    title: 'Gear picker: opened from a worn hat (Voltaro), the worn piece first',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Voltaro', 'Hat'),
  },
  {
    state: 'replace-compare',
    title: 'Gear picker: another hat picked while one is worn (Compare on: gains and losses)',
    server: (game) => world(game),
    reach: (t) =>
      gearPicker(t, 'Voltaro', 'Hat', async (x) => {
        await tapTile(x, 'Thundercap');
        const compare = x.page
          .locator(':is(.picker-drawer, .pc-side, .pc-page) [role="switch"]')
          .first();
        if ((await compare.getAttribute('aria-checked')) !== 'true') await compare.click();
        await x.pause(400);
      }),
  },
  {
    state: 'worn-detail',
    title: 'Gear picker: the worn piece picked (Take off)',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Voltaro', 'Hat', (x) => tapTile(x, "Emberkeeper's Crown")),
  },
  {
    state: 'take-from-other',
    title: 'Gear picker: a hat another creature wears (greyed, "Take from Fogwyrm")',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Magmole', 'Hat', (x) => tapTile(x, 'Trail Cap')),
  },
  {
    state: 'blocked',
    title:
      'Gear picker: charms for a creature that cannot wear them all (a Guard-only bell, level needs)',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Magmole', 'Charm'),
  },
  {
    state: 'blocked-picked',
    title: 'Gear picker: a blocked charm picked (the reason where Equip would be)',
    server: (game) => world(game),
    reach: (t) => gearPicker(t, 'Magmole', 'Charm', (x) => tapTile(x, "Warden's Bell")),
  },
  {
    state: 'nothing-fits',
    title: 'Gear picker: no scarf in the bag at all (the empty state)',
    server: (game) =>
      world(game, ({ gear }) => {
        gear.items = gear.items.filter((i) => i.slot !== 'scarf' || i.equippedOn !== null);
      }),
    reach: (t) => gearPicker(t, 'Magmole', 'Scarf'),
  },
  {
    state: 'nothing-fits-worn',
    title: 'Gear picker: only the worn piece fits (Fogwyrm, scarf slot empty, bag without scarves)',
    server: (game) =>
      world(game, ({ gear }) => {
        gear.items = gear.items.filter((i) => i.slot !== 'scarf');
      }),
    reach: (t) => gearPicker(t, 'Fogwyrm', 'Scarf'),
  },
];

/** Gives Voltaro's book more talents (learned or not, one golden, one that does nothing for it). */
function bookOf(creature) {
  const book = creature.talentsV2.book;
  const own = book[0];
  const extra = (id, name, text, flags) => ({
    ...own,
    id,
    name,
    text,
    learned: false,
    slot: null,
    golden: false,
    idle: false,
    ...flags,
  });
  book.push(
    extra('quick-study', 'Quick Study', '+12% Attack when it {Marks} a foe.', {}),
    extra('gilded-paws', 'Gilded Paws', '+30% on its hits while a creature is {Beside} it.', {
      golden: true,
    }),
    extra('tide-caller', 'Tide Caller', 'Its {Steam} lasts one turn longer.', { idle: true }),
  );
  creature.talentsV2.learnBait = 10;
}

async function talentBook(tools, who, slot, then) {
  await paddockPage(tools, who);
  await toPart(tools, 'Talents');
  await tools.rightPanel
    .getByRole('button', { name: new RegExp(`^Talent slot ${slot}: `) })
    .first()
    .click();
  await tools.waitFor(tools.page.locator(':is(.book-drawer, .ps-step)'));
  await tools.pause(300);
  if (then !== undefined) await then(tools);
}

const talentPickerStates = [
  {
    state: 'chips-closed',
    title: 'Talent picker: the slots closed on the page (one filled, one empty)',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'Talents');
    },
  },
  {
    state: 'book-empty-slot',
    title: 'Talent picker: the book opened from the empty slot 2',
    server: (game) => world(game, ({ creatures }) => bookOf(creatures[FULL])),
    reach: (t) => talentBook(t, 'Voltaro', 2),
  },
  {
    state: 'book-filled-slot',
    title: 'Talent picker: the book opened from slot 1 (its talent in use)',
    server: (game) => world(game, ({ creatures }) => bookOf(creatures[FULL])),
    reach: (t) => talentBook(t, 'Voltaro', 1),
  },
  {
    state: 'book-short',
    title: 'Talent picker: the book while the acorns are short (Learn off, one line says so)',
    server: (game) =>
      world(game, (served) => {
        bookOf(served.creatures[FULL]);
        served.balances = { ...game.baseState.balances, bait: 3 };
      }),
    reach: (t) => talentBook(t, 'Voltaro', 2),
  },
  {
    state: 'book-single',
    title: 'Talent picker: a book of one talent (the fixture as it is)',
    server: (game) => world(game),
    reach: (t) => talentBook(t, 'Magmole', 2),
  },
  {
    state: 'keyword-popover',
    title: 'Talent picker: a keyword chip of a talent opened as its popover (over the drawer)',
    server: (game) => world(game, ({ creatures }) => bookOf(creatures[FULL])),
    reach: async (t) => {
      await talentBook(t, 'Voltaro', 2);
      await t.page.locator('.book-list button.tag, .book-list .tag button').first().click();
      await t.pause(500);
    },
  },
  {
    state: 'locked-slot',
    title: 'Talent picker: a rare with a third slot not open yet (locked, not a button)',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Tempestray');
      await toPart(t, 'Talents');
    },
  },
];

async function knackPicker(tools, who, then) {
  await paddockPage(tools, who);
  await toPart(tools, 'Knack');
  await tools.rightPanel
    .getByRole('button', { name: /^Knack: / })
    .first()
    .click();
  await tools.waitFor(tools.page.locator(':is(.knack-drawer, .ps-step)'));
  await tools.pause(300);
  if (then !== undefined) await then(tools);
}

const knackPickerStates = [
  {
    state: 'closed-saved',
    title: 'Knack picker: the Knack section closed, a Knack saved',
    server: (game) => world(game),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'Knack');
    },
  },
  {
    state: 'closed-none',
    title: 'Knack picker: the Knack section closed, none chosen',
    server: (game) =>
      world(game, ({ creatures }) => {
        creatures[FULL].knack = null;
      }),
    reach: async (t) => {
      await paddockPage(t, 'Voltaro');
      await toPart(t, 'Knack');
    },
  },
  {
    state: 'open',
    title: 'Knack picker: open over the creature page (the saved one ringed)',
    server: (game) => world(game),
    reach: (t) => knackPicker(t, 'Voltaro'),
  },
  {
    state: 'open-none',
    title: 'Knack picker: open with None saved',
    server: (game) =>
      world(game, ({ creatures }) => {
        creatures[FULL].knack = null;
      }),
    reach: (t) => knackPicker(t, 'Voltaro'),
  },
  {
    state: 'open-four',
    title: 'Knack picker: a creature that knows four Knacks (Tempestray)',
    server: (game) => world(game),
    reach: (t) => knackPicker(t, 'Tempestray'),
  },
  {
    state: 'locked',
    title: 'Knack picker: a pick after the creature fought this weekend (the locked line)',
    server: (game) =>
      world(game, ({ creatures, game: g }) => {
        for (const c of creatures)
          g.answerOverride.set(`/api/creatures/${c.id}/knack`, () => ({
            refuse: 409,
            error: 'locked',
          }));
      }),
    reach: async (t) => {
      await knackPicker(t, 'Voltaro');
      await t.page
        .locator(':is(.knack-drawer, .ps-step) button', { hasText: 'Double Mark' })
        .first()
        .click();
      await t.waitFor(t.page.locator(':is(.knack-drawer, .ps-step) :is([role="alert"], .alert)'));
      await t.pause(300);
    },
  },
];

// --- The bag and the item card -----------------------------------------------------------------------------------

/** The world with the answers the bag's flows ask for: the dismantle and craft previews and the lock check. */
function bagWorld(game, edit) {
  const served = world(game, edit);
  game.answerOverride.set('/api/workshop/preview', (request) => {
    const body = JSON.parse(request.postData() ?? '{}');
    if (body.kind === 'craft') {
      const craft = game.fixture('workshop-preview-craft');
      craft.result.creatureId = body.creatureId;
      craft.result.blueprintId = body.blueprintId;
      return craft;
    }
    const preview = game.fixture('workshop-preview-dismantle');
    preview.result.creatureId = body.creatureId;
    preview.result.items = served.gear.items
      .filter((i) => (body.itemIds ?? []).includes(i.id))
      .map((i) => ({ id: i.id, baseId: i.baseId, rarity: i.rarity, itemLevel: i.itemLevel }));
    return preview;
  });
  game.answerOverride.set('/api/gear/dismantle-check', () => game.fixture('gear-dismantle-check'));
  return served;
}

/** The Forge's chest, opened: the bag in the left drawer (a page on a phone). */
async function bagOpen(tools) {
  await tools.open('forge', 'Forge');
  await tools.waitFor(tools.sceneTarget('The bag'));
  await tools.sceneTarget('The bag').evaluate((el) => el.click());
  await tools.waitFor(tools.leftPanel.getByText(/Bag: \d+ \/ \d+/));
  await tools.pause(400);
}

/** A tile of the open bag, by the start of its name. */
const bagTile = (tools, name) =>
  tools.leftPanel.locator(`.bag-grid button.item-tile[aria-label^="${name}"]`).first();

/** Selects pieces of the open bag by their place in the grid (the corner box shows on hover only, so the click is the page's own). */
async function selectPieces(tools, ...places) {
  const checks = tools.leftPanel.locator('.select-check');
  await tools.waitFor(checks, 'attached');
  for (const at of places) await checks.nth(at).evaluate((el) => el.click());
  await tools.waitFor(tools.page.locator('.bulk-bar'));
  await tools.pause(300);
}

/** An item's card from the bag: beside the list on a wide window, a page of its own on a phone. */
async function bagCard(tools, name) {
  await bagOpen(tools);
  await bagTile(tools, name).scrollIntoViewIfNeeded();
  await bagTile(tools, name).click();
  await tools.waitFor(tools.page.locator('.pc-side .item-detail, .pc-page .item-detail'));
  await tools.pause(500);
}

/** Extra pieces for the bag: a Tidepool set (two worn by Magmole, one in the bag), a festival piece, a long-named epic. */
function setPieces(gear, creatures) {
  const template = gear.items[0];
  const wearer = creatures[BARE].id;
  gear.items.push(piece(template, BASES.cowl, 'rare', 8, { equippedOn: wearer }));
  gear.items.push(piece(template, BASES.stole, 'rare', 8, { equippedOn: wearer }));
  gear.items.push(piece(template, BASES.locket, 'epic', 8));
  gear.items.push(
    piece(template, { id: 'festival-hearth-scarf', slot: 'scarf', tag: 'ember' }, 'common', 6),
  );
}

/** What opens beside the list on a wide window shows no Back head and no Prev / Next row; on a phone the card has both. */
const CARD_BESIDE = {
  absent: ['.pc-side .ps-step .drill-head', '.pc-side .ps-step .drill-head .flip-nav-compact'],
};
const CARD_IN_PLACE = {
  present: ['.pc-page .ps-step .drill-head', '.pc-page .ps-step .drill-head .flip-nav-compact'],
};
const WIDE = ['desktop', 'hd'];
const NARROW = ['phone-360', 'phone-412', 'popout'];

const bagStates = [
  {
    state: 'rest',
    title: 'Bag at rest: the fixture’s eight pieces, count against the cap',
    server: (game) => bagWorld(game),
    reach: bagOpen,
  },
  {
    state: 'empty',
    title: 'Bag with nothing in it ("Your bag is empty.")',
    server: (game) =>
      bagWorld(game, ({ gear }) => {
        for (const i of gear.items) i.equippedOn = null;
        gear.items = [];
      }),
    reach: bagOpen,
  },
  {
    state: 'many',
    title: 'Bag with many pieces (40), the grid scrolls',
    server: (game) => bagWorld(game, ({ gear }) => manyPieces(gear, 32)),
    reach: bagOpen,
  },
  {
    state: 'full',
    title: 'Bag full (60 of 60): the notice above the grid and the forge’s chest marked full',
    server: (game) => bagWorld(game, ({ gear }) => manyPieces(gear, 52)),
    reach: bagOpen,
  },
  {
    state: 'tools-open',
    title: 'Bag with "Filter and sort" open',
    server: (game) => bagWorld(game, ({ gear }) => manyPieces(gear, 12)),
    reach: async (t) => {
      await bagOpen(t);
      await t.leftPanel.getByRole('button', { name: /Filter and sort/ }).click();
      await t.pause(400);
    },
  },
  {
    state: 'filtered',
    title: 'Bag filtered to Rare hats (the fold says how many of the bag it shows)',
    server: (game) => bagWorld(game, ({ gear }) => manyPieces(gear, 12)),
    reach: async (t) => {
      await bagOpen(t);
      await t.leftPanel.getByRole('button', { name: /Filter and sort/ }).click();
      await t.leftPanel.getByRole('button', { name: 'Rare', exact: true }).first().click();
      await t.leftPanel.getByRole('button', { name: 'Hat', exact: true }).first().click();
      await t.pause(400);
    },
  },
  {
    state: 'filter-none',
    title: 'Bag with a filter nothing matches ("Nothing in the bag matches the filter.")',
    server: (game) =>
      bagWorld(game, ({ gear }) => {
        gear.items = gear.items.filter((i) => i.rarity !== 'epic');
      }),
    reach: async (t) => {
      await bagOpen(t);
      await t.leftPanel.getByRole('button', { name: /Filter and sort/ }).click();
      await t.leftPanel.getByRole('button', { name: 'Epic', exact: true }).first().click();
      await t.pause(400);
    },
  },
  {
    state: 'select-two',
    title: 'Bag with two pieces selected: the bulk bar with its count and Dismantle',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagOpen(t);
      await selectPieces(t, 0, 1);
    },
  },
  {
    state: 'dismantle-worn',
    title: 'Bag: Dismantle with a worn piece selected (the "Worn items" warning first)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagOpen(t);
      await selectPieces(t, 5, 6);
      await t.page.locator('.bulk-bar').getByRole('button', { name: 'Dismantle' }).click();
      await t.pause(800);
    },
  },
  {
    state: 'dismantle-who',
    title: 'Bag: Dismantle with two spare pieces (who takes them apart: the creature list)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagOpen(t);
      await selectPieces(t, 1, 6);
      await t.page.locator('.bulk-bar').getByRole('button', { name: 'Dismantle' }).click();
      await t.pause(800);
    },
  },
  {
    state: 'plans',
    title: 'The plans: the blueprints the player knows (from the workbench in the Forge)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await t.open('forge', 'Forge');
      await t.waitFor(t.sceneTarget('The plans'));
      await t.sceneTarget('The plans').evaluate((el) => el.click());
      await t.waitFor(t.page.locator('#ws-blueprints, [aria-label="Blueprints"]'));
      await t.pause(500);
    },
  },
];

const itemStates = [
  {
    state: 'beside-list',
    title: 'Item card beside the bag (wide): the slim card, no Back head and no Prev / Next',
    sizes: WIDE,
    check: CARD_BESIDE,
    server: (game) => bagWorld(game),
    reach: (t) => bagCard(t, 'Thundercap'),
  },
  {
    state: 'own-page',
    title: 'Item card on its own (phone, pop-out): Back head, Prev / Next, the card',
    sizes: NARROW,
    check: CARD_IN_PLACE,
    server: (game) => bagWorld(game),
    reach: (t) => bagCard(t, 'Thundercap'),
  },
  {
    state: 'common',
    title: 'Item card: a Common piece, worn (Trail Cap on Fogwyrm)',
    server: (game) => bagWorld(game),
    reach: (t) => bagCard(t, 'Trail Cap'),
  },
  {
    state: 'rare',
    title: 'Item card: a Rare piece, not worn (Thundercap)',
    server: (game) => bagWorld(game),
    reach: (t) => bagCard(t, 'Thundercap'),
  },
  {
    state: 'epic',
    title: 'Item card: an Epic piece with three modifiers, worn (Emberkeeper’s Crown)',
    server: (game) => bagWorld(game),
    reach: (t) => bagCard(t, 'Emberkeeper'),
  },
  {
    state: 'role-locked',
    title: 'Item card: a piece for Guards only, with its role need (Warden’s Bell)',
    server: (game) => bagWorld(game),
    reach: (t) => bagCard(t, 'Warden'),
  },
  {
    state: 'set-piece',
    title:
      'Item card: a set piece (Tidepool Locket with two worn: the set lines and what is active)',
    server: (game) => bagWorld(game, ({ gear, creatures }) => setPieces(gear, creatures)),
    reach: (t) => bagCard(t, 'Tidepool Locket'),
  },
  {
    state: 'festival',
    title: 'Item card: a festival piece (Festival Hearth Scarf, its set)',
    server: (game) => bagWorld(game, ({ gear, creatures }) => setPieces(gear, creatures)),
    reach: (t) => bagCard(t, 'Festival Hearth'),
  },
  {
    state: 'equip-on',
    title: 'Item card: "Equip on" opened (the creature list, who wears it, Take off first)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagCard(t, 'Thundercap');
      await t.page
        .locator('.pc-side, .pc-page')
        .locator('.equip-trigger, button:text-is("Equip"), button:text-is("Change")')
        .first()
        .click();
      await t.waitFor(t.page.locator('.pc-side, .pc-page').getByText('Equip on').first());
      await t.pause(500);
    },
  },
  {
    state: 'equip-on-worn',
    title: 'Item card of a worn piece: "Equip on" opened (Take off, then the others)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagCard(t, "Emberkeeper's Crown");
      await t.page
        .locator('.pc-side, .pc-page')
        .locator('.equip-trigger, button:text-is("Equip"), button:text-is("Change")')
        .first()
        .click();
      await t.waitFor(t.page.locator('.pc-side, .pc-page').getByText('Equip on').first());
      await t.pause(500);
    },
  },
  {
    state: 'dismantle-warn',
    title: 'Item card: its red Dismantle (a worn piece: the warning, then who)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagCard(t, "Emberkeeper's Crown");
      await t.page
        .locator('.pc-side, .pc-page')
        .getByRole('button', { name: 'Dismantle' })
        .first()
        .click();
      await t.pause(800);
    },
  },
  {
    state: 'details-open',
    title: 'Item card with its Details fold open (flavour, where it came from)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagCard(t, 'Crossroads');
      await t.page
        .locator('.pc-side, .pc-page')
        .getByRole('button', { name: /^Details/ })
        .first()
        .click();
      await t.pause(400);
    },
  },
];

// --- Every way the game asks "which creature" ------------------------------------------------------------------

const inDrawer = ({ page }) => page.locator('.pc-side, .pc-page');

const creaturePickerStates = [
  {
    state: 'list-show-paddock',
    title:
      'ui/CreatureList in show mode: the Paddock drawer’s one row (where it is, Open its page)',
    server: (game) => world(game),
    reach: (t) => paddockCreature(t, 'Voltaro'),
  },
  {
    state: 'forge-smith',
    title:
      'Forge: "Who smiths here?" from an empty anvil (ui/CreatureList, pick mode, in the right drawer)',
    server: (game) =>
      world(game, (served) => {
        served.anvils = [{ id: 'anvil-1', creatureId: null, kit: null, orders: [] }];
      }),
    reach: async (t) => {
      await t.open('forge', 'Forge');
      await t.waitFor(t.sceneTarget('Anvil 1: nobody posted'));
      await t.sceneTarget('Anvil 1: nobody posted').evaluate((el) => el.click());
      await t.waitFor(inDrawer(t).getByRole('heading', { name: 'Who smiths here?' }));
      await t.pause(400);
    },
  },
  {
    state: 'signpost-scout',
    title:
      'Signpost: "Who scouts here?" after a place is picked on the map (ui/CreatureList, pick mode)',
    server: (game) =>
      world(game, (served) => {
        served.seats = [{ id: 'seat-1', destination: 'tidepools', creatureId: null, hours: 0 }];
      }),
    reach: async (t) => {
      await t.open('signpost', 'Signpost');
      await t.waitFor(t.place('ember-caves'));
      await t
        .place('ember-caves')
        .locator('.wm-pin')
        .evaluate((el) => el.click());
      await t.waitFor(inDrawer(t).getByRole('button', { name: /^Send a scout here/ }));
      await inDrawer(t)
        .getByRole('button', { name: /^Send a scout here/ })
        .click();
      await t.waitFor(inDrawer(t).getByRole('heading', { name: 'Who scouts here?' }));
      await t.pause(400);
    },
  },
  {
    state: 'school-student',
    title: 'School: an empty seat picks who joins (the faces that would learn, ui/CreatureList)',
    server: (game) =>
      world(game, (served) => {
        const { schoolState, trialsState } = served.game.stores;
        schoolState.phase = 'here';
        schoolState.would = served.creatures.slice(0, 3).map((c) => c.id);
        trialsState.on = true;
        trialsState.ready = 2;
      }),
    reach: async (t) => {
      await t.open('school', 'School');
      const seats = t.page.locator('button.cv-target[aria-label^="A student seat"]');
      await t.waitFor(seats);
      await seats.first().evaluate((el) => el.click());
      await t.waitFor(inDrawer(t).getByRole('option'));
      await t.pause(400);
    },
  },
  {
    state: 'dismantle-worker',
    title:
      'Dismantle: "Who dismantles" (CreaturePicker: radios in ui/CreatureList choose mode, Crafting level)',
    server: (game) => bagWorld(game),
    reach: async (t) => {
      await bagOpen(t);
      await selectPieces(t, 1, 6);
      await t.page.locator('.bulk-bar').getByRole('button', { name: 'Dismantle' }).click();
      await t.waitFor(t.page.getByText('Who dismantles').first());
      await t.pause(500);
    },
  },
  {
    state: 'cave-team-roster',
    title:
      'Cave team: "Choose a creature for the middle slot" (RosterPicker, a sheet over the Cave page; legacy Cave, rules 1)',
    server: (game) => {
      const { creatures } = world(game);
      game.answerOverride.set('/api/dungeon/today', () => ({
        ...game.fixture('dungeon-today-draft'),
        draftTeam: [creatures[0].id, null, creatures[2].id],
      }));
    },
    reach: async (t) => {
      await t.open('cave', 'Cave');
      const slot = t.page.locator('[data-slot="1"]').first();
      await t.waitFor(slot);
      await slot.click();
      await t.waitFor(t.page.locator('.roster-picker'));
      await t.pause(400);
    },
  },
];

// --- Entries --------------------------------------------------------------------------------------------------------

export const CREATURE_GEAR = [
  ...creatureStates.map((s) => ({ screen: 'creature', area, owner, ...s })),
  ...gearPickerStates.map((s) => ({ screen: 'gear-picker', area, owner, ...s })),
  ...talentPickerStates.map((s) => ({ screen: 'talent-picker', area, owner, ...s })),
  ...knackPickerStates.map((s) => ({ screen: 'knack-picker', area, owner, ...s })),
  ...bagStates.map((s) => ({ screen: 'bag', area, owner, ...s })),
  ...itemStates.map((s) => ({ screen: 'item', area, owner, ...s })),
  ...creaturePickerStates.map((s) => ({ screen: 'creature-picker', area, owner, ...s })),
];
