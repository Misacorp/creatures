/**
 * The UX walker's automatic checks (`docs/design/dev-tools.md`, "The UX walker"): Misa's complaints of November 2026 as named rules.
 *
 * `measure` runs inside the page (Playwright serialises it, so it uses nothing from this module's scope) and answers the facts of the
 * screen and one result per rule: `{ rule, status: 'pass' | 'warn' | 'fail' | 'na', offenders: [{ what, detail, rect }] }`.
 * `RULES` names them for the reports. Two rules need more than one page: `scene-stable` compares a state with its base state and
 * `scene-fill`'s empty share reads the picture; `walk.mjs` finishes both.
 */
/* global document, getComputedStyle, window */

export const RULES = [
  [
    'reached',
    'Every state of the catalogue can be reached (a rename or a broken view is a failure, never a silent pass)',
  ],
  ['no-page-scroll', 'The page never scrolls on a place; a drawer body may'],
  ['not-clipped', 'Nothing clickable is clipped or covered; every name plate is fully visible'],
  ['plates-apart', 'Name plates and labels do not overlap each other'],
  ['tap-size', 'Tap targets are at least 44 px on phones; nothing tiny in a big scene'],
  ['one-cue', 'Every clickable in an art scene has its name plate; decoration has none'],
  ['no-focus-ring', 'No focus outline shows in an art scene'],
  ['scene-stable', 'The scene keeps its size and position when a drawer opens'],
  ['scene-fill', 'The scene fills the window; no large empty area'],
  ['centred', 'What should be centred is centred'],
  ['drawer-size', 'Drawers are not oversized; a list beside a card shows the slim card'],
  ['no-sheet', 'No sheet over a drawer or where a drawer step should be'],
  ['text-readable', 'Text is not clipped or cut mid-word; contrast is readable'],
];

/**
 * @param {{ phone: boolean, scene?: string, targets?: string, centred?: string[], absent?: string[], present?: string[],
 *   pans?: boolean, place?: boolean }} opts what the catalogue says about this state
 */
export function measure(opts) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const CLICKABLE =
    'button, a[href], [role="button"], [role="option"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], ' +
    'input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
  const PLATE = '.cv-plate, .nameplate, .vy-place-name, .dmap-plate, .house-plate, [data-plate]';
  const SCENES = [
    '.pc-main',
    '.house-scene[data-canvas]',
    '.house-focus[data-canvas]',
    '.cave-scene',
    '.rc-scene',
    '.vy-valley',
  ];
  const MAX = 12;

  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom };
  };
  const round = (r) =>
    r === null
      ? null
      : { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
  const visible = (el) => {
    if (el.getClientRects().length === 0) return false;
    if (
      typeof el.checkVisibility === 'function' &&
      !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
      return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    return el.closest('[inert], [aria-hidden="true"][hidden]') === null;
  };
  /** A short, stable name for an element in a report. */
  const nameOf = (el) => {
    const label =
      el.getAttribute('aria-label') ?? (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const cls =
      typeof el.className === 'string' && el.className !== ''
        ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
        : '';
    return `${el.tagName.toLowerCase()}${cls}${label === '' ? '' : ` "${label.slice(0, 48)}"`}`;
  };
  const offender = (el, detail) => ({ what: nameOf(el), detail, rect: round(rectOf(el)) });
  const result = (rule, offenders, { warn = false, na = false } = {}) => ({
    rule,
    status: na ? 'na' : offenders.length === 0 ? 'pass' : warn ? 'warn' : 'fail',
    count: offenders.length,
    offenders: offenders.slice(0, MAX),
  });

  /** The ancestors that clip or scroll `el`, nearest first: `{ el, scrolls }`. */
  const clippers = (el) => {
    const found = [];
    for (let at = el.parentElement; at !== null && at !== document.body; at = at.parentElement) {
      const cs = getComputedStyle(at);
      const ox = cs.overflowX;
      const oy = cs.overflowY;
      if (ox === 'visible' && oy === 'visible') continue;
      const scrolls =
        ((ox === 'auto' || ox === 'scroll') && at.scrollWidth > at.clientWidth + 1) ||
        ((oy === 'auto' || oy === 'scroll') && at.scrollHeight > at.clientHeight + 1);
      found.push({ el: at, scrolls, ox, oy });
    }
    return found;
  };
  /** What cuts `el`'s box: null (nothing), `{ scrolled: true }` (it is in a scroller, by design) or the cutting ancestor or 'window'. */
  const cutBy = (el) => {
    const r = rectOf(el);
    for (const c of clippers(el)) {
      const p = rectOf(c.el);
      const outX = c.ox !== 'visible' && (r.x < p.x - 1 || r.r > p.r + 1);
      const outY = c.oy !== 'visible' && (r.y < p.y - 1 || r.b > p.b + 1);
      if (!outX && !outY) continue;
      if (c.scrolls) return { scrolled: true };
      return { by: c.el };
    }
    if (r.x < -1 || r.y < -1 || r.r > vw + 1 || r.b > vh + 1) {
      // The page itself may scroll (a list screen): what is under the fold is reached by scrolling.
      const root = document.scrollingElement;
      const pageScrolls =
        root !== null &&
        (root.scrollHeight > root.clientHeight + 1 || root.scrollWidth > root.clientWidth + 1);
      return pageScrolls && !opts.place ? { scrolled: true } : { by: 'window' };
    }
    return null;
  };
  /** The element drawn over `el`'s centre, or null when `el` (or something inside it) is on top there. */
  const coveredBy = (el) => {
    const r = rectOf(el);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    if (cx < 0 || cy < 0 || cx >= vw || cy >= vh) return null;
    if (getComputedStyle(el).pointerEvents === 'none') return null;
    const top = document.elementFromPoint(cx, cy);
    if (top === null || top === el || el.contains(top)) return null;
    // A label or wrapper that passes the click on to `el`.
    if (top.contains(el) && top.closest(CLICKABLE) === null) return null;
    return top;
  };
  /** How far `el` answers a tap around its centre, in px each way (up to `want / 2`): a padded hit area counts. */
  const hitSize = (el, want) => {
    const r = rectOf(el);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const hits = (x, y) => {
      if (x < 0 || y < 0 || x >= vw || y >= vh) return false;
      const top = document.elementFromPoint(x, y);
      return top !== null && (top === el || el.contains(top));
    };
    const reach = (dx, dy) => {
      let far = 0;
      for (let d = 2; d <= want / 2; d += 2) {
        if (!hits(cx + dx * d, cy + dy * d)) break;
        far = d;
      }
      return far;
    };
    return {
      w: Math.max(Math.min(r.w, want), reach(-1, 0) + reach(1, 0)),
      h: Math.max(Math.min(r.h, want), reach(0, -1) + reach(0, 1)),
    };
  };

  // --- What is on the screen ---------------------------------------------------------------------------------
  const sceneSel = opts.scene ?? SCENES.find((s) => document.querySelector(s) !== null) ?? null;
  const sceneEl = sceneSel === null ? null : document.querySelector(sceneSel);
  const sceneShown = sceneEl !== null && visible(sceneEl);
  const clickables = [...document.querySelectorAll(CLICKABLE)].filter(visible);
  const PANEL = '.pc-side, .pc-page, .side-panel, .sheet-layer, .drawer-layer';
  const inScene = (el) => sceneShown && sceneEl.contains(el) && el.closest(PANEL) === null;
  // A layer over the whole scene (the crate's reveal, a dialog): the scene under it is covered on purpose and is not judged.
  const layer =
    [
      ...document.querySelectorAll(
        '.cr-reveal, .pc-overlay > *, [role="dialog"], .sheet-layer .sheet, .drawer-layer .drawer-panel',
      ),
    ].find((el) => {
      if (!visible(el)) return false;
      if (sceneShown && sceneEl.contains(el) && !el.matches('.cr-reveal')) return false;
      // Only what lies over most of the window is a layer (a scene's corner tools are not).
      const r = el.getBoundingClientRect();
      return el.matches('.cr-reveal') || r.width * r.height >= vw * vh * 0.5;
    }) ?? null;
  const underLayer = (el) => layer !== null && !layer.contains(el);
  const sceneTargets =
    layer !== null
      ? []
      : opts.targets !== undefined
        ? [...document.querySelectorAll(opts.targets)].filter(visible)
        : clickables.filter(inScene);
  // A scene that scrolls on its own (the expedition map, the valley map on a short window) is centred and filled by its own rules.
  const pans =
    opts.pans === true ||
    (sceneShown &&
      sceneTargets.some((el) =>
        clippers(el).some((c) => c.scrolls && (sceneEl.contains(c.el) || c.el.contains(sceneEl))),
      ));
  // The outermost plate of each (a canvas plate wraps a name plate).
  const plates = [...document.querySelectorAll(PLATE)]
    .filter(visible)
    .filter((el) => el.parentElement === null || el.parentElement.closest(PLATE) === null);
  const sides = [...document.querySelectorAll('.pc-side')].filter(visible);
  const pages = [...document.querySelectorAll('.pc-page')].filter(visible);
  const sheets = [
    ...document.querySelectorAll('.sheet-layer .sheet, .drawer-layer .drawer-panel'),
  ].filter(visible);
  const isPlace = opts.place ?? document.querySelector('.pc-root') !== null;

  const rules = [];

  // 1. The page never scrolls on a place.
  {
    const over = [];
    const boxes = [
      document.scrollingElement,
      ...document.querySelectorAll('main.card, .vy-page, .pc-root, .pc-view, .pc-stage'),
    ].filter((el) => el !== null);
    for (const el of boxes) {
      // Only a box that can be scrolled counts (content cut by a box that hides it is the clipping rule's to find).
      const cs = getComputedStyle(el);
      const root = el === document.scrollingElement;
      const can = (o) => (root ? o !== 'hidden' && o !== 'clip' : o === 'auto' || o === 'scroll');
      const tall = can(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
      const broad = can(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
      // Any screen: never sideways. A place (and the map, unless it pans by design): not down either.
      if (broad || (tall && isPlace))
        over.push(
          offender(
            el,
            `content ${String(el.scrollWidth)}x${String(el.scrollHeight)} in a box of ${String(el.clientWidth)}x${String(el.clientHeight)}`,
          ),
        );
    }
    rules.push(result('no-page-scroll', over));
  }

  // 2. Nothing clickable is clipped or covered; every name plate is fully visible.
  let underDrawer = 0;
  {
    const bad = [];
    for (const el of clickables) {
      const cut = cutBy(el);
      if (cut !== null && cut.scrolled !== true) {
        bad.push(offender(el, `cut by ${cut.by === 'window' ? 'the window' : nameOf(cut.by)}`));
        continue;
      }
      if (cut !== null) continue;
      if (underLayer(el)) continue;
      const over = coveredBy(el);
      // A drawer lies over the scene's edge by design; what it covers there is counted as a fact, not a fault.
      // So is what a sheet's backdrop dims: the sheet is modal (whether a sheet belongs there is the `no-sheet` rule's).
      if (over !== null && over.matches('.drawer-backdrop, .sheet-backdrop')) continue;
      if (
        over !== null &&
        (inScene(el) || el.matches('.pc-tool')) &&
        over.closest('.pc-side') !== null
      )
        underDrawer += 1;
      else if (over !== null) bad.push(offender(el, `covered by ${nameOf(over)}`));
    }
    for (const el of plates) {
      if (underLayer(el)) continue;
      const cut = cutBy(el);
      if (cut !== null && cut.scrolled !== true)
        bad.push(
          offender(el, `plate cut by ${cut.by === 'window' ? 'the window' : nameOf(cut.by)}`),
        );
      else if (cut === null) {
        // A plate is covered when something that is not its own target is drawn over its middle.
        // (A plate lets clicks through to its target, so it is made hittable for the look.)
        const r = rectOf(el);
        const was = el.style.pointerEvents;
        el.style.pointerEvents = 'auto';
        const top = document.elementFromPoint(r.x + r.w / 2, r.y + r.h / 2);
        el.style.pointerEvents = was;
        const owner = el.closest(CLICKABLE) ?? el;
        if (top !== null && top !== el && !el.contains(top) && !owner.contains(top)) {
          if (top.closest('.pc-side') !== null) underDrawer += 1;
          else bad.push(offender(el, `plate covered by ${nameOf(top)}`));
        }
      }
    }
    rules.push(result('not-clipped', bad));
  }

  // 3. Name plates and labels do not overlap each other.
  {
    const bad = [];
    // Only the part of a plate that shows counts: one scrolled out of its scroll box (a map taller than the scene) overlaps nothing.
    const shown = (el) => {
      const r = rectOf(el);
      let x = Math.max(r.x, 0);
      let y = Math.max(r.y, 0);
      let right = Math.min(r.r, vw);
      let bottom = Math.min(r.b, vh);
      for (const c of clippers(el)) {
        const p = rectOf(c.el);
        if (c.ox !== 'visible') {
          x = Math.max(x, p.x);
          right = Math.min(right, p.r);
        }
        if (c.oy !== 'visible') {
          y = Math.max(y, p.y);
          bottom = Math.min(bottom, p.b);
        }
      }
      return { x, y, r: right, b: bottom, w: right - x, h: bottom - y };
    };
    const boxes = plates
      .map((el) => ({ el, r: shown(el) }))
      .filter((box) => box.r.w > 0 && box.r.h > 0);
    for (let i = 0; i < boxes.length; i += 1)
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.r, b.r.r) - Math.max(a.r.x, b.r.x);
        const h = Math.min(a.r.b, b.r.b) - Math.max(a.r.y, b.r.y);
        if (w > 2 && h > 2)
          bad.push(
            offender(
              a.el,
              `overlaps ${nameOf(b.el)} by ${String(Math.round(w))}x${String(Math.round(h))} px`,
            ),
          );
      }
    rules.push(result('plates-apart', bad, { na: plates.length < 2 }));
  }

  // 4. Tap targets: 44 px on phones; in a scene on a big window nothing under 32 px.
  let smallest = null;
  {
    const bad = [];
    const want = opts.phone ? 44 : 32;
    const pool = opts.phone ? clickables : sceneTargets;
    for (const el of pool) {
      const cut = cutBy(el);
      if (cut !== null) continue;
      if (coveredBy(el) !== null) continue;
      const size = hitSize(el, want);
      const least = Math.min(size.w, size.h);
      if (smallest === null || least < smallest) smallest = least;
      if (least < want - 0.5)
        bad.push({
          ...offender(
            el,
            `answers ${String(Math.round(size.w))}x${String(Math.round(size.h))} px, wants ${String(want)}`,
          ),
          least,
          frame: el.closest('header.hud') !== null || el.matches('.gtag'),
        });
    }
    bad.sort((a, b) => a.least - b.least);
    // The HUD's buttons and the glossary tags are on every screen: alone they are one finding of the frame (a warning here), not
    // one per state.
    const own = bad.filter((o) => !o.frame);
    rules.push(
      result('tap-size', own.length > 0 ? own : bad, {
        na: pool.length === 0,
        warn: own.length === 0,
      }),
    );
  }

  // 5. One cue for every clickable in an art scene; none for decoration.
  {
    const bad = [];
    for (const el of sceneTargets) {
      // A dashed slot is its own cue (an empty or buyable spot).
      if (el.matches('.cv-slot, [data-empty="true"]')) continue;
      // A map marker's cue is its own logo and pin; a corner tool is a labelled flag.
      // A glossary tag is a word to tap for help, not a thing in the scene.
      if (el.matches('.wm-marker, .sg-map-tool, .pc-tool, .gtag')) continue;
      // The raid board's seats, the boss and its move tiles are cards and icons, not things in an art scene.
      if (el.matches('.party-slot, .rc-move, .rc-boss-art')) continue;
      const own = el.matches(PLATE) || [...el.querySelectorAll(PLATE)].some(visible);
      // A plate drawn beside the button (a sibling inside the same spot) counts too.
      const beside =
        el.parentElement !== null &&
        [...el.parentElement.querySelectorAll(PLATE)].some(
          (p) => visible(p) && p.closest(CLICKABLE) === null,
        ) &&
        el.parentElement.querySelectorAll(CLICKABLE).length === 1;
      if (!own && !beside) bad.push(offender(el, 'clickable with no name plate'));
    }
    if (sceneShown)
      for (const el of plates) {
        if (!sceneEl.contains(el)) continue;
        const spot = el.parentElement;
        if (
          el.closest(CLICKABLE) === null &&
          (spot === null || spot.querySelector(CLICKABLE) === null)
        )
          bad.push(offender(el, 'name plate on something that is not clickable'));
      }
    rules.push(result('one-cue', bad, { na: !sceneShown || sceneTargets.length === 0 }));
  }

  // 6. No focus outline in an art scene.
  {
    const bad = [];
    const before = document.activeElement;
    const pool = [
      ...sceneTargets,
      ...[...document.querySelectorAll('.pc-below :is(button, a, [tabindex])')].filter(visible),
    ].slice(0, 80);
    for (const el of pool) {
      const was = getComputedStyle(el).boxShadow;
      el.focus({ preventScroll: true });
      if (document.activeElement !== el) continue;
      const cs = getComputedStyle(el);
      const ring = cs.outlineStyle !== 'none' && Number.parseFloat(cs.outlineWidth) > 0;
      if (ring) bad.push(offender(el, `outline ${cs.outlineWidth} ${cs.outlineStyle}`));
      else if (cs.boxShadow !== was) bad.push(offender(el, 'a ring drawn as a box shadow'));
      el.blur();
    }
    if (before instanceof window.HTMLElement && before !== document.body)
      before.focus({ preventScroll: true });
    rules.push(result('no-focus-ring', bad, { na: pool.length === 0 }));
  }

  // 7. and 8. and 9. The scene's box, for the comparisons `walk.mjs` makes.
  const stageEl = document.querySelector('.pc-stage') ?? sceneEl;
  const stage = stageEl !== null && visible(stageEl) ? rectOf(stageEl) : null;
  // The scene's picture: its biggest canvas when that is most of the scene, else the scene's own box (a scene built of parts).
  const artEl = (() => {
    if (sceneEl === null) return null;
    const area = (el) => {
      const r = el.getBoundingClientRect();
      return r.width * r.height;
    };
    const biggest = [...sceneEl.querySelectorAll('canvas')]
      .filter(visible)
      .sort((a, b) => area(b) - area(a))[0];
    return biggest !== undefined && area(biggest) >= area(sceneEl) * 0.3 ? biggest : sceneEl;
  })();
  const art = artEl !== null && visible(artEl) ? rectOf(artEl) : null;
  const cluster = (() => {
    const boxes = sceneTargets.filter((el) => cutBy(el) === null).map(rectOf);
    if (boxes.length === 0) return null;
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    const r = Math.max(...boxes.map((b) => b.r));
    const b = Math.max(...boxes.map((b2) => b2.b));
    return { x, y, w: r - x, h: b - y, r, b };
  })();
  // The room the scene has: the window under the HUD and over the strip below it.
  const hud = document.querySelector('header.hud');
  const below = [
    ...document.querySelectorAll('.pc-below, section[aria-label="Your creatures"]'),
  ].find(visible);
  const room = {
    x: 0,
    y: hud !== null && visible(hud) ? rectOf(hud).b : 0,
    r: vw,
    b: below !== undefined ? rectOf(below).y : vh,
  };
  room.w = room.r - room.x;
  room.h = room.b - room.y;

  {
    const bad = [];
    let covers = null;
    if (art !== null && sceneShown && !pans && layer === null) {
      // The room no drawer lies over: a scene panned aside for a drawer still fills what shows.
      const left = Math.max(
        room.x,
        ...sides.filter((s) => s.matches('.pc-left')).map((s) => rectOf(s).r),
      );
      const right = Math.min(
        room.r,
        ...sides.filter((s) => s.matches('.pc-right')).map((s) => rectOf(s).x),
      );
      const w = Math.max(0, Math.min(art.r, right) - Math.max(art.x, left));
      const h = Math.max(0, Math.min(art.b, room.b) - Math.max(art.y, room.y));
      covers = (w * h) / Math.max(1, (right - left) * room.h);
      if (covers < 0.97)
        bad.push({
          what: 'the scene',
          detail: `covers ${String(Math.round(covers * 100))}% of the room under the HUD (${String(Math.round(room.w))}x${String(Math.round(room.h))})`,
          rect: round(art),
        });
    }
    rules.push({
      ...result('scene-fill', bad, { na: art === null || !sceneShown || pans || layer !== null }),
      covers,
    });
  }

  {
    const bad = [];
    const drawerOpen = sides.length > 0;
    if (cluster !== null && stage !== null && !drawerOpen && sceneTargets.length >= 2 && !pans) {
      const off = cluster.x + cluster.w / 2 - (stage.x + stage.w / 2);
      if (Math.abs(off) > Math.max(16, stage.w * 0.06))
        bad.push({
          what: 'the clickable cluster',
          detail: `${String(Math.round(Math.abs(off)))} px ${off > 0 ? 'right' : 'left'} of the middle of the scene`,
          rect: round(cluster),
        });
    }
    for (const entry of opts.centred ?? []) {
      // One selector, or several whose parts make one cluster (a boss beside its board): the cluster is centred as one box.
      const sels = Array.isArray(entry) ? entry : [entry];
      const sel = sels.join(' + ');
      const parts = sels
        .map((one) => document.querySelector(one))
        .filter((el) => el !== null && visible(el));
      const el = parts[0] ?? null;
      if (el === null) {
        // Hidden under a phone's page or a layer: nothing to centre.
        if (pages.length === 0 && layer === null)
          bad.push({ what: sel, detail: 'not on the screen', rect: null });
        continue;
      }
      const boxes = parts.map(rectOf);
      const left0 = Math.min(...boxes.map((b) => b.x));
      const right0 = Math.max(...boxes.map((b) => b.r));
      const r = { x: left0, w: right0 - left0 };
      // In the middle of the scene's own room: a drawer lies over the scene, which holds still (it is not re-centred in
      // what the drawer leaves clear).
      const left = stage === null ? 0 : stage.x;
      const right = stage === null ? vw : stage.r;
      const off = r.x + r.w / 2 - (left + right) / 2;
      if (Math.abs(off) > Math.max(8, (right - left) * 0.02))
        bad.push(
          offender(
            el,
            `${String(Math.round(Math.abs(off)))} px ${off > 0 ? 'right' : 'left'} of the middle`,
          ),
        );
    }
    rules.push(
      result('centred', bad, {
        na: (opts.centred ?? []).length === 0 && (cluster === null || stage === null),
      }),
    );
  }

  // 10. Drawers are not oversized.
  {
    const bad = [];
    for (const el of sides) {
      const share = rectOf(el).w / vw;
      if (share > 0.3)
        bad.push(
          offender(el, `${String(Math.round(share * 100))}% of the window's width (limit 30%)`),
        );
    }
    for (const sel of opts.absent ?? [])
      for (const el of [...document.querySelectorAll(sel)].filter(visible))
        bad.push(offender(el, `should not show here (${sel})`));
    for (const sel of opts.present ?? [])
      if (![...document.querySelectorAll(sel)].some(visible))
        bad.push({ what: sel, detail: 'expected here, not shown', rect: null });
    rules.push(
      result('drawer-size', bad, {
        na: sides.length === 0 && (opts.absent ?? []).length + (opts.present ?? []).length === 0,
      }),
    );
  }

  // 11. No sheet over a drawer or over a canvas place.
  {
    const bad = [];
    for (const el of sheets) {
      if (sides.length > 0 || pages.length > 0) bad.push(offender(el, 'a sheet over a drawer'));
      else if (isPlace) bad.push(offender(el, 'a sheet on a canvas place (a drawer step fits)'));
    }
    rules.push(result('no-sheet', bad));
  }

  // 12. Text is not clipped; contrast is readable.
  let lowContrast = 0;
  {
    const bad = [];
    const soft = [];
    const parse = (c) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (m === null) return null;
      const p = m[1].split(/[ ,/]+/).map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
    };
    const lum = ({ r, g, b }) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    /** The solid colour behind `el`, or null when a picture is behind it (not judged). */
    const backdrop = (el) => {
      for (let at = el; at !== null; at = at.parentElement) {
        const cs = getComputedStyle(at);
        if (cs.backgroundImage !== 'none') return null;
        const bg = parse(cs.backgroundColor);
        if (bg !== null && bg.a >= 0.9) return bg;
        if (bg !== null && bg.a > 0.05) return null;
        if (at !== el && (cs.position === 'absolute' || cs.position === 'fixed')) return null;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    const walker = document.createTreeWalker(document.body, 4);
    const seen = new Set();
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const el = node.parentElement;
      if (el === null || seen.has(el) || (node.nodeValue ?? '').trim() === '') continue;
      seen.add(el);
      if (!visible(el) || el.closest('.visually-hidden, [aria-hidden="true"].sr-only') !== null)
        continue;
      const cs = getComputedStyle(el);
      // Cut inside its own box.
      if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) {
        if (cs.textOverflow === 'ellipsis') soft.push(offender(el, 'cut with "…"'));
        else
          bad.push(
            offender(
              el,
              `text ${String(el.scrollWidth)} px wide cut at ${String(el.clientWidth)} px with no "…"`,
            ),
          );
        continue;
      }
      if (
        cs.overflowY !== 'visible' &&
        cs.overflowY !== 'auto' &&
        cs.overflowY !== 'scroll' &&
        el.scrollHeight > el.clientHeight * 1.5 + 2
      ) {
        bad.push(
          offender(
            el,
            `text ${String(el.scrollHeight)} px tall cut at ${String(el.clientHeight)} px`,
          ),
        );
        continue;
      }
      // Cut by a box around it.
      const cut = cutBy(el);
      if (cut !== null && cut.scrolled !== true) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const tr = range.getBoundingClientRect();
        const by = cut.by === 'window' ? { x: 0, y: 0, r: vw, b: vh } : rectOf(cut.by);
        if (tr.left < by.x - 1 || tr.right > by.r + 1 || tr.top < by.y - 1 || tr.bottom > by.b + 1)
          bad.push(offender(el, `cut by ${cut.by === 'window' ? 'the window' : nameOf(cut.by)}`));
        continue;
      }
      if (cut !== null) continue;
      // Contrast, where the backdrop is one colour.
      const fg = parse(cs.color);
      const bg = backdrop(el);
      if (fg === null || bg === null || fg.a < 0.99) continue;
      let faded = false;
      for (let at = el; at !== null; at = at.parentElement)
        if (Number.parseFloat(getComputedStyle(at).opacity) < 1) faded = true;
      if (faded) continue;
      const l1 = lum(fg);
      const l2 = lum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const size = Number.parseFloat(cs.fontSize);
      if (ratio < 3 || (ratio < 4.5 && size < 18)) {
        lowContrast += 1;
        const o = offender(
          el,
          `contrast ${ratio.toFixed(1)}:1 at ${String(Math.round(size))} px (${cs.color} on ${`rgb(${String(bg.r)}, ${String(bg.g)}, ${String(bg.b)})`})`,
        );
        if (ratio < 3) bad.push(o);
        else soft.push(o);
      }
    }
    const r = result('text-readable', bad.length > 0 ? bad : soft, { warn: bad.length === 0 });
    rules.push({ ...r, cutWithDots: soft.filter((o) => o.detail.startsWith('cut with')).length });
  }

  return {
    facts: {
      window: { w: vw, h: vh },
      scene: sceneSel,
      sceneShown,
      stage: round(stage),
      art: round(art),
      room: round({ x: room.x, y: room.y, w: room.w, h: room.h }),
      // The part of the scene no drawer lies over.
      clear:
        art === null
          ? null
          : round({
              x: Math.max(
                art.x,
                0,
                ...sides.filter((s) => s.matches('.pc-left')).map((s) => rectOf(s).r),
              ),
              y: Math.max(art.y, room.y),
              w:
                Math.min(
                  art.r,
                  vw,
                  ...sides.filter((s) => s.matches('.pc-right')).map((s) => rectOf(s).x),
                ) -
                Math.max(
                  art.x,
                  0,
                  ...sides.filter((s) => s.matches('.pc-left')).map((s) => rectOf(s).r),
                ),
              h: Math.min(art.b, room.b) - Math.max(art.y, room.y),
            }),
      cluster: round(cluster),
      clusterShare:
        cluster === null || stage === null
          ? null
          : Number(((cluster.w * cluster.h) / Math.max(1, stage.w * stage.h)).toFixed(3)),
      clickables: clickables.length,
      sceneTargets: sceneTargets.length,
      plates: plates.length,
      smallestTap: smallest === null ? null : Math.round(smallest),
      drawers: sides.map((el) => ({
        side: el.matches('.pc-left') ? 'left' : 'right',
        w: Math.round(rectOf(el).w),
        share: Number((rectOf(el).w / vw).toFixed(3)),
      })),
      phonePage: pages.length > 0,
      underDrawer,
      pans,
      layer: layer === null ? null : nameOf(layer),
      sheets: sheets.length,
      lowContrast,
      title: (document.querySelector('h1.hud-title')?.textContent ?? '').trim(),
    },
    rules,
  };
}
