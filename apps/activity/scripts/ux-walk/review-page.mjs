/**
 * Builds the UX audit's review page for Misa from the findings and a gallery of the walker (`docs/design/dev-tools.md`,
 * "The UX walker"): pictures first, few words, every picture enlarges on a tap, grouped by screen, severity as a colour and the
 * owner as an icon. With `--after <gallery>` each finding also shows the same picture from the fix branch, beside the before.
 *
 *   node scripts/ux-walk/review-page.mjs --findings ../../docs/design/ux-audit/findings.json \
 *     --before screenshots/ux-walk/base [--after screenshots/ux-walk/after] --out <dir>
 *
 * Writes `<out>/page.html`, `<out>/img/*` (the pictures it shows) and `<out>/files.json` (the published path of each picture and
 * where it is on disk, for the publish call). Nothing here ships in the game.
 */
/* global console */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const at = args.indexOf(flag);
  return at === -1 ? fallback : (args[at + 1] ?? fallback);
};
const findingsFile = resolve(argOf('--findings', '../../docs/design/ux-audit/findings.json'));
const before = resolve(argOf('--before', 'screenshots/ux-walk/base'));
const after = argOf('--after', null) === null ? null : resolve(argOf('--after', null));
const out = resolve(argOf('--out', 'screenshots/ux-walk/review-page'));
mkdirSync(join(out, 'img'), { recursive: true });

const data = JSON.parse(readFileSync(findingsFile, 'utf8'));
const findings = data.findings;
const index = JSON.parse(readFileSync(join(before, 'index.json'), 'utf8'));
const esc = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );

const files = {};
/** Copies a gallery picture beside the page and answers its published path (null when the gallery has none). */
const take = (gallery, tag, path) => {
  const from = join(gallery, path);
  if (!existsSync(from)) return null;
  const name = `img/${tag}-${path.replace(/[^a-zA-Z0-9.-]+/g, '_')}`;
  if (files[name] === undefined) {
    copyFileSync(from, join(out, name));
    files[name] = join(out, name);
  }
  return name;
};

const SCREENS = [
  ['valley', 'Valley map'],
  ['bonfire', 'Bonfire'],
  ['paddock', 'Paddock'],
  ['forge', 'Forge'],
  ['signpost', 'Signpost'],
  ['market', 'Market'],
  ['school', 'School'],
  ['visitor', 'Visitor'],
  ['house', 'House'],
  ['raid', 'Arena (raid)'],
  ['cave', 'Cave'],
  ['fair', 'Fairground'],
  ['creature', 'Creature page'],
  ['bag', 'Bag'],
  ['item', 'Item card'],
  ['gear-picker', 'Gear picker'],
  ['talent-picker', 'Talent picker'],
  ['knack-picker', 'Knack picker'],
  ['creature-picker', 'Creature pickers'],
  ['gazette', 'Gazette'],
  ['first-run', 'First run'],
  ['howto', 'How to Play'],
  ['settings', 'Settings'],
  ['everywhere', 'Everywhere'],
];
const OWNER = {
  valley: ['🏞️', 'Valley'],
  combat: ['⚔️', 'Combat'],
  housing: ['🏠', 'Housing'],
  art: ['🎨', 'Art'],
};
const SEVERITY = { blocks: 'Blocks use', hurts: 'Hurts', polish: 'Polish' };
const order = { blocks: 0, hurts: 1, polish: 2 };

/** Few words on the card: a long sentence is cut at a clause, the whole of it is behind More. */
const short = (text) => {
  if (text.length <= 150) return text;
  const head = text.slice(0, 150);
  const at = Math.max(
    head.lastIndexOf(', '),
    head.lastIndexOf('; '),
    head.lastIndexOf(': '),
    head.lastIndexOf(' ('),
  );
  return `${head.slice(0, at > 60 ? at : head.lastIndexOf(' '))} …`;
};

const card = (f) => {
  const shots = (f.pictures ?? []).slice(0, 2).map((path) => {
    const b = take(before, 'b', path);
    const a = after === null ? null : take(after, 'a', path);
    if (b === null) return '';
    const size = /--([a-z0-9-]+)\.png$/.exec(path)?.[1] ?? '';
    return `<figure class="shot${a === null ? '' : ' pair'}">
      <button type="button" class="zoom" data-src="${esc(b)}" aria-label="Enlarge: ${esc(f.what)}"><img src="${esc(b)}" alt="" loading="lazy"><span class="tag">${a === null ? esc(size) : `before · ${esc(size)}`}</span></button>
      ${a === null ? '' : `<button type="button" class="zoom" data-src="${esc(a)}" aria-label="Enlarge the picture after the fix"><img src="${esc(a)}" alt="" loading="lazy"><span class="tag after">after</span></button>`}
    </figure>`;
  });
  const [icon, ownerName] = OWNER[f.owner] ?? ['', f.owner];
  return `<article class="finding sev-${esc(f.severity)}" data-owner="${esc(f.owner)}" data-sev="${esc(f.severity)}" data-kind="${esc(f.kind)}"${f.status === undefined ? '' : ` data-status="${esc(f.status)}"`}>
    <div class="shots">${shots.join('')}</div>
    <div class="say">
      <p class="chips"><span class="sev">${esc(SEVERITY[f.severity] ?? f.severity)}</span><span class="owner" title="${esc(ownerName)}">${icon} ${esc(ownerName)}</span><span class="kind kind-${esc(f.kind)}">${f.kind === 'taste' ? '🎛️ Your pick' : '🔧 Just fix'}</span>${f.status === 'fixed' ? '<span class="done">✅ Fixed</span>' : ''}<span class="id">${esc(f.id)}</span></p>
      <p class="what">${esc(short(f.what))}</p>
      <details><summary>More</summary>${short(f.what) === f.what ? '' : `<p>${esc(f.what)}</p>`}<p>${esc(f.why ?? '')}</p><p><b>Idea:</b> ${esc(f.suggestion ?? '')}</p><p class="small">Rule: ${esc(f.rubric ?? '')}${f.rule ? ` · check <code>${esc(f.rule)}</code>` : ''} · sizes: ${esc((f.sizes ?? []).join(', '))} · states: ${esc((f.states ?? []).join(', '))}</p></details>
    </div>
  </article>`;
};

const groups = SCREENS.map(([id, name]) => [
  id,
  name,
  findings.filter((f) => f.screen === id).sort((a, b) => order[a.severity] - order[b.severity]),
]).filter(([, , list]) => list.length > 0);
const known = new Set(SCREENS.map(([id]) => id));
const rest = findings.filter((f) => !known.has(f.screen));
if (rest.length > 0) groups.push(['other', 'Other', rest]);

const n = (pick) => findings.filter(pick).length;
const html = `<title>Leet Creatures UX Audit</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jersey+10&family=Inter:wght@400;600&display=swap">
<style>
/* Layout: a sticky strip of filters, then one band per screen; each finding is a picture row with one sentence beside it. */
:root {
  --bg: #1b1730; --panel: #262042; --line: #3a3260; --fg: #ece8ff; --dim: #a9a2cf; --gold: #f2c14e;
  --blocks: #ff5d5d; --hurts: #ffa53c; --polish: #6fb7ff; --good: #5fd08a;
  --display: 'Jersey 10', 'Courier New', monospace; --body: Inter, system-ui, sans-serif;
  color-scheme: dark;
}
body { background: var(--bg); color: var(--fg); font: 15px/1.45 var(--body); padding-block: 0 48px;
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
header.top { padding-block: 20px 8px; max-width: 1200px; margin: 0 auto; }
h1 { font: 400 40px/1 var(--display); margin: 0 0 6px; color: var(--gold); letter-spacing: 0.02em; }
.sub { color: var(--dim); margin: 0; }
.counts { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; }
.counts li { background: var(--panel); border: 2px solid var(--line); padding: 6px 10px; font: 400 20px/1 var(--display); }
.counts b { font-weight: 400; font-size: 26px; margin-right: 6px; }
.filters { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 5; background: var(--bg); padding-block: 10px; display: flex;
  flex-wrap: wrap; gap: 6px; max-width: 1200px; margin: 0 auto; border-bottom: 2px solid var(--line); }
.filters button { font: 600 13px var(--body); color: var(--fg); background: var(--panel); border: 2px solid var(--line); padding: 7px 10px;
  min-height: 40px; cursor: pointer; }
.filters button[aria-pressed="true"] { border-color: var(--gold); color: var(--gold); }
.filters button:focus-visible, .zoom:focus-visible, summary:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
main { max-width: 1200px; margin: 0 auto; }
section.screen { margin-top: 28px; }
h2 { font: 400 30px/1 var(--display); margin: 0 0 10px; display: flex; gap: 10px; align-items: baseline; }
h2 small { font: 400 14px var(--body); color: var(--dim); }
.finding { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 14px; background: var(--panel);
  border-left: 6px solid var(--line); padding: 12px; margin-bottom: 10px; }
.finding.sev-blocks { border-left-color: var(--blocks); }
.finding.sev-hurts { border-left-color: var(--hurts); }
.finding.sev-polish { border-left-color: var(--polish); }
.shots { display: flex; gap: 8px; min-width: 0; align-items: flex-start; }
.shot { margin: 0; flex: 1 1 0; min-width: 0; display: flex; gap: 4px; }
.zoom { position: relative; padding: 0; border: 2px solid var(--line); background: #000; cursor: zoom-in; flex: 1 1 0; min-width: 0; }
.zoom img { display: block; width: 100%; max-height: 300px; object-fit: contain; image-rendering: pixelated; }
.tag { position: absolute; left: 0; bottom: 0; background: #000c; color: var(--fg); font-size: 11px; padding: 2px 6px; }
.tag.after { color: var(--good); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; font-size: 12px; align-items: center; }
.chips span { padding: 2px 8px; border: 1px solid var(--line); white-space: nowrap; }
.sev-blocks .sev { background: var(--blocks); color: #230000; border-color: var(--blocks); }
.sev-hurts .sev { background: var(--hurts); color: #2a1500; border-color: var(--hurts); }
.sev-polish .sev { background: var(--polish); color: #001a33; border-color: var(--polish); }
.kind-taste { border-color: var(--gold) !important; color: var(--gold); }
.done { color: var(--good); border-color: var(--good) !important; }
.id { color: var(--dim); border: 0 !important; margin-left: auto; }
.what { margin: 0 0 6px; font-size: 16px; }
details { color: var(--dim); font-size: 13.5px; }
summary { cursor: pointer; color: var(--fg); padding: 6px 0; }
details p { margin: 4px 0; }
.small { font-size: 12px; }
code { font-size: 12px; }
.empty { color: var(--dim); padding: 24px 0; }
.box { position: fixed; inset: 0; background: #000e; z-index: 20; display: flex; align-items: center; justify-content: center;
  cursor: zoom-out; padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px); overflow: auto; }
.box[hidden] { display: none; }
.box img { max-width: 100%; max-height: 100%; image-rendering: pixelated; }
.box.full { align-items: flex-start; justify-content: flex-start; }
.box.full img { max-width: none; max-height: none; }
@media (max-width: 720px) {
  .finding { grid-template-columns: minmax(0, 1fr); }
  h1 { font-size: 32px; }
}
</style>
<header class="top">
  <h1>UX audit</h1>
  <p class="sub">${esc(data.summary ?? '')} Tap a picture to enlarge it. ${esc(String(index.totals.states))} states, ${esc(String(index.totals.pictures))} pictures looked at.</p>
  <ul class="counts">
    <li style="color:var(--blocks)"><b>${String(n((f) => f.severity === 'blocks'))}</b>block use</li>
    <li style="color:var(--hurts)"><b>${String(n((f) => f.severity === 'hurts'))}</b>hurt</li>
    <li style="color:var(--polish)"><b>${String(n((f) => f.severity === 'polish'))}</b>polish</li>
    <li style="color:var(--gold)"><b>${String(n((f) => f.kind === 'taste'))}</b>need your pick</li>
    ${after === null ? '' : `<li style="color:var(--good)"><b>${String(n((f) => f.status === 'fixed'))}</b>fixed</li>`}
  </ul>
</header>
<nav class="filters" aria-label="Filters">
  <button type="button" data-f="all" aria-pressed="true">All</button>
  <button type="button" data-f="kind:taste" aria-pressed="false">🎛️ Your pick</button>
  <button type="button" data-f="sev:blocks" aria-pressed="false">Blocks use</button>
  <button type="button" data-f="sev:hurts" aria-pressed="false">Hurts</button>
  <button type="button" data-f="sev:polish" aria-pressed="false">Polish</button>
  <button type="button" data-f="owner:valley" aria-pressed="false">🏞️ Valley</button>
  <button type="button" data-f="owner:combat" aria-pressed="false">⚔️ Combat</button>
  <button type="button" data-f="owner:housing" aria-pressed="false">🏠 Housing</button>
  <button type="button" data-f="owner:art" aria-pressed="false">🎨 Art</button>
</nav>
<main>
${groups
  .map(
    ([id, name, list]) =>
      `<section class="screen" id="${esc(id)}"><h2>${esc(name)} <small>${String(list.length)}</small></h2>${list.map(card).join('\n')}</section>`,
  )
  .join('\n')}
<p class="empty" id="none" hidden>Nothing matches this filter.</p>
</main>
<div class="box" id="box" hidden role="dialog" aria-label="Picture, enlarged"><img alt="" id="box-img"></div>
<script>
(() => {
  const box = document.getElementById('box');
  const img = document.getElementById('box-img');
  let opener = null;
  document.addEventListener('click', (e) => {
    const zoom = e.target.closest('.zoom');
    if (zoom) {
      opener = zoom;
      img.src = zoom.dataset.src;
      box.classList.remove('full');
      box.hidden = false;
      return;
    }
    if (e.target === img && !box.classList.contains('full')) { box.classList.add('full'); return; }
    if (!box.hidden && box.contains(e.target)) { box.hidden = true; if (opener) opener.focus(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !box.hidden) { box.hidden = true; if (opener) opener.focus(); }
  });
  const buttons = [...document.querySelectorAll('.filters button')];
  const apply = (f) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.f === f));
    const [key, value] = f.split(':');
    let shown = 0;
    for (const el of document.querySelectorAll('.finding')) {
      const on = f === 'all' || el.dataset[key] === value;
      el.hidden = !on;
      if (on) shown += 1;
    }
    for (const s of document.querySelectorAll('section.screen')) s.hidden = !s.querySelector('.finding:not([hidden])');
    document.getElementById('none').hidden = shown > 0;
  };
  for (const b of buttons) b.addEventListener('click', () => apply(b.dataset.f));
})();
</script>
`;
writeFileSync(join(out, 'page.html'), html);
writeFileSync(join(out, 'files.json'), `${JSON.stringify(files, null, 1)}\n`);
console.log(
  `${String(findings.length)} findings, ${String(Object.keys(files).length)} pictures -> ${join(out, 'page.html')}`,
);
