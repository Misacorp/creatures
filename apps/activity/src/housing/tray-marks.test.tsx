import { describe, expect, it } from 'vitest';
import { SAMPLE_STATE } from '../creature-card-sample';
import type { Creature } from '../api';
import { houseTrayMark } from './tray-marks';

const base = SAMPLE_STATE.creatures[0];
if (base === undefined) throw new Error('no sample creature');
const input = { trips: [], jobs: null, now: 0 };
const nobody = { picked: null, asleepIn: () => null };

describe('the House tray marks', () => {
  it('marks the creature in hand and the one asleep, with where', () => {
    expect(houseTrayMark(base, input, { ...nobody, picked: base.id }).state).toBe('picked');
    const asleep = houseTrayMark(base, input, { picked: null, asleepIn: () => 'Loft' });
    expect(asleep.state).toBe('resting');
    expect(asleep.label).toContain('Asleep in the Loft');
  });

  it('keeps the valley’s mark and words on a free creature that can evolve', () => {
    const evolving: Creature = {
      ...base,
      busy: null,
      evolution: { toSpecies: 'emberling', level: 5, essence: 0, available: true },
    };
    const mark = houseTrayMark(evolving, input, nobody);
    expect(mark.state).toBe('evolve');
    expect(mark.mark).toBeDefined();
    expect(mark.label).toContain('Can evolve.');
    expect(mark.label).toContain('Tap to pick it.');
  });

  it('leaves a plain free creature without a mark', () => {
    const plain: Creature = { ...base, busy: null };
    delete plain.evolution;
    const mark = houseTrayMark(plain, input, nobody);
    expect(mark.state).toBe('free');
    expect(mark.mark).toBeUndefined();
  });
});
