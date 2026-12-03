import { describe, expect, it } from 'vitest';
import { slotsIn, splitTools, tighter } from './canvas-tools-fit';

describe('slotsIn', () => {
  it('counts the buttons a stretch holds, at least one', () => {
    expect(slotsIn(300, 72)).toBe(4);
    expect(slotsIn(72, 72)).toBe(1);
    expect(slotsIn(40, 72)).toBe(1);
  });
  it('is unknown without a layout (no size to measure)', () => {
    expect(slotsIn(0, 72)).toBeNull();
    expect(slotsIn(300, 0)).toBeNull();
    expect(slotsIn(Number.NaN, 72)).toBeNull();
  });
});

describe('splitTools', () => {
  const six = ['a', 'b', 'c', 'd', 'e', 'f'];
  it('hides nothing when every tool has a slot, or the room is unknown', () => {
    expect(splitTools(six, 6)).toEqual({ shown: six, hidden: [] });
    expect(splitTools(six, 9)).toEqual({ shown: six, hidden: [] });
    expect(splitTools(six, null)).toEqual({ shown: six, hidden: [] });
  });
  it('keeps the first slots - 1 and puts the rest behind More, in order', () => {
    expect(splitTools(six, 4)).toEqual({ shown: ['a', 'b', 'c'], hidden: ['d', 'e', 'f'] });
    expect(splitTools(six, 5)).toEqual({ shown: ['a', 'b', 'c', 'd'], hidden: ['e', 'f'] });
  });
  it('shows only More with one slot', () => {
    expect(splitTools(six, 1)).toEqual({ shown: [], hidden: six });
  });
});

describe('tighter', () => {
  it('is the smaller limit, or the one there is', () => {
    expect(tighter(3, 5)).toBe(3);
    expect(tighter(null, 5)).toBe(5);
    expect(tighter(4, undefined)).toBe(4);
    expect(tighter(undefined, null)).toBeNull();
  });
});
