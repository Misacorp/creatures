import { describe, expect, it } from 'vitest';
import { liftFor, plateShift, visibleSpan } from './plate-nudge';

describe('what of the scene is in sight', () => {
  it('is the scene inside the stage and clear of the drawers', () => {
    const view = { from: -716, to: 564 };
    expect(visibleSpan(view, { from: 0, to: 1280 }, null, 928)).toEqual({ from: 0, to: 564 });
    expect(visibleSpan({ from: 0, to: 1280 }, { from: 0, to: 1280 }, 352, 928)).toEqual({
      from: 352,
      to: 928,
    });
    expect(visibleSpan({ from: 0, to: 300 }, null, null, null)).toEqual({ from: 0, to: 300 });
  });

  it('is never negative when a drawer covers all of it', () => {
    const span = visibleSpan({ from: 0, to: 200 }, null, 300, null);
    expect(span.to - span.from).toBe(0);
  });
});

describe('a room plate that a fixture plate lies on', () => {
  const room = { top: 100, bottom: 200 };
  it('stays when nothing lies on it', () => {
    expect(liftFor({ top: 170, bottom: 184 }, { top: 190, bottom: 204 }, room)).toBe(0);
  });
  it('goes up clear of the plate on it, with a gap', () => {
    expect(liftFor({ top: 170, bottom: 184 }, { top: 176, bottom: 190 }, room)).toBe(10);
  });
  it('is left out when the room is too low to hold it above', () => {
    expect(liftFor({ top: 170, bottom: 184 }, { top: 100, bottom: 190 }, room)).toBeNull();
  });
});

describe('where a plate goes in what is in sight', () => {
  const sight = { from: 0, to: 928 };

  it("moves a room's plate clear of a drawer, inside the part of the room in sight", () => {
    const room = { from: 800, to: 1100 };
    expect(plateShift({ from: 915, to: 985 }, sight, room, true)).toEqual({
      shift: 928 - 4 - 985,
      out: false,
    });
  });

  it("leaves a room's plate out when the part of its room in sight cannot hold it whole", () => {
    expect(plateShift({ from: 870, to: 940 }, sight, { from: 880, to: 1200 }, true).out).toBe(true);
  });

  it("moves a fixture's plate in from the edge while the fixture is in sight", () => {
    expect(plateShift({ from: 890, to: 960 }, sight, { from: 900, to: 940 }, false)).toEqual({
      shift: 924 - 960,
      out: false,
    });
  });

  it("leaves a fixture's plate out when only a sliver of the fixture is in sight", () => {
    expect(plateShift({ from: 915, to: 985 }, sight, { from: 920, to: 960 }, false).out).toBe(true);
  });

  it('does nothing to a plate that is whole in sight', () => {
    expect(plateShift({ from: 100, to: 160 }, sight, { from: 90, to: 200 }, false)).toEqual({
      shift: 0,
      out: false,
    });
  });
});
