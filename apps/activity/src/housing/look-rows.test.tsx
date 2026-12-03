import { afterEach, describe, expect, it, vi } from 'vitest';
import { byName, createPage, type FakeElement, type Page } from '../test-dom';
import { LookRows } from './LookRows';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function first(list: FakeElement[]): FakeElement {
  const [el] = list;
  if (el === undefined) throw new Error('not found');
  return el;
}

describe('the look rows', () => {
  it('names a chosen pattern by its colour and says "look", so a layer never reads like a spot', () => {
    page = createPage();
    page.draw(
      <LookRows
        label="Looks of the room"
        layers={[
          { kind: 'wall', id: 'paper-damask:rose' },
          { kind: 'trim', id: null },
          { kind: 'ceiling', id: 'ceiling-beamed:dark' },
        ]}
        onOpen={() => undefined}
      />,
    );
    expect(byName(page.root, 'button', 'Wallpaper look: Damask Paper, Rose')).toHaveLength(1);
    // A trim left off is none.
    expect(byName(page.root, 'button', 'Trim look: none')).toHaveLength(1);
    expect(byName(page.root, 'button', 'Ceiling look: Beamed Ceiling, Dark boards')).toHaveLength(
      1,
    );
  });

  it('asks for the layer a row shows', () => {
    page = createPage();
    const onOpen = vi.fn();
    page.draw(
      <LookRows
        label="Looks of the house"
        layers={[
          { kind: 'roof', id: null },
          { kind: 'walls', id: null },
          { kind: 'frame', id: null },
        ]}
        onOpen={onOpen}
      />,
    );
    page.click(first(byName(page.root, 'button', /^Walls look: /)));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0]?.[0]).toBe('walls');
  });
});
