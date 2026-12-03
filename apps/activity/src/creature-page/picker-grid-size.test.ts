import { describe, expect, it } from 'vitest';
import { BAG_COLUMNS } from '../InventoryGrid';
import canvasCss from '../styles/views/canvas.css?raw';
import tileCss from '../styles/components/item-tile.css?raw';

/**
 * A guard on the item picker's grid in a canvas drawer: the grid has `BAG_COLUMNS` tiles to a row in a drawer 22 rem wide, and a tile
 * must stay a thumb's size (44 CSS px). The numbers are read from the stylesheets, so a narrower drawer, a wider gap or more columns
 * fails here; then use fewer columns at that width.
 */

const REM_PX = 16;
/** The drawer's own frame (its border and ring), a few px each side, allowed for. */
const FRAME_PX = 8;

function remOf(css: string, selector: string, property: RegExp): number {
  const at = css.indexOf(selector);
  expect(at, `${selector} is in the stylesheet`).toBeGreaterThanOrEqual(0);
  const body = css.slice(at, css.indexOf('}', at));
  const match = property.exec(body);
  expect(match, `${selector} sets ${String(property)}`).not.toBeNull();
  return Number.parseFloat(match?.[1] ?? 'NaN');
}

describe('the item picker grid in a drawer', () => {
  it('keeps every tile at least 44 CSS px wide at the drawer width', () => {
    const drawer = remOf(canvasCss, '.pc-root {', /--pc-side-w:\s*min\(([\d.]+)rem/) * REM_PX;
    // `.pc-scroll { padding: top right bottom left }` or `top sides bottom`: the second value is the sides.
    const padding = remOf(canvasCss, '.pc-scroll {', /padding:\s*[\d.]+rem\s+([\d.]+)rem/) * REM_PX;
    const gap = remOf(tileCss, '.item-grid.item-grid-cols {', /gap:\s*([\d.]+)rem/) * REM_PX;
    const inner = drawer - FRAME_PX - 2 * padding;
    const tile = (inner - gap * (BAG_COLUMNS - 1)) / BAG_COLUMNS;
    expect(tile).toBeGreaterThanOrEqual(44);
  });
});
