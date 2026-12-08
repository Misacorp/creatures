import { glowSprite } from '../proto/valley/valley-places';
import { Sprite } from '../sprites/Sprite';
import { BACK_SOON_BUTTON, BACK_SOON_TEXT, BACK_SOON_TITLE } from './back-soon';

/**
 * The card a server shows while it is closed for the reset (docs/design/reset.md, section 4): the "A new valley" card's frame
 * (`.wipe-notice`, the bonfire above the words) with the fire at night, and one button that loads the game again. The server
 * answers `closed_for_reset` to everything while it archives, sends the goodbyes and wipes; nothing else is on screen.
 */
export function BackSoonCard({ onRetry }: { onRetry: () => void }) {
  return (
    <section class="wipe-notice" role="status" aria-labelledby="back-soon-title">
      <div class="new-valley-art" aria-hidden="true">
        <Sprite sprite={glowSprite('bonfire', 'night')} scale={4} />
      </div>
      <h3 id="back-soon-title">{BACK_SOON_TITLE}</h3>
      <p>{BACK_SOON_TEXT}</p>
      <button type="button" class="primary" onClick={onRetry}>
        {BACK_SOON_BUTTON}
      </button>
    </section>
  );
}
