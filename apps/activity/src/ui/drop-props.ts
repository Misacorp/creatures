/**
 * The marks a place wears while a creature is carried over it: `drop-over` (it would take it) or `drop-refused` (it would not), the one
 * look of `styles/components/marks.css`, and `data-drop-id`, the id the screen's hit test finds the place by. Spread it on the element:
 * `<div {...dropProps(over, 'tray', 'rc-tray')}>`; the third argument is the element's own classes.
 */
export type DropState = 'over' | 'refused' | boolean | null | undefined;

/** Just the class, for a place the hit test finds another way (the Cave's team places carry `data-slot`). */
export function dropClass(state: DropState, base = ''): string {
  const mark =
    state === 'refused' ? 'drop-refused' : state === 'over' || state === true ? 'drop-over' : '';
  return [base, mark].filter((c) => c !== '').join(' ');
}

export function dropProps(
  state: DropState,
  id: string,
  base = '',
): { class: string; 'data-drop-id': string } {
  return { class: dropClass(state, base), 'data-drop-id': id };
}
