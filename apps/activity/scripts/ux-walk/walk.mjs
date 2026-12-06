/**
 * The UX walker's runner: photographs every state of the catalogue at one or more window sizes and measures each against the rules
 * (`rules.mjs`). It runs inside `e2e-valley.mjs` (`UX_WALK` set), which lends its game: the Vite server, the fixture answers and the
 * scenario state. Start it with `scripts/ux-walk.mjs`, not by hand.
 *
 * Writes `<gallery>/<screen>/<state>--<size>.png` and `<gallery>/parts/<size>.json` (one row per state: the facts and the rules);
 * `ux-walk.mjs` joins the parts into `index.json`.
 */
/* global console, document, Image, setTimeout, structuredClone */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { CATALOGUE } from './catalogue/index.mjs';
import { measure } from './rules.mjs';
import { SIZES } from './sizes.mjs';

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const at = args.indexOf(flag);
  return at === -1 ? fallback : (args[at + 1] ?? fallback);
};
const listOf = (flag) => {
  const value = argOf(flag, null);
  return value === null ? null : value.split(',').map((v) => v.trim());
};

/** Every switch of the game as it will ship; a state turns one off with `flags`. */
const SHIP_FLAGS = { valley: true, valleySystems: true, combatV2: true, housing: true };

/** The share of the scene's picture that is one flat colour, on a grid of 24 px cells (read from the PNG in a blank page). */
async function flatShare(helper, file, rect, dpr) {
  if (rect === null || rect.w < 48 || rect.h < 48) return null;
  const data = `data:image/png;base64,${readFileSync(file).toString('base64')}`;
  return helper.evaluate(
    async ({ src, r, scale }) => {
      const img = new Image();
      await new Promise((ok, no) => {
        img.onload = ok;
        img.onerror = no;
        img.src = src;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const cell = 24 * scale;
      let flat = 0;
      let all = 0;
      for (
        let y = Math.max(0, r.y * scale);
        y + cell <= Math.min(img.height, (r.y + r.h) * scale);
        y += cell
      ) {
        for (
          let x = Math.max(0, r.x * scale);
          x + cell <= Math.min(img.width, (r.x + r.w) * scale);
          x += cell
        ) {
          const px = g.getImageData(x, y, cell, cell).data;
          let lo = [255, 255, 255];
          let hi = [0, 0, 0];
          for (let i = 0; i < px.length; i += 16)
            for (let c = 0; c < 3; c += 1) {
              if (px[i + c] < lo[c]) lo[c] = px[i + c];
              if (px[i + c] > hi[c]) hi[c] = px[i + c];
            }
          all += 1;
          const isFlat = hi[0] - lo[0] < 10 && hi[1] - lo[1] < 10 && hi[2] - lo[2] < 10;
          if (isFlat) flat += 1;
        }
      }
      return all === 0 ? null : Number((flat / all).toFixed(3));
    },
    { src: data, r: rect, scale: dpr },
  );
}

export async function walk(game) {
  const gallery = argOf('--gallery', null);
  if (gallery === null) throw new Error('ux-walk: --gallery <dir> is required');
  const sizes = (listOf('--size') ?? Object.keys(SIZES)).map((id) => {
    if (SIZES[id] === undefined) throw new Error(`ux-walk: no size "${id}"`);
    return { id, ...SIZES[id] };
  });
  const screens = listOf('--screen');
  const states = listOf('--state');
  const entries = CATALOGUE.filter(
    (e) =>
      (screens === null || screens.includes(e.screen)) &&
      (states === null || states.includes(e.state) || states.includes(`${e.screen}/${e.state}`)),
  );
  if (entries.length === 0) throw new Error('ux-walk: no state of the catalogue matches');

  const base = `http://localhost:${String(game.port)}/`;
  const pristine = structuredClone(game.stores);
  const baseConfig = game.ROUTES.get('/api/config');
  const helperCtx = await game.browser.newContext();
  const helper = await helperCtx.newPage();
  mkdirSync(join(gallery, 'parts'), { recursive: true });
  let broken = 0;

  for (const size of sizes) {
    const rows = [];
    let ctx;
    let page;
    let tools;
    const pageErrors = [];
    const waitFor = (locator, state = 'visible') =>
      locator.first().waitFor({ state, timeout: 10000 });
    /** A fresh window (the first, and again after a page crash). */
    const openWindow = async () => {
      if (ctx !== undefined) await ctx.close().catch(() => undefined);
      ctx = await game.browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: size.dpr,
        hasTouch: size.phone,
        isMobile: false,
      });
      page = await ctx.newPage();
      page.on('pageerror', (e) => pageErrors.push(e.message));
      await page.route('**/api/**', game.answer);
      /** What a state's `reach` gets: the page's usual handles, so the catalogue reads as a list of clicks. */
      tools = {
        page,
        size,
        wide: size.width >= 960,
        phone: size.phone,
        waitFor,
        place: (id) => page.locator(`button[data-place="${id}"]`),
        heading: (text) => page.locator('h1.hud-title', { hasText: text }),
        sceneTarget: (name) =>
          page.locator(`button.cv-target[aria-label^="${name}"]`).locator('visible=true'),
        rightPanel: page.locator('.pc-side.pc-right, .pc-page[data-side="right"]'),
        leftPanel: page.locator('.pc-side.pc-left, .pc-page[data-side="left"]'),
        /** Opens a place from the map and waits for its title. */
        open: async (id, title) => {
          await waitFor(page.locator('ul[aria-label="The valley"]'), 'attached');
          await page.locator(`button[data-place="${id}"]`).evaluate((el) => el.click());
          if (title !== undefined) await waitFor(page.locator('h1.hud-title', { hasText: title }));
        },
        pause: (ms) => page.waitForTimeout(ms),
      };
    };
    await openWindow();

    // A cold server builds the page on the first load: do that before the first state, with time to spare.
    await page.goto(`${base}?frame_id=e2e`, { timeout: 180000 }).catch(() => undefined);
    await page.goto(`${base}workbench.html?frame=1`, { timeout: 180000 }).catch(() => undefined);

    for (const entry of entries) {
      if (entry.sizes !== undefined && !entry.sizes.includes(size.id)) continue;
      const id = `${entry.screen}/${entry.state}`;
      const file = join(gallery, entry.screen, `${entry.state}--${size.id}.png`);
      mkdirSync(join(gallery, entry.screen), { recursive: true });
      const row = {
        screen: entry.screen,
        state: entry.state,
        title: entry.title ?? id,
        area: entry.area ?? null,
        owner: entry.owner ?? null,
        base: entry.base ?? null,
        size: size.id,
        window: { w: size.width, h: size.height, dpr: size.dpr },
        path: join(entry.screen, `${entry.state}--${size.id}.png`),
        reached: true,
        error: null,
        facts: null,
        rules: [],
      };
      // The game's answers for this state: every store as the script made it, the shipping switches, then the state's own changes.
      const flags = { ...SHIP_FLAGS, ...(entry.flags ?? {}) };
      const reset = () => {
        for (const [name, store] of Object.entries(pristine)) {
          for (const key of Object.keys(game.stores[name])) delete game.stores[name][key];
          Object.assign(game.stores[name], structuredClone(store));
        }
        game.setState({});
        game.setAway(true);
        game.answerOverride.clear();
        game.delays.clear();
        pageErrors.length = 0;
        game.answerOverride.set('/api/config', () => ({ ...baseConfig(), ...flags }));
      };
      // A slow machine can miss a 10 s wait: a state gets a second go, from the same clean answers, before it counts as lost.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        reset();
        row.reached = true;
        row.error = null;
        try {
          if (entry.workbench !== undefined) {
            const { entry: name, props = {}, query = 'frame=1' } = entry.workbench;
            const hash = `c=${encodeURIComponent(name)}&p=${encodeURIComponent(JSON.stringify(props))}&w=full&bg=dusk`;
            await page.goto('about:blank');
            await page.goto(`${base}workbench.html?${query}#${hash}`);
            await page.waitForSelector('.wb-frame-stage, main.card', { timeout: 15000 });
          } else {
            if (entry.server !== undefined) entry.server(game);
            await page.goto('about:blank');
            await page.goto(
              `${base}?frame_id=e2e${entry.query === undefined ? '' : `&${entry.query}`}`,
            );
          }
          await page.evaluate(() => document.fonts.ready);
          if (entry.reach !== undefined) await entry.reach(tools, game);
          await page.waitForTimeout(entry.settle ?? 500);
        } catch (error) {
          row.reached = false;
          row.error = (error instanceof Error ? error.message : String(error)).split('\n')[0];
        }
        if (row.reached) break;
        // What the screen did show, so a rename or a changed flow can be told from a broken view.
        row.seen = await page
          .evaluate(() => {
            const panels = [
              ...document.querySelectorAll('.pc-side, .pc-page, .sheet, .drawer-panel'),
            ];
            const text = (panels.length > 0 ? panels : [document.body])
              .map((el) => el.innerText)
              .join(' | ');
            return text.replace(/\s+/g, ' ').trim().slice(0, 400);
          })
          .catch(() => null);
        // A fresh window for the second go; after the last one the page stays, so the picture is of what was reached.
        if (attempt === 0) await openWindow();
      }
      if (!row.reached) broken += 1;
      try {
        // The pointer rests away from the scene, so no hover look is in the picture.
        await page.mouse.move(0, 0).catch(() => undefined);
        await page.screenshot({ path: file });
        const measured = await page.evaluate(measure, {
          phone: size.phone,
          ...(entry.check ?? {}),
        });
        row.facts = measured.facts;
        row.rules = measured.rules;
        // A workbench page is not the game's frame: its margins and its focus styles are the harness's, so the rules about the
        // frame are not judged there.
        if (entry.workbench !== undefined) {
          row.harness = 'workbench';
          for (const r of row.rules)
            if (r.rule === 'scene-fill' || r.rule === 'no-focus-ring') {
              r.status = 'na';
              r.count = 0;
              r.offenders = [];
            }
        }
        const fill = row.rules.find((r) => r.rule === 'scene-fill');
        if (fill !== undefined && fill.status !== 'na') {
          const flat = await flatShare(helper, file, measured.facts.clear, size.dpr).catch(
            () => null,
          );
          row.facts.flatShare = flat;
          if (flat !== null && flat > 0.4) {
            fill.status = 'fail';
            fill.count += 1;
            fill.offenders.push({
              what: 'the scene',
              detail: `${String(Math.round(flat * 100))}% of the scene is one flat colour (limit 40%)`,
              rect: measured.facts.art,
            });
          }
        }
      } catch (error) {
        row.reached = false;
        row.error ??= (error instanceof Error ? error.message : String(error)).split('\n')[0];
      }
      if (pageErrors.length > 0) row.pageErrors = [...new Set(pageErrors)].slice(0, 5);
      rows.push(row);
      const fails = row.rules.filter((r) => r.status === 'fail').map((r) => r.rule);
      console.log(
        `${row.reached ? (fails.length === 0 ? 'ok  ' : 'fail') : 'LOST'} ${size.id.padEnd(10)} ${id}${
          row.reached
            ? fails.length === 0
              ? ''
              : `  [${fails.join(', ')}]`
            : `  ${String(row.error)}`
        }`,
      );
      // A state must not leak into the next (an open request answered late).
      await new Promise((r) => setTimeout(r, 20));
    }
    await ctx.close();
    writeFileSync(join(gallery, 'parts', `${size.id}.json`), `${JSON.stringify(rows, null, 1)}\n`);
  }
  await helperCtx.close();
  return broken > 0 && args.includes('--strict') ? 1 : 0;
}
