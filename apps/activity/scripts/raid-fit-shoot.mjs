/**
 * The raid canvas fits its window (docs/design/ux-patterns.md, "A place is a canvas"): screenshots and measurements of the RaidCanvas
 * workbench entry at phone and desktop sizes, in the states that matter. The frame is given the game's room: the window minus the HUD.
 *
 *   cd apps/activity && node scripts/raid-fit-shoot.mjs <before|after> [--out ../../screenshots/stream-b] [--check]
 *
 * Files are `<prefix>-<state>-<w>x<h>.png`. Each line printed is the scene's [scrollHeight, clientHeight], the room its content needs,
 * the tray's height and the things that stick out of the window. With `--check` the script exits 1 when the scene scrolls, anything
 * overflows the window, or the page scrolls sideways.
 */
/* global document, console, getComputedStyle */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const prefix = process.argv[2] ?? 'after';
const oi = process.argv.indexOf('--out');
const out = resolve(oi < 0 ? '../../screenshots/stream-b' : process.argv[oi + 1]);
const check = process.argv.includes('--check');
mkdirSync(out, { recursive: true });
const playwrightPath =
  process.env.PLAYWRIGHT_PATH ?? '/opt/node-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(pathToFileURL(playwrightPath).href);
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const address = server.httpServer?.address();
const port = typeof address === 'object' && address !== null ? address.port : 5173;
const browser = await chromium.launch(
  process.env.CHROME === undefined ? {} : { executablePath: process.env.CHROME },
);
/** The game's HUD row (`--hud-h`), the only thing above the page on a canvas place. */
const HUD = 44;
const SHOTS = [
  ['placing', { state: 'placing' }, 1200],
  ['stage', { state: 'stage playing' }, 2500],
  ['between', { state: 'between stages' }, 1200],
  ['finale', { state: 'live finale' }, 2500],
  ['after-finale', { state: 'after the finale' }, 1500],
  ['drawer-players', { state: 'placing', open: 'players' }, 1200],
  ['drawer-creature', { state: 'placing', open: 'your creature' }, 1200],
];
const SIZES = [
  [360, 740],
  [390, 780],
  [412, 915],
  [1440, 900],
  [1920, 1080],
];
let failed = false;
try {
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: 2,
    });
    for (const [label, props, wait] of SHOTS) {
      const page = await ctx.newPage();
      page.on('pageerror', (e) => console.error('pageerror', e.message));
      const hash = `c=RaidCanvas&p=${encodeURIComponent(JSON.stringify(props))}&w=full&bg=dusk`;
      await page.goto(`http://localhost:${String(port)}/workbench.html?frame=1#${hash}`);
      await page.addStyleTag({
        content: `.wb-raid-canvas{height:${String(h - HUD)}px !important}`,
      });
      await page.waitForSelector('.rc-scene, .pc-page, .pc-panel', {
        timeout: 15000,
        state: 'attached',
      });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(wait);
      const m = await page.evaluate(
        ({ vw, frameH }) => {
          const scene = document.querySelector('.rc-scene');
          const root = document.querySelector('.wb-raid-canvas');
          const top = root.getBoundingClientRect().top;
          const stuck = [];
          for (const el of root.querySelectorAll('.pc-root *')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') {
              continue;
            }
            if (el.closest('[hidden]') !== null) continue;
            // Things in a scroller of their own (a drawer, a page, the tray's row, the reveal) may reach beyond it; the board's strip may not.
            if (
              el.closest(
                '.pc-scroll, .pc-page, .vy-tray-scroll, .rc-reveal, .pc-view[aria-hidden]',
              ) !== null
            ) {
              continue;
            }
            if (r.right > vw + 1 || r.left < -1 || r.bottom > top + frameH + 1) {
              stuck.push(
                `${String(el.className || el.tagName)}@${String(Math.round(r.left))}-${String(Math.round(r.right))}/${String(Math.round(r.bottom - top))}`,
              );
            }
          }
          const tray = document.querySelector('.rc-tray');
          let need = null;
          let grid = null;
          if (scene !== null) {
            const sr = scene.getBoundingClientRect();
            const last = [...scene.children]
              .filter((c) => !c.classList.contains('rc-reveal'))
              .at(-1);
            need =
              last === undefined ? 0 : Math.round(last.getBoundingClientRect().bottom - sr.top + 4);
            const scroller = scene.querySelector('.board-scroller');
            if (scroller !== null) grid = [scroller.scrollWidth, scroller.clientWidth];
          }
          return {
            frame: Math.round(frameH),
            scene: scene === null ? null : [scene.scrollHeight, scene.clientHeight],
            need,
            tray: tray === null ? null : Math.round(tray.getBoundingClientRect().height),
            boardScroll: grid,
            pageScrollW: document.documentElement.scrollWidth,
            overflow: stuck.slice(0, 6),
          };
        },
        { vw: w, frameH: h - HUD },
      );
      const file = join(out, `${prefix}-${label}-${String(w)}x${String(h)}.png`);
      await page.locator('.wb-raid-canvas').first().screenshot({ path: file });
      console.log(prefix, label, `${String(w)}x${String(h)}`, JSON.stringify(m));
      const bad =
        (m.scene !== null && m.scene[0] > m.scene[1]) ||
        m.pageScrollW > w ||
        m.overflow.length > 0 ||
        (m.boardScroll !== null && m.boardScroll[0] > m.boardScroll[1]);
      if (bad) failed = true;
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (check && failed) {
  console.error('The raid canvas does not fit at every size.');
  process.exit(1);
}
