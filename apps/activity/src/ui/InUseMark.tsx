import { CheckMark } from './CheckMark';

/**
 * The one mark for "in use": the thing that is worn, slotted, saved or in the team now. A `CheckMark` in a small badge in the corner of
 * its row or tile (the container is `position: relative`; `marks.css`). The words are for screen readers ("In the team · moves here");
 * where a number matters ("Slot 1") it sits beside the tick as plain text. Not the picked mark: that is the gold ring
 * (`--ring-picked`).
 */
export function InUseMark({ label = 'In use' }: { label?: string }) {
  return (
    <span class="in-use-mark">
      <CheckMark />
      <span class="visually-hidden">{label}</span>
    </span>
  );
}
