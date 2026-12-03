/**
 * A creature standing in a canvas place's scene (the broker, a student): the shared creature figure (`ui/CreatureFigure`, U05), wearing its gear, with its
 * ground shadow, idling with the bob and blink `CreatureSprite` gives (out of step with the others by the id). The one place a scene's
 * standing creature turns on the shadow; a place puts it inside an `At` and says nothing of where it is.
 */
import type { Creature } from '../api';
import { fnv1a } from '../room-layout';
import { CreatureFigure } from '../ui/CreatureFigure';

export function StandingCreature({
  creature,
  scale,
  flip = false,
  idle = true,
  class: extra,
}: {
  creature: Pick<Creature, 'id' | 'species' | 'shiny'> & Partial<Pick<Creature, 'gear'>>;
  scale: number;
  /** Faces left. */
  flip?: boolean;
  /** Bobs and blinks (default); false stands still. */
  idle?: boolean;
  /** More classes on the sprite (the hammer-fall of a helper, say). */
  class?: string;
}) {
  const classes = ['vy-creature'];
  if (flip) classes.push('vy-flip');
  if (idle) classes.push('vy-bob', `vy-bd${String(fnv1a(creature.id) % 6)}`);
  if (extra !== undefined) classes.push(extra);
  return (
    <CreatureFigure
      creature={{
        id: creature.id,
        species: creature.species,
        shiny: creature.shiny,
        gear: creature.gear,
      }}
      scale={scale}
      shadow
      class={classes.join(' ')}
      {...(idle ? { life: creature.id } : {})}
    />
  );
}
