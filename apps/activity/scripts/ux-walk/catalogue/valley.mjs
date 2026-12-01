/** The valley map and its places (owner: valley; the House: housing). */
import { restingWorld } from './worlds.mjs';

const area = 'valley';
const owner = 'valley';

export const VALLEY = [
  {
    screen: 'valley',
    state: 'map',
    title: 'The valley map and the tray',
    area,
    owner,
    server: (game) => restingWorld(game),
    reach: async ({ page, waitFor }) => {
      await waitFor(page.locator('ul[aria-label="The valley"]'), 'attached');
      await waitFor(page.locator('section[aria-label="Your creatures"]'));
    },
    check: { scene: '.vy-valley', targets: 'button[data-place]', pans: true },
  },
  {
    screen: 'bonfire',
    state: 'rest',
    title: 'Bonfire: creatures resting',
    area,
    owner,
    server: (game) => restingWorld(game),
    reach: async ({ page, open, waitFor }) => {
      await open('bonfire', 'Bonfire');
      await waitFor(page.locator(':is(.pc-root, .pc-host) .vy-in-bonfire'));
      await waitFor(page.locator('.cv-plate'));
    },
  },
  {
    screen: 'bonfire',
    state: 'creature',
    title: 'Bonfire: a resting creature in the right drawer',
    area,
    owner,
    base: 'rest',
    server: (game) => restingWorld(game),
    reach: async ({ page, open, waitFor, rightPanel }) => {
      await open('bonfire', 'Bonfire');
      await page.locator('button.cv-target[aria-label*="by the fire"]').first().click();
      await waitFor(rightPanel.locator('.cs-summary'));
    },
  },
];
