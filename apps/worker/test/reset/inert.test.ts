// The reset is wired (docs/design/reset-build.md, "What the release PR must add"), and these source-level checks (the module graph as text)
// keep the wiring narrow: the wipe is reachable from one function only, behind one switch, and the config pins the switch, the archive,
// the secret and the game switches the release turns on.
import { describe, expect, it } from 'vitest';
import wranglerText from '../../wrangler.jsonc?raw';
import { DEV_ACTION_TOOLS, DEV_READ_TOOLS } from '../../src/dev-schemas';

const sources = (
  import.meta as unknown as {
    glob: (
      pattern: string,
      options: { query: string; import: string; eager: true },
    ) => Record<string, string>;
  }
).glob('../../src/**/*.ts', { query: '?raw', import: 'default', eager: true });

const files = Object.entries(sources).map(([path, text]) => ({
  path: path.replace('../../', ''),
  text,
}));
const outside = files.filter((f) => !f.path.startsWith('src/reset/'));
const inside = files.filter((f) => f.path.startsWith('src/reset/'));

interface Wrangler {
  durable_objects: { bindings: { name: string; class_name: string }[] };
  migrations: { tag: string; new_sqlite_classes?: string[] }[];
  secrets: { required: string[] };
  vars: Record<string, string>;
  env: Record<
    string,
    {
      durable_objects: { bindings: { name: string; class_name: string }[] };
      secrets: { required: string[] };
      vars: Record<string, string>;
    }
  >;
}
const wrangler = JSON.parse(
  wranglerText
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n'),
) as Wrangler;

describe('the reset is wired narrowly', () => {
  it('finds the sources it scans', () => {
    expect(files.length).toBeGreaterThan(200);
    expect(inside.map((f) => f.path)).toContain('src/reset/wipe.ts');
  });

  it('only the object, the migrations, the dry run and the entry import from src/reset/', () => {
    const imports = outside.flatMap((f) =>
      [...f.text.matchAll(/from\s+'(\.\.?\/reset\/[^']+)'/g)].map(
        (m) => `${f.path} -> ${m[1] ?? ''}`,
      ),
    );
    expect(imports.sort()).toEqual(
      [
        'src/dev-tools.ts -> ./reset/dry-run',
        'src/guild-world.ts -> ./reset/new-valley',
        'src/guild-world.ts -> ./reset/settler-archive',
        'src/guild-world.ts -> ./reset/trigger',
        'src/index.ts -> ./reset/settler-archive',
        'src/migrations.ts -> ./reset/reset-migration',
      ].sort(),
    );
  });

  it('nothing outside src/reset/ names the wipe, the archive store or the receipt checks', () => {
    for (const f of outside) {
      expect(f.text, f.path).not.toMatch(/wipeGuild|WipeRefused|ArchiveStore|checkReceipt/);
    }
  });

  it('the secret is read in one place: the object that makes the trigger', () => {
    const readers = outside.filter((f) => f.text.includes('SETTLER_HMAC_KEY')).map((f) => f.path);
    expect(readers).toEqual(['src/guild-world.ts']);
  });

  it('only the trigger calls the wipe, once, and the trigger is made in one place, behind SETTLERS_RESET', () => {
    const callers = inside
      .filter((f) => f.path !== 'src/reset/wipe.ts')
      .filter((f) => /wipeGuild\s*\(/.test(f.text))
      .map((f) => f.path);
    expect(callers).toEqual(['src/reset/trigger.ts']);
    const trigger = inside.find((f) => f.path === 'src/reset/trigger.ts')?.text ?? '';
    expect(trigger.match(/wipeGuild\s*\(/g)).toHaveLength(1);
    // The wipe is only reached after the archive answered a receipt: the wipe step reads the stored one.
    expect(trigger).toContain('receipt_json');
    // The dry run reads the table lists only, never the wipe itself.
    const dry = inside.find((f) => f.path === 'src/reset/dry-run.ts');
    expect(dry?.text).not.toContain("'./wipe'");
    // The trigger exists only where the switch is on: nothing else makes one, and the switch is checked before it is made.
    const makers = outside.filter((f) => /new ResetTrigger\(/.test(f.text)).map((f) => f.path);
    expect(makers).toEqual(['src/guild-world.ts']);
    const world = outside.find((f) => f.path === 'src/guild-world.ts')?.text ?? '';
    const gate = world.indexOf("this.env.SETTLERS_RESET !== 'on'");
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(world.indexOf('new ResetTrigger('));
    // Only the object's start-up, the alarm and the two guards read the trigger's state.
    expect(world.match(/this\.reset\?\./g)?.length).toBeGreaterThan(2);
  });

  it('no dev tool names the reset beyond the read-only dry run', () => {
    // (`reset-raids-dungeons`, `reset-account` and the others are older tools of single tables and players, not this reset.)
    expect(
      DEV_ACTION_TOOLS.filter((t) => /wipe-guild|archive|settler|dry-run|reset-guild/.test(t)),
    ).toEqual([]);
    expect(DEV_READ_TOOLS.filter((t) => /wipe|archive|settler|reset/.test(t))).toEqual([
      'reset-dry-run',
    ]);
    // The dry run is a GET: the POST route has no way to name it.
    const dev = outside.find((f) => f.path === 'src/dev-tools.ts')?.text ?? '';
    expect(dev).toContain("toolId === 'reset-dry-run'");
    expect(dev).not.toMatch(/'reset-dry-run':\s*tool\(/);
  });

  it('draws every random value from crypto, never Math.random', () => {
    for (const f of inside) expect(f.text, f.path).not.toContain('Math.random');
  });
});

describe('the configuration of the release', () => {
  it('binds the archive in every environment, with its own Durable Object migration (v4)', () => {
    const binding = { name: 'SETTLER_ARCHIVE', class_name: 'SettlerArchive' };
    expect(wrangler.durable_objects.bindings).toContainEqual(binding);
    for (const name of ['staging', 'production']) {
      expect(wrangler.env[name]?.durable_objects.bindings, name).toContainEqual(binding);
    }
    expect(wrangler.migrations.at(-1)).toEqual({
      tag: 'v4',
      new_sqlite_classes: ['SettlerArchive'],
    });
    expect(wrangler.migrations.map((m) => m.tag)).toEqual(['v1', 'v2', 'v3', 'v4']);
  });

  it('requires the HMAC secret in staging and production', () => {
    for (const name of ['staging', 'production']) {
      expect(wrangler.env[name]?.secrets.required, name).toContain('SETTLER_HMAC_KEY');
    }
    // No value of it anywhere in the config.
    expect(wranglerText).not.toMatch(/SETTLER_HMAC_KEY["']?\s*:\s*["'][^"']/);
  });

  it('SETTLERS_RESET is off at the top level (local dev) and on in staging and in production', () => {
    expect(wrangler.vars['SETTLERS_RESET']).toBe('off');
    expect(wrangler.env['staging']?.vars['SETTLERS_RESET']).toBe('on');
    expect(wrangler.env['production']?.vars['SETTLERS_RESET']).toBe('on');
  });

  it('the release turns combat v2 and the valley on in production; housing stays off there', () => {
    const prod = wrangler.env['production']?.vars ?? {};
    expect(prod['COMBAT_V2']).toBe('on');
    expect(prod['VALLEY']).toBe('on');
    expect(prod['VALLEY_SYSTEMS']).toBe('on');
    expect(prod['HOUSING']).toBe('off');
    // The top level (local dev) and staging keep their own values.
    expect(wrangler.vars['COMBAT_V2']).toBe('off');
    expect(wrangler.vars['VALLEY']).toBe('off');
    expect(wrangler.vars['VALLEY_SYSTEMS']).toBe('off');
    expect(wrangler.vars['HOUSING']).toBe('on');
    expect(wrangler.env['staging']?.vars['HOUSING']).toBe('on');
  });
});
