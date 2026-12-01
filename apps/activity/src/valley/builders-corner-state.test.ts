import { describe, expect, it } from 'vitest';
import { homeInput } from '../workbench/home-sample';
import { communalDrop, cornerState, helperDrop, pileMaterial, pileSize } from './builders-corner';
import type { CommonsActions } from './CommonsBoard';
import {
  buildingPlace,
  openPlace,
  sampleCommons,
  waitingPlace,
  withCommons,
} from './commons-sample';
import { sampleValley } from './signpost-sample';

const free = homeInput('busy', true).creatures.map((c) => ({ ...c, busy: null, away: false }));
const [a] = free;
if (a === undefined) throw new Error('fixture');
const actions: CommonsActions = {
  give: () => Promise.resolve(true),
  post: () => Promise.resolve(true),
};
const valley = sampleValley(free, []);
const visitWith = (places: Parameters<typeof sampleCommons>[0], helperAt?: string) =>
  withCommons(
    valley,
    sampleCommons(places),
    helperAt === undefined ? undefined : { place: helperAt, creatureId: a.id },
  );

describe('communalDrop', () => {
  it('is communal:<place> for every place', () => {
    expect(communalDrop('bonfire')).toBe('communal:bonfire');
    expect(communalDrop('market')).toBe('communal:market');
    expect(communalDrop('school')).toBe('communal:school');
    expect(communalDrop('paddock')).toBe('communal:paddock');
  });
});

describe('cornerState: the one show rule', () => {
  it('stands, with the pile and the scaffolding, while the project is open below the top level', () => {
    const visit = visitWith({ places: [openPlace('bonfire', 1, 400, 0.5)] });
    const s = cornerState(visit, 'bonfire', actions, free);
    expect(s.pile).toEqual({ material: pileMaterial(1), size: pileSize(50) });
    expect(s.steps).toBeGreaterThan(0);
    expect(s.post).toEqual({ creatureId: null, actions });
    expect(s.helper).toBeUndefined();
  });

  it('stands while the server builds, with no scaffolding rising (the frame stands whole)', () => {
    const visit = visitWith({ places: [buildingPlace('market', 2, 2, ['Ada'])] });
    const s = cornerState(visit, 'market', actions, free);
    expect(s.pile).not.toBeNull();
    expect(s.pile?.material).toBe(pileMaterial(2));
    expect(s.steps).toBe(0);
  });

  it('is gone with nothing to build, and for a place that waits', () => {
    const visit = visitWith({
      places: [waitingPlace('school'), openPlace('paddock', 5, 600, 0.5)],
    });
    expect(cornerState(visit, 'school', actions, free).pile).toBeNull();
    expect(cornerState(visit, 'paddock', actions, free).pile).toBeNull();
  });

  it('stays for a posted helper whatever the level, and says who helps', () => {
    const visit = visitWith({ places: [openPlace('paddock', 5, 600, 0.5)] }, 'paddock');
    const s = cornerState(visit, 'paddock', actions, free);
    expect(s.pile).not.toBeNull();
    expect(s.helper?.id).toBe(a.id);
    expect(s.post?.creatureId).toBe(a.id);
    // The helper of another place is not this one's.
    expect(cornerState(visit, 'bonfire', actions, free).helper).toBeUndefined();
  });

  it('needs the commons actions and the place’s row', () => {
    const visit = visitWith({ places: [openPlace('bonfire', 1, 400, 0.5)] });
    expect(cornerState(visit, 'bonfire', undefined, free)).toMatchObject({
      pile: null,
      post: undefined,
    });
    expect(cornerState(visit, 'market', actions, free).pile).toBeNull();
    expect(cornerState(null, 'bonfire', actions, free).pile).toBeNull();
    expect(cornerState(undefined, 'bonfire', actions, free).post).toBeUndefined();
  });

  it('the pile grows with the project and changes with the level', () => {
    const at = (level: number, f: number) =>
      cornerState(
        visitWith({ places: [openPlace('bonfire', level, 400, f)] }),
        'bonfire',
        actions,
        free,
      ).pile;
    expect(at(1, 0.1)).toEqual({ material: 'timber', size: 's' });
    expect(at(2, 0.5)).toEqual({ material: 'timber', size: 'm' });
    expect(at(3, 0.8)).toEqual({ material: pileMaterial(3), size: 'l' });
  });
});

describe('helperDrop', () => {
  const calls: [string, string][] = [];
  const commons = {
    post: (place: string, id: string | null) => {
      calls.push([place, String(id)]);
      return Promise.resolve(true);
    },
  };

  it('posts a creature that is not the helper, and refuses the helper itself or a missing commons', () => {
    calls.length = 0;
    expect(helperDrop('market', 'c1', { creatureId: 'c2' }, commons)).toBe(true);
    expect(helperDrop('market', 'c1', undefined, commons)).toBe(true);
    expect(helperDrop('market', 'c1', { creatureId: 'c1' }, commons)).toBe(false);
    expect(helperDrop('market', 'c1', { creatureId: null }, undefined)).toBe(false);
    expect(calls).toEqual([
      ['market', 'c1'],
      ['market', 'c1'],
    ]);
  });
});
