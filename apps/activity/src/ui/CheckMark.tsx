import { glyphOrUnknown } from '../glyphs';
import { Sprite } from '../sprites/Sprite';
import { CHECK_PALETTE } from './PlacedCount';

/**
 * The game's pixel check mark (the `check` glyph, in the `--good` green), for "this one is picked" or "in use" next to a name. Never a
 * text check character: the font draws it differently on every device (`check-mark-guard.test.ts`). Decoration: say the state in
 * words for screen readers (`aria-pressed`, a hidden word).
 */
export function CheckMark({ scale = 2 }: { scale?: number }) {
  return (
    <span class="check-mark" aria-hidden="true">
      <Sprite sprite={glyphOrUnknown('check')} palette={CHECK_PALETTE} scale={scale} />
    </span>
  );
}
