/**
 * The UX walker: one command that drives the real game in a browser and photographs every screen in every state at every window
 * size, into a gallery with a machine-readable index, and checks each picture against Misa's rules (`docs/design/dev-tools.md`,
 * "The UX walker").
 *
 *   pnpm ux:walk                              every state, every size (about 10 minutes)
 *   pnpm ux:walk --screen forge               one screen (or several: forge,market)
 *   pnpm ux:walk --state forge/anvil          one state
 *   pnpm ux:walk --size phone-360,desktop     some sizes (phone-360, phone-412, popout, desktop, hd)
 *   pnpm ux:walk --label after                the gallery's folder name (default: the branch)
 *   pnpm ux:walk --list                       print the catalogue and stop
 *   pnpm ux:walk --strict                     exit 1 when a rule fails or a state cannot be reached
 *
 * The game is the valley e2e's (`e2e-valley.mjs`: the real page on captured fixtures, with every shipping switch on); the states
 * are data in `ux-walk/catalogue/`, the rules are `ux-walk/rules.mjs`. One browser per size runs side by side.
 *
 * Writes `screenshots/ux-walk/<label>/` (gitignored): `<screen>/<state>--<size>.png`, `index.json` (one row per picture: screen,
 * state, size, path, the measured facts and a pass or fail per rule with the offending elements) and `summary.md`.
 */
/* global console */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { CATALOGUE } from './ux-walk/catalogue/index.mjs';
import { RULES } from './ux-walk/rules.mjs';
import { SIZES } from './ux-walk/sizes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const at = args.indexOf(flag);
  return at === -1 ? fallback : (args[at + 1] ?? fallback);
};

if (args.includes('--list')) {
  for (const e of CATALOGUE)
    console.log(`${`${e.screen}/${e.state}`.padEnd(40)} ${e.owner ?? ''}\t${e.title ?? ''}`);
  console.log(`${String(CATALOGUE.length)} states, ${String(Object.keys(SIZES).length)} sizes`);
  process.exit(0);
}

const branch = (() => {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: here })
      .toString()
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-');
  } catch {
    return 'run';
  }
})();
const commit = (() => {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: here }).toString().trim();
  } catch {
    return null;
  }
})();
const label = argOf('--label', branch);
const gallery = resolve(argOf('--gallery', join(here, '../screenshots/ux-walk', label)));
const sizes = (argOf('--size', null) ?? Object.keys(SIZES).join(',')).split(',');
if (!/^[A-Za-z0-9._-]+$/.test(label) || label === '.' || label === '..') {
  console.log(
    `ux-walk: "${label}" is not a label (letters, digits, dot, dash and underscore only)`,
  );
  process.exit(2);
}
/** A run of some screens, states or sizes, or a join, adds to the gallery that is there; only a full run starts it afresh. */
const partial =
  args.includes('--screen') ||
  args.includes('--state') ||
  args.includes('--size') ||
  args.includes('--join');
// A full run empties its gallery first, and only a folder that is a gallery (or is not there yet): never another folder by mistake.
if (!partial && existsSync(gallery)) {
  if (!existsSync(join(gallery, 'parts')) && !existsSync(join(gallery, 'index.json'))) {
    console.log(`ux-walk: ${gallery} is not a gallery of the walker; not emptying it`);
    process.exit(2);
  }
  rmSync(gallery, { recursive: true, force: true });
}
mkdirSync(join(gallery, 'parts'), { recursive: true });

const pass = ['--screen', '--state'].flatMap((flag) =>
  argOf(flag, null) === null ? [] : [flag, argOf(flag, null)],
);
/** One process (its own server and browser) per size, side by side. */
const runSize = (size) =>
  new Promise((done) => {
    const child = spawn(
      process.execPath,
      [join(here, 'e2e-valley.mjs'), '--gallery', gallery, '--size', size, ...pass],
      {
        cwd: join(here, '..'),
        env: { ...process.env, UX_WALK: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    const lines = [];
    const take = (chunk) => {
      for (const line of chunk.toString().split('\n')) {
        if (line.trim() === '') continue;
        lines.push(line);
        if (!line.startsWith('ok  ')) console.log(line);
      }
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    child.on('close', (code) => done({ size, code, lines }));
  });

const started = Date.now();
// `--join` walks nothing: it builds the index again from the parts already in the gallery (after a run that was cut short).
const ran = args.includes('--join') ? [] : await Promise.all(sizes.map(runSize));
for (const r of ran)
  if (r.code !== 0) console.log(`ux-walk: the ${r.size} run stopped with code ${String(r.code)}`);

// --- Join the parts; a partial run replaces its rows in the index that is there -------------------------------
const indexFile = join(gallery, 'index.json');
const keyOf = (row) => `${row.screen}/${row.state}@${row.size}`;
const rows = new Map();
if (partial && existsSync(indexFile))
  for (const row of JSON.parse(readFileSync(indexFile, 'utf8')).pictures) rows.set(keyOf(row), row);
for (const size of sizes) {
  const part = join(gallery, 'parts', `${size}.json`);
  if (!existsSync(part)) continue;
  for (const row of JSON.parse(readFileSync(part, 'utf8'))) rows.set(keyOf(row), row);
}
const order = new Map(CATALOGUE.map((e, i) => [`${e.screen}/${e.state}`, i]));
// A state that left the catalogue leaves the index too.
for (const [key, row] of rows) if (!order.has(`${row.screen}/${row.state}`)) rows.delete(key);
const sizeOrder = Object.keys(SIZES);
const pictures = [...rows.values()].sort(
  (a, b) =>
    (order.get(`${a.screen}/${a.state}`) ?? 1e6) - (order.get(`${b.screen}/${b.state}`) ?? 1e6) ||
    sizeOrder.indexOf(a.size) - sizeOrder.indexOf(b.size),
);

// A state that was not reached fails a rule of its own, and no other rule may pass on it: a picture of the wrong screen proves
// nothing (a renamed selector once hid a regression behind a pass).
for (const row of pictures) {
  row.rules = row.rules.filter((r) => r.rule !== 'reached');
  if (!row.reached)
    for (const r of row.rules) {
      r.status = 'na';
      r.count = 0;
      r.offenders = [];
    }
  row.rules.unshift({
    rule: 'reached',
    status: row.reached ? 'pass' : 'fail',
    count: row.reached ? 0 : 1,
    offenders: row.reached
      ? []
      : [{ what: `${row.screen}/${row.state}`, detail: String(row.error), rect: null }],
  });
}

// Rule 7 needs two pictures: the scene of a state against the scene of its base state, at the same size.
for (const row of pictures) {
  const at = row.rules.findIndex((r) => r.rule === 'no-sheet');
  const result = { rule: 'scene-stable', status: 'na', count: 0, offenders: [] };
  const base = row.base === null ? undefined : rows.get(`${row.screen}/${row.base}@${row.size}`);
  const a = base?.facts?.art;
  const b = row.facts?.art;
  if (a !== undefined && a !== null && b !== undefined && b !== null && row.facts.sceneShown) {
    const grew = Math.abs(a.w - b.w) > 1 || Math.abs(a.h - b.h) > 1;
    const moved = Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1;
    result.status = grew ? 'fail' : moved ? 'warn' : 'pass';
    if (grew || moved) {
      result.count = 1;
      result.offenders.push({
        what: 'the scene',
        detail: grew
          ? `rescaled from ${String(a.w)}x${String(a.h)} to ${String(b.w)}x${String(b.h)} against "${row.base}"`
          : `moved by ${String(b.x - a.x)}, ${String(b.y - a.y)} px against "${row.base}" (a pan to keep the clicked thing clear is allowed)`,
        rect: b,
      });
    }
  }
  const old = row.rules.findIndex((r) => r.rule === 'scene-stable');
  if (old !== -1) row.rules[old] = result;
  else row.rules.splice(at === -1 ? row.rules.length : Math.max(0, at - 3), 0, result);
  row.rules.sort(
    (x, y) => RULES.findIndex(([id]) => id === x.rule) - RULES.findIndex(([id]) => id === y.rule),
  );
}

const count = (status) =>
  Object.fromEntries(
    RULES.map(([id]) => [
      id,
      pictures.filter((p) => p.rules.some((r) => r.rule === id && r.status === status)).length,
    ]),
  );
const index = {
  label,
  branch,
  commit,
  at: new Date().toISOString(),
  sizes: Object.fromEntries(sizeOrder.map((id) => [id, SIZES[id]])),
  rules: Object.fromEntries(RULES),
  totals: {
    states: new Set(pictures.map((p) => `${p.screen}/${p.state}`)).size,
    pictures: pictures.length,
    lost: pictures.filter((p) => !p.reached).length,
    fail: count('fail'),
    warn: count('warn'),
  },
  pictures,
};
writeFileSync(indexFile, `${JSON.stringify(index, null, 1)}\n`);

// --- The summary --------------------------------------------------------------------------------------------
const lines = [
  `# UX walk: ${label}${commit === null ? '' : ` (${commit})`}`,
  '',
  `${String(index.totals.states)} states, ${String(pictures.length)} pictures at ${String(sizeOrder.length)} sizes; ${String(index.totals.lost)} not reached.`,
  '',
  `| Rule | Fails | Warns | ${sizeOrder.join(' | ')} |`,
  `| --- | --- | --- | ${sizeOrder.map(() => '---').join(' | ')} |`,
  ...RULES.map(
    ([id, text]) =>
      `| ${id}: ${text} | ${String(index.totals.fail[id])} | ${String(index.totals.warn[id])} | ${sizeOrder
        .map((s) =>
          String(
            pictures.filter(
              (p) => p.size === s && p.rules.some((r) => r.rule === id && r.status === 'fail'),
            ).length,
          ),
        )
        .join(' | ')} |`,
  ),
  '',
  '## Failures by state',
  '',
];
for (const p of pictures) {
  const fails = p.rules.filter((r) => r.status === 'fail');
  if (p.reached && fails.length === 0) continue;
  lines.push(
    `- **${p.screen}/${p.state}** at ${p.size}: ${p.reached ? '' : `NOT REACHED (${String(p.error)}) `}`,
  );
  for (const r of fails)
    lines.push(
      `  - ${r.rule} (${String(r.count)}): ${r.offenders
        .slice(0, 3)
        .map((o) => `${o.what}: ${o.detail}`)
        .join('; ')}`,
    );
}
writeFileSync(join(gallery, 'summary.md'), `${lines.join('\n')}\n`);

console.log(
  `\n${String(index.totals.states)} states, ${String(pictures.length)} pictures, ${String(index.totals.lost)} not reached, in ${String(Math.round((Date.now() - started) / 1000))} s`,
);
for (const [id] of RULES)
  console.log(
    `  ${id.padEnd(16)} fail ${String(index.totals.fail[id]).padStart(3)}   warn ${String(index.totals.warn[id]).padStart(3)}`,
  );
console.log(`gallery: ${gallery}\nindex:   ${indexFile}`);
const bad = index.totals.lost + Object.values(index.totals.fail).reduce((a, b) => a + b, 0);
process.exit(args.includes('--strict') && bad > 0 ? 1 : 0);
