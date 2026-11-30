/** The builders' corner a place draws (`BuildersCorner`): the table, the helper at work or the flag, and the helper's seat. */
import { afterEach, describe, expect, it } from 'vitest';
import { byClass, byName, createPage, type Page } from '../test-dom';
import { homeInput } from '../workbench/home-sample';
import { BuildersCorner, CORNER_WORDS, cornerDropId, cornerWords } from './BuildersCorner';
import { sceneGeometry } from './SceneFrame';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const [helper] = homeInput('busy', true).creatures;
if (helper === undefined) throw new Error('fixture');
const g = sceneGeometry(390, 640, 4);

function draw(
  place: string,
  who: typeof helper | undefined,
  extra: { over?: string | null; phase?: 'building' | 'open' | 'adding' } = {},
  calls: string[] = [],
): Page {
  const p = createPage();
  page = p;
  p.draw(
    <BuildersCorner
      g={g}
      at={{ x: 20, y: 100 }}
      place={place}
      helper={who}
      open={{ board: false, helper: false }}
      over={extra.over ?? null}
      busy={false}
      onBoard={() => calls.push('board')}
      onHelper={() => calls.push('helper')}
      {...(extra.phase === undefined ? {} : { phase: extra.phase })}
    />,
  );
  return p;
}

describe('BuildersCorner', () => {
  it('with nobody helping: the table, the flag, and a dashed helper seat dropped on as communal:<place>', () => {
    const p = draw('market', undefined);
    expect(
      byName(p.root, 'button', /^The builders' table, the Market is being built/),
    ).toHaveLength(1);
    const seat = byName(p.root, 'button', /^The helper spot/)[0];
    expect(seat?.getAttribute('class')).toMatch(/cv-slot/);
    expect(seat?.getAttribute('data-seat')).toBe('communal:market');
    expect(byClass(p.root, 'fi-hammer')).toHaveLength(0);
    expect(byClass(p.root, 'cv-plate').map((x) => x.textContent)).toEqual(['Project', 'Helper']);
  });

  it('with a helper: the creature hammers at the table and its seat is its plate, named for the place', () => {
    const p = draw('paddock', helper);
    expect(byClass(p.root, 'fi-hammer')).toHaveLength(1);
    const seat = byName(
      p.root,
      'button',
      /helping build the Paddock at the builders' table\. Change$/,
    )[0];
    expect(seat).toBeDefined();
    expect(seat?.getAttribute('class')).not.toMatch(/cv-slot/);
    expect(seat?.getAttribute('data-seat')).toBe('communal:paddock');
  });

  it('both targets share the corner group, so a drawer keeps the whole corner in view', () => {
    const p = draw('school', undefined);
    const groups = byClass(p.root, 'cv-target').map((el) => el.getAttribute('data-pan-group'));
    expect(groups).toEqual(['builders-corner', 'builders-corner']);
  });

  it('marks the seat a hand is over, and only that one', () => {
    expect(
      byClass(draw('bonfire', undefined, { over: 'communal:bonfire' }).root, 'cv-over'),
    ).toHaveLength(1);
    page?.unmount();
    expect(
      byClass(draw('bonfire', undefined, { over: 'communal:market' }).root, 'cv-over'),
    ).toHaveLength(0);
  });

  it('says how the project stands', () => {
    expect(
      byName(
        draw('bonfire', undefined, { phase: 'open' }).root,
        'button',
        /the hearth's project is open/,
      ),
    ).toHaveLength(1);
    page?.unmount();
    expect(
      byName(
        draw('market', undefined, { phase: 'adding' }).root,
        'button',
        /the Market is being added to/,
      ),
    ).toHaveLength(1);
  });

  it('a tap on each target calls its own handler', () => {
    const calls: string[] = [];
    const p = draw('market', undefined, {}, calls);
    const table = byName(p.root, 'button', /^The builders' table/)[0];
    const seat = byName(p.root, 'button', /^The helper spot/)[0];
    if (table === undefined || seat === undefined) throw new Error('no targets');
    p.click(table);
    p.click(seat);
    expect(calls).toEqual(['board', 'helper']);
  });
});

describe('the corner’s ground pieces', () => {
  it('a hammering helper stands on a shadow; a free seat with a marker is no dashed box', () => {
    expect(byClass(draw('market', helper).root, 'vy-shadow')).toHaveLength(1);
    page?.unmount();
    const p = createPage();
    page = p;
    p.draw(
      <BuildersCorner
        g={g}
        at={{ x: 20, y: 100 }}
        place="market"
        helper={undefined}
        open={{ board: false, helper: false }}
        over={null}
        busy={false}
        marker="helper"
        onBoard={() => undefined}
        onHelper={() => undefined}
      />,
    );
    expect(byClass(p.root, 'vy-spot-marker')).toHaveLength(1);
    expect(byName(p.root, 'button', /^The helper spot/)[0]?.getAttribute('class')).not.toMatch(
      /cv-slot/,
    );
  });

  it('draws its ground from the named piece only when asked (the scene’s canvas draws it otherwise)', () => {
    expect(byClass(draw('market', undefined).root, 'vy-ground')).toHaveLength(0);
    page?.unmount();
    const p = createPage();
    page = p;
    p.draw(
      <BuildersCorner
        g={g}
        at={{ x: 20, y: 100 }}
        place="market"
        helper={undefined}
        open={{ board: false, helper: false }}
        over={null}
        busy={false}
        ground
        onBoard={() => undefined}
        onHelper={() => undefined}
      />,
    );
    expect(byClass(p.root, 'vy-ground').length).toBeGreaterThan(0);
  });
});

describe('the corner words', () => {
  it('keep each place’s own drawer titles', () => {
    expect(CORNER_WORDS['bonfire']?.drawer).toBe('The hearth');
    expect(CORNER_WORDS['paddock']?.drawer).toBe('The Paddock');
    expect(CORNER_WORDS['market']?.drawer).toBe('The Market');
    expect(CORNER_WORDS['school']?.drawer).toBe('The builders');
    expect(CORNER_WORDS['school']?.who).toBe('Who helps build the School?');
  });

  it('give a place with no entry plain words, and the drop id is communal:<place>', () => {
    expect(cornerWords('forge').who).toBe('Who helps build the forge?');
    expect(cornerDropId('forge')).toBe('communal:forge');
  });
});
