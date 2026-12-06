import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPage, type Page } from '../test-dom';
import { SceneFrame, UNMEASURED, sceneGeometry, type SceneGeometry } from './SceneFrame';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
});
let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
});

describe('SceneFrame before it is measured', () => {
  it('hands its children and its draw a phone-sized geometry, at the place’s own scale for it', () => {
    const seen: SceneGeometry[] = [];
    const drawn: SceneGeometry[] = [];
    const p = createPage();
    page = p;
    p.draw(
      <SceneFrame
        id="t"
        label="Test"
        draw={(g) => {
          drawn.push(g);
          return [];
        }}
        onLeave={() => undefined}
        scaleFor={() => 5}
      >
        {(g) => {
          seen.push(g);
          return null;
        }}
      </SceneFrame>,
    );
    // The test DOM has no layout, so the box measures 0 x 0: the geometry is the fallback's, not an empty one.
    const want = sceneGeometry(UNMEASURED.width, UNMEASURED.height, 5);
    // The first render is `useSize`'s own 390 x 780 guess; once the box reports no size, the fallback takes over and stays.
    expect(seen.length).toBeGreaterThan(0);
    for (const g of [seen.at(-1), drawn.at(-1)]) {
      if (g === undefined) throw new Error('nothing drawn');
      expect(g.W).toBe(want.W);
      expect(g.H).toBe(want.H);
      expect(g.s).toBe(5);
      expect(g.cx).toBe(want.cx);
    }
  });

  it('is a phone: 390 x 640', () => {
    expect(UNMEASURED).toEqual({ width: 390, height: 640 });
  });
});
