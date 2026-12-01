import { describe, expect, it } from 'vitest';
import { dropClass, dropProps } from './drop-props';

describe('dropProps', () => {
  it('keeps the place its own classes and its id when nothing is over it', () => {
    expect(dropProps(false, 'raid-tray', 'rc-tray')).toEqual({
      class: 'rc-tray',
      'data-drop-id': 'raid-tray',
    });
    expect(dropProps(undefined, 'x')).toEqual({ class: '', 'data-drop-id': 'x' });
  });

  it('adds the one drop look when a carried creature is over it', () => {
    expect(dropProps(true, 'cave-mouth', 'cave-mouth').class).toBe('cave-mouth drop-over');
    expect(dropProps('over', 'a', 'b').class).toBe('b drop-over');
  });

  it('adds the refused look for a place that would not take it', () => {
    expect(dropClass('refused', 'cave-place')).toBe('cave-place drop-refused');
    expect(dropClass(null, 'cave-place')).toBe('cave-place');
  });
});
