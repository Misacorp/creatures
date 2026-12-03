import type { OwnHouseView } from '@creatures/game';
import { useState } from 'preact/hooks';
import { Accordion } from '../ui/Accordion';
import { Alert } from '../ui/Alert';
import { SupplyGrid, type SupplyCell } from '../ui/SupplyGrid';
import { HouseThumb } from './HouseThumb';
import { gridLook } from './interior-art';
import { MakeCard, makeFooter } from './MakeCard';
import { panelFrame, type Frame } from './PanelFrame';
import { groupOf, workbenchGroups, type RecipeGroup, type RecipeView } from './workbench-view';

export interface WorkbenchPanelProps {
  own: OwnHouseView;
  /** A request is running: every button waits. */
  busy: boolean;
  /** A refusal of the last craft, in words, or null. */
  error: string | null;
  /** An item id to bring into view and open (the spot picker's "Make" lands on its recipe). */
  focus?: string | undefined;
  /** "Make" was pressed for this piece or skin. */
  onCraft: (itemId: string) => void;
  /** How the panel is framed in its drawer (its footer holds "Make"); a plain drawer body when absent. */
  frame?: Frame | undefined;
}

/**
 * The picture of one recipe in the grid: dimmed when it cannot be made now, the owned count in the corner. A skin made already
 * shows as made furniture does (its count, not dimmed): it is had, not out of reach.
 */
export function recipeCell(recipe: RecipeView, index = 0): SupplyCell {
  const state = recipe.done
    ? 'made already'
    : recipe.affordable
      ? 'ready to make'
      : 'not enough yet';
  return {
    id: recipe.id,
    kind: recipe.id,
    tier: 'basic',
    label: `${recipe.name}, ${recipe.owned > 0 ? `${String(recipe.owned)} owned, ` : ''}${state}`,
    owned: recipe.owned,
    muted: !recipe.done && !recipe.affordable,
    // a pattern shows one of its colours, varied along the row (`gridLook`)
    picture: <HouseThumb id={gridLook(recipe.id, index)} />,
  };
}

/** The piece a set's grid starts on: the asked-for one, else the first that can be made now, else the first. */
export function startingRecipe(
  group: RecipeGroup,
  focus: string | undefined,
): RecipeView | undefined {
  return (
    group.recipes.find((r) => r.id === focus) ??
    group.recipes.find((r) => !r.done && r.affordable) ??
    group.recipes[0]
  );
}

/** One set: its pieces as pictures, and the card of the chosen one under them. */
function GroupBody({
  group,
  chosen,
  onPick,
}: {
  group: RecipeGroup;
  chosen: RecipeView;
  onPick: (id: string) => void;
}) {
  return (
    <div class="hp-recipes">
      {group.rows === undefined ? (
        <SupplyGrid
          flat
          label={`${group.title}: pieces to make`}
          cells={group.recipes.map((r, i) => recipeCell(r, i))}
          selected={chosen.id}
          onSelect={onPick}
        />
      ) : (
        // Outside and Rooms: a labelled row per layer, as the spot picker labels its sets
        group.rows.map((row) => (
          <div key={row.id} class="hp-set-group">
            <p class="hp-set-label pix">{row.title}</p>
            <SupplyGrid
              flat
              label={`${row.title}: to make`}
              cells={row.recipes.map((r, i) => recipeCell(r, i))}
              selected={chosen.id}
              onSelect={onPick}
            />
          </div>
        ))
      )}
      <MakeCard recipe={chosen} />
    </div>
  );
}

/**
 * The workbench: the blueprints the player knows by set in accordions (the first one open, or the one that holds `focus`);
 * inside one, its pieces as pictures (dimmed when short, the owned count in the corner) over the card of the chosen one.
 * "Make" crafts at once and is the drawer's pinned action, for the piece chosen in the set last touched. Data in, callbacks out:
 * it fetches nothing.
 */
export function WorkbenchPanel({
  own,
  busy,
  error,
  focus,
  onCraft,
  frame = panelFrame,
}: WorkbenchPanelProps) {
  const groups = workbenchGroups(own);
  const target = focus === undefined ? null : groupOf(groups, focus);
  // Which sets are open, the one the player touched last (the pinned "Make" is for its chosen piece), and the piece picked in each.
  const [openIds, setOpenIds] = useState<readonly string[]>(() => {
    const first = target ?? groups[0]?.id;
    return first === undefined ? [] : [first];
  });
  const [active, setActive] = useState<string | null>(target ?? groups[0]?.id ?? null);
  const [picked, setPicked] = useState<Readonly<Record<string, string>>>({});
  const chosenOf = (group: RecipeGroup): RecipeView | undefined =>
    group.recipes.find((r) => r.id === picked[group.id]) ?? startingRecipe(group, focus);
  const activeGroup = groups.find((g) => g.id === active && openIds.includes(g.id));
  const activeRecipe = activeGroup === undefined ? undefined : chosenOf(activeGroup);
  return frame(
    <div class="hp-panel hp-workbench">
      {error !== null && <Alert level="alert">{error}</Alert>}
      {groups.length === 0 && (
        <p class="hp-empty" role="status">
          No blueprints yet. Trips, scouts and fights turn some up.
        </p>
      )}
      {groups.map((group) => {
        const chosen = chosenOf(group);
        return (
          <Accordion
            key={group.id}
            title={group.title}
            meta={
              group.held === null
                ? undefined
                : `${String(group.held.owned)} / ${String(group.held.total)}`
            }
            metaTone={group.ready > 0 ? 'gold' : 'quiet'}
            label={`${group.title}${
              group.held === null
                ? ''
                : `, ${String(group.held.owned)} / ${String(group.held.total)} made`
            }${group.ready > 0 ? `, ${String(group.ready)} ready to make` : ''}`}
            headingLevel={3}
            open={openIds.includes(group.id)}
            onToggle={(open) => {
              setOpenIds((now) =>
                open
                  ? [...now.filter((id) => id !== group.id), group.id]
                  : now.filter((id) => id !== group.id),
              );
              if (open) setActive(group.id);
            }}
          >
            {chosen !== undefined && (
              <GroupBody
                group={group}
                chosen={chosen}
                onPick={(id) => {
                  setPicked((now) => ({ ...now, [group.id]: id }));
                  setActive(group.id);
                }}
              />
            )}
          </Accordion>
        );
      })}
    </div>,
    makeFooter(activeRecipe, busy, onCraft),
  );
}
