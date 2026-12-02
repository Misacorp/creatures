import { ActionButton } from '../ui/ActionButton';
import { RecipeCard } from '../ui/RecipeCard';
import type { RecipeView } from './workbench-view';

function noop(): void {}

/**
 * One blueprint as a recipe card: the materials, Acorns and scrap in (have / need, short ones marked), the piece or skin out, and
 * the reason it cannot be made now, when there is one. The one action, "Make", is the drawer's pinned footer (`makeFooter`), not
 * part of the card. The workbench, the spot picker's "Make" and the skin picker's all draw it.
 */
export function MakeCard({ recipe }: { recipe: RecipeView }) {
  return (
    <div class="hp-make">
      <RecipeCard
        inputs={recipe.inputs}
        outputs={[recipe.output]}
        actionLabel="Make"
        compact
        onStart={noop}
      />
      {recipe.reason !== null && (
        <p class="reason" role="status">
          {recipe.reason}
        </p>
      )}
    </div>
  );
}

/** The pinned "Make" of a recipe's step; nothing when it cannot be made now (what is short is said in the card). */
export function makeFooter(
  recipe: RecipeView | undefined,
  busy: boolean,
  onMake: (id: string) => void,
) {
  if (recipe === undefined || recipe.reason !== null) return null;
  return (
    <ActionButton
      wide
      large
      label="Make"
      disabled={busy}
      onClick={() => {
        onMake(recipe.id);
      }}
    />
  );
}
