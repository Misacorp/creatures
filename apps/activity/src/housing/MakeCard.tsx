import { RecipeCard } from '../ui/RecipeCard';
import { WizardFooter } from '../ui/Wizard';
import type { RecipeView } from './workbench-view';

/**
 * One blueprint as a recipe card: the materials, Acorns and scrap in (have / need, short ones marked) and the piece or skin out. The
 * one action, "Make", and the reason it cannot be made now are the drawer's pinned footer (`makeFooter`), not part of the card. The
 * workbench, the spot picker's "Make" and the skin picker's all draw it.
 */
export function MakeCard({ recipe }: { recipe: RecipeView }) {
  return (
    <div class="hp-make">
      <RecipeCard inputs={recipe.inputs} outputs={[recipe.output]} compact />
    </div>
  );
}

/** The pinned "Make" of a recipe's step: disabled with the reason said above it when it cannot be made now. */
export function makeFooter(
  recipe: RecipeView | undefined,
  busy: boolean,
  onMake: (id: string) => void,
) {
  if (recipe === undefined) return null;
  return (
    <WizardFooter
      label="Make"
      blocked={recipe.reason}
      busy={busy}
      onFinish={() => {
        onMake(recipe.id);
      }}
    />
  );
}
