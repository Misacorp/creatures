import { GlossaryTag } from '../Glossary';
import { RECOMMENDED_TAG } from '../roster-picker';
import { GameIcon } from './GameIcon';

/** The two words a suggestion wears: "Good fit" (it suits what it is for) and "Recommended" (the game's pick, for example the strongest). */
export type SuggestLabel = 'Good fit' | 'Recommended';

/**
 * The one mark for "the game suggests this one": a green tick and the words, a quiet green pill (the look of the Fairground's "Good
 * fit", the one binary badge of docs/design/ux-patterns.md). The word is the caller's (fit versus strongest differ on purpose); the
 * look is never copied. `entry` makes it a glossary tag; inside a button or a list option leave it out (the screen's help button
 * explains it). Used by the creature list's right-hand badge (`recommendedBadge`: the Cave's and the raid's pickers) and the Games' `GoodFitMark`.
 */
export function SuggestMark({ label, entry }: { label: SuggestLabel; entry?: string | undefined }) {
  const body = (
    <>
      <GameIcon icon={{ kind: 'glyph', id: 'good-fit' }} scale={2} />
      <span class="suggest-mark-text">{label}</span>
    </>
  );
  if (entry !== undefined) {
    return (
      <GlossaryTag entry={entry} look="chip" class="suggest-mark">
        {body}
      </GlossaryTag>
    );
  }
  return <span class="suggest-mark">{body}</span>;
}

/** The creature list's `badge` for a creature the game recommends (one of the strongest): the `SuggestMark`, nothing for the rest. */
export function recommendedBadge(option: { recommended: boolean }) {
  return option.recommended ? <SuggestMark label={RECOMMENDED_TAG} /> : null;
}
