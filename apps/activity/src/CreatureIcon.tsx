import type { Creature } from './api';
import { CreatureFigure } from './ui/CreatureFigure';

/** A creature's small picture in a button (2x, its shiny colours when it is shiny). Decoration: the words say what it does. */
export function CreatureIcon({ creature }: { creature: Pick<Creature, 'species' | 'shiny'> }) {
  return <CreatureFigure creature={creature} scale={2} class="button-creature" />;
}
