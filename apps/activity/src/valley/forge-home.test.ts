/**
 * What came home since the last look (`forge-home.ts`): the pieces the floors brought home are the bag's `craft` pieces without a maker;
 * a number per viewer, kept in the browser, says what was seen; the first look only sets it; storage that is missing, blocked or full
 * means no reveal and never an error.
 */
import { describe, expect, it } from 'vitest';
import { SAMPLE_GEAR } from '../creature-card-sample';
import type { GearItem } from '../gear-types';
import {
  HOME_MAX,
  cameHome,
  homeAnswer,
  homeKey,
  lookAtForge,
  seenInCrate,
  newestHome,
  type HomeStorage,
} from './forge-home';

const BASE = SAMPLE_GEAR.items[0];
if (BASE === undefined) throw new Error('fixture');

const item = (id: string, createdAt: number, extra: Partial<GearItem> = {}): GearItem => ({
  ...BASE,
  id,
  createdAt,
  source: 'craft',
  madeBy: null,
  equippedOn: null,
  ...extra,
});

function fake(start: Record<string, string> = {}): HomeStorage & { data: Record<string, string> } {
  const data = { ...start };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe('the pieces that came home', () => {
  it('are the floors’ pieces newer than the mark, oldest first', () => {
    const items = [item('c', 300), item('a', 100), item('b', 200)];
    expect(cameHome(items, 100).map((i) => i.id)).toEqual(['b', 'c']);
    expect(cameHome(items, 300)).toEqual([]);
  });

  it('leave out a Workshop craft (it has a maker) and anything not crafted', () => {
    const items = [
      item('w', 500, { madeBy: { name: 'Sprig', at: 500 } }),
      item('r', 500, { source: 'raid' }),
      item('f', 500),
    ];
    expect(cameHome(items, 0).map((i) => i.id)).toEqual(['f']);
    expect(newestHome(items)).toBe(500);
    expect(newestHome([items[0] as GearItem, items[1] as GearItem])).toBe(0);
  });

  it('keep both pieces that share the newest time, and none of them again after a look', () => {
    const items = [item('a', 100), item('b', 300), item('c', 300)];
    expect(cameHome(items, 100).map((i) => i.id)).toEqual(['b', 'c']);
    const s = fake();
    lookAtForge([item('z', 100)], s, 'u1');
    expect(lookAtForge(items, s, 'u1')).toHaveLength(2);
    expect(lookAtForge(items, s, 'u1')).toHaveLength(0);
  });

  it('show at most the newest few', () => {
    const items = Array.from({ length: HOME_MAX + 4 }, (_, i) => item(`p${String(i)}`, i + 1));
    const shown = cameHome(items, 0);
    expect(shown).toHaveLength(HOME_MAX);
    expect(shown[HOME_MAX - 1]?.id).toBe(`p${String(HOME_MAX + 3)}`);
  });
});

describe('looking at the Forge', () => {
  it('the first look reveals nothing and sets the mark to what the bag holds', () => {
    const s = fake();
    expect(lookAtForge([item('a', 100), item('b', 200)], s, 'u1')).toEqual([]);
    expect(JSON.parse(s.data[homeKey('u1')] ?? '{}')).toEqual({ mark: 200 });
  });

  it('a later look reveals what is newer, once', () => {
    const s = fake();
    lookAtForge([item('a', 100)], s, 'u1');
    const bag = [item('a', 100), item('b', 250), item('c', 260)];
    expect(lookAtForge(bag, s, 'u1').map((i) => i.id)).toEqual(['b', 'c']);
    expect(lookAtForge(bag, s, 'u1')).toEqual([]);
  });

  it('keeps one mark per viewer', () => {
    const s = fake();
    lookAtForge([item('a', 100)], s, 'u1');
    lookAtForge([item('a', 100)], s, 'u2');
    const bag = [item('b', 250)];
    expect(lookAtForge(bag, s, 'u1')).toHaveLength(1);
    expect(lookAtForge(bag, s, 'u2')).toHaveLength(1);
  });

  it('never moves the mark back (a dismantled piece does not bring old ones back)', () => {
    const s = fake();
    lookAtForge([item('a', 400)], s, 'u1');
    lookAtForge([item('z', 50)], s, 'u1');
    expect(JSON.parse(s.data[homeKey('u1')] ?? '{}')).toEqual({ mark: 400 });
  });

  it('treats unreadable data as a first look', () => {
    const s = fake({ [homeKey('u1')]: '{not json' });
    expect(lookAtForge([item('a', 100)], s, 'u1')).toEqual([]);
    const t = fake({ [homeKey('u1')]: JSON.stringify({ mark: 'soon' }) });
    expect(lookAtForge([item('a', 100)], t, 'u1')).toEqual([]);
  });

  it('shows nothing and does not throw without storage, or when it throws', () => {
    expect(lookAtForge([item('a', 100)], null, 'u1')).toEqual([]);
    const broken: HomeStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(lookAtForge([item('a', 100)], broken, 'u1')).toEqual([]);
    const full: HomeStorage = {
      ...fake(),
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(lookAtForge([item('a', 100)], full, 'u1')).toEqual([]);
  });
});

describe('pieces seen in the sealed crate', () => {
  it('move the mark up so they do not come back as home', () => {
    const s = fake();
    lookAtForge([item('a', 100)], s, 'u1');
    seenInCrate([{ item: { createdAt: 400 } }, { item: { createdAt: 350 } }], s, 'u1');
    expect(lookAtForge([item('a', 100), item('x', 350), item('y', 400)], s, 'u1')).toEqual([]);
    expect(lookAtForge([item('n', 450)], s, 'u1')).toHaveLength(1);
  });

  it('do nothing before a first look, without storage, or for an older piece', () => {
    const s = fake();
    seenInCrate([{ item: { createdAt: 400 } }], s, 'u1');
    expect(s.data).toEqual({});
    seenInCrate([{ item: { createdAt: 400 } }], null, 'u1');
    lookAtForge([item('a', 500)], s, 'u1');
    seenInCrate([{ item: { createdAt: 400 } }], s, 'u1');
    expect(JSON.parse(s.data[homeKey('u1')] ?? '{}')).toEqual({ mark: 500 });
  });
});

describe('the reveal’s answer', () => {
  it('carries the pieces, who wears them, nothing sealed', () => {
    const answer = homeAnswer([item('a', 1, { equippedOn: 'c-1' }), item('b', 2)]);
    expect(answer.pieces.map((p) => p.wornBy)).toEqual(['c-1', null]);
    expect(answer.sealed).toBe(0);
    expect(answer.bagFull).toBe(false);
  });
});
