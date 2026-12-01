/**
 * How a picker (the Knack, the Talent Book, the item picker) is laid out beside the thing that holds the creature, decided by whoever
 * places the configurator, never by the picker or the configurator (`docs/design/ux-patterns.md`, "A place is a canvas": a sheet only
 * from a page, never over a drawer). Each picker is plain CONTENT (`KnackChoices`, `TalentBookV2Content`, `TalentBookContent`,
 * `ItemPickerContent`) that takes what to show and callbacks. A page frames it as a sheet (`SHEET_FRAME`); a canvas drawer frames it
 * as a step of the drawer, with Back (`stepFrame`). `CreatureConfigurator` takes the frame and puts its card and the open picker
 * through `frame.place`.
 */
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { Drawer } from '../ui/Drawer';
import { PanelBody } from '../valley/PlaceCanvas';
import { StepHold } from '../valley/PanelStep';

/** The picker that is open, as the configurator describes it to its frame. */
export interface PickerSlot {
  /** The sheet's heading (the Knack, "Talent Book", the slot's name). */
  title: string;
  /** The sheet's small line ("Slot 2", the creature's name). */
  meta?: string | undefined;
  /** A class for the sheet (its width and body). */
  sheetClass?: string | undefined;
  /** Closes the picker: the sheet's X, or the step's Back. */
  onClose: () => void;
  /** The focus goes back to the control that opened it, when the frame is a sheet. */
  returnFocusTo?: HTMLElement | null | undefined;
  /** The content. `backHead`: the content draws its own Back head (a step does; a sheet has its heading and X instead). */
  content: (backHead: boolean) => ComponentChildren;
}

export interface PickerFrame {
  /** Draws the configurator's `list` and, when there is one, the open picker. */
  place: (list: ComponentChildren, picker: PickerSlot | null) => ComponentChildren;
}

/** A page's frame: the picker is a bottom sheet (`ui/Drawer`) over the list. */
export const SHEET_FRAME: PickerFrame = {
  place: (list, picker) => (
    <>
      {list}
      {picker !== null && (
        <Drawer
          open
          onClose={picker.onClose}
          title={picker.title}
          {...(picker.meta === undefined ? {} : { meta: picker.meta })}
          {...(picker.sheetClass === undefined ? {} : { class: picker.sheetClass })}
          {...(picker.returnFocusTo === undefined ? {} : { returnFocusTo: picker.returnFocusTo })}
        >
          {picker.content(false)}
        </Drawer>
      )}
    </>
  ),
};

function PickerSteps({
  list,
  above,
  picker,
  onPickerOpen,
}: {
  list: ComponentChildren;
  above: ComponentChildren;
  picker: PickerSlot | null;
  onPickerOpen: ((open: boolean) => void) | undefined;
}) {
  const open = picker !== null;
  useEffect(() => {
    onPickerOpen?.(open);
  }, [open]);
  useEffect(
    () => () => {
      onPickerOpen?.(false);
    },
    [],
  );
  return (
    <StepHold
      list={
        <PanelBody>
          {above}
          {list}
        </PanelBody>
      }
      step={picker === null ? null : picker.content(true)}
    />
  );
}

/**
 * A canvas drawer's frame: the list (inside the drawer's `PanelBody`, under `above`) is replaced by the picker as a step with Back, and
 * comes back, scroll and all, when the step goes. Put the configurator straight in a panel's `children` (not inside its own
 * `PanelBody`: the frame draws it). `onPickerOpen` says whether a picker (a step) is open, so a phone's page can leave its own Back to the step's.
 */
export function stepFrame(
  options: { above?: ComponentChildren; onPickerOpen?: (open: boolean) => void } = {},
): PickerFrame {
  return {
    place: (list, picker) => (
      <PickerSteps
        list={list}
        above={options.above}
        picker={picker}
        onPickerOpen={options.onPickerOpen}
      />
    ),
  };
}
