import { GameIcon } from '../ui/GameIcon';
import { PlaceRow } from '../valley/PlacesList';
import { openerOf, type Opener } from '../valley/PlaceCanvas';
import { chipName, itemName } from './house-names';
import { drawnLook } from './interior-art';
import { SKIN_KIND_NAMES } from './SkinPicker';
import type { SkinKind } from './spot-view';

/** A layer row's spoken name: "Ceiling look: Plain Ceiling, White oak", so it never reads like a spot ("Ceiling: Oak Lamp"). */
export function lookLabel(kind: SkinKind, id: string | null): string {
  const drawn = drawnLook(kind, id);
  return `${SKIN_KIND_NAMES[kind]} look: ${drawn === null ? 'none' : itemName(drawn)}`;
}

/**
 * The layers of the house (or of a room) as rows, for the Looks drawer: the layer's current look as the picture, the layer's name and
 * the look's short name. A row opens the layer's choices in the other drawer, so it is a row of a list, never a dropdown.
 */
export function LookRows({
  layers,
  label,
  onOpen,
}: {
  layers: readonly { kind: SkinKind; id: string | null }[];
  label: string;
  /** `opener` is the row's button, for a canvas drawer to give the focus back to. */
  onOpen: (kind: SkinKind, opener: Opener | null) => void;
}) {
  return (
    <ul class="vy-rows" aria-label={label}>
      {layers.map(({ kind, id }) => {
        const drawn = drawnLook(kind, id);
        return (
          <PlaceRow
            key={kind}
            picture={
              drawn === null ? (
                <span class="hp-chip-pic" aria-hidden="true">
                  <span class="hp-empty-mark" />
                </span>
              ) : (
                <GameIcon icon={{ kind: 'house', id: drawn, box: 16 }} scale={2} />
              )
            }
            name={SKIN_KIND_NAMES[kind]}
            line={drawn === null ? 'none' : chipName(drawn)}
            label={lookLabel(kind, id)}
            onClick={() => {
              const at = typeof document === 'undefined' ? null : document.activeElement;
              onOpen(
                kind,
                typeof HTMLElement !== 'undefined' && at instanceof HTMLElement
                  ? openerOf(at)
                  : null,
              );
            }}
          />
        );
      })}
    </ul>
  );
}
