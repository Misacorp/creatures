import { gearContent } from '@creatures/game';
import { afterEach, describe, expect, it } from 'vitest';
import { shinyPalette } from '../art';
import { shadowFor, shadowNameFor } from '../sprites/creature-shadow';
import { creatureSpriteOrFallback } from '../sprites/creature-sprites';
import { byClass, byRole, createPage, type Page } from '../test-dom';
import { wornSprite } from '../worn-gear';
import { CreatureFigure, figureLook } from './CreatureFigure';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function draw(node: preact.ComponentChild): Page {
  page = createPage();
  page.draw(node);
  return page;
}

const SHINY_SPECIES = ['splashet', 'cindle', 'zipmouse', 'thornbuck'].find(
  (id) => shinyPalette(id) !== undefined,
);

describe('the creature figure', () => {
  it('uses the Shiny colours of a Shiny creature, and none otherwise', () => {
    if (SHINY_SPECIES === undefined) throw new Error('no species has a Shiny palette');
    expect(figureLook({ species: SHINY_SPECIES, shiny: true }).palette).toBe(
      shinyPalette(SHINY_SPECIES),
    );
    expect(figureLook({ species: SHINY_SPECIES, shiny: false }).palette).toBeUndefined();
    expect(figureLook({ species: SHINY_SPECIES }).palette).toBeUndefined();
  });

  it('takes a palette that replaces the creature colours, Shiny ones too', () => {
    if (SHINY_SPECIES === undefined) throw new Error('no species has a Shiny palette');
    const dusk = { '#ffffff': '#8890c0' };
    expect(figureLook({ species: SHINY_SPECIES, shiny: true }, dusk).palette).toBe(dusk);
    expect(figureLook({ species: 'splashet' }, dusk).palette).toBe(dusk);
    expect(figureLook({ species: 'splashet' }, undefined).palette).toBeUndefined();
  });

  it('hands a held frame of the life straight to the sprite (a sleeper’s shut eyes), and nothing otherwise', () => {
    const held = CreatureFigure({
      creature: { species: 'splashet' },
      life: true,
      hold: { blink: true },
    });
    expect((held?.props as { hold?: unknown } | undefined)?.hold).toEqual({ blink: true });
    const free = CreatureFigure({ creature: { species: 'splashet' }, life: true });
    expect((free?.props as { hold?: unknown } | undefined)?.hold).toBeUndefined();
  });

  it('transforms the colours with a tint, over the sprite’s own, the palette or the Shiny colours', () => {
    const own = figureLook({ species: 'splashet' }).sprite.palette;
    const same = (colours: Readonly<Record<string, string>>) => colours;
    // an identity tint hands over every colour the figure draws with
    expect(figureLook({ species: 'splashet' }, undefined, same).palette).toEqual(own);
    const seen: Record<string, string>[] = [];
    const dim = (colours: Readonly<Record<string, string>>) => {
      seen.push({ ...colours });
      return Object.fromEntries(Object.keys(colours).map((k) => [k, '#101010']));
    };
    const dimmed = figureLook({ species: 'splashet' }, undefined, dim).palette;
    expect(Object.keys(dimmed ?? {}).sort()).toEqual(Object.keys(own).sort());
    expect(Object.values(dimmed ?? {}).every((c) => c === '#101010')).toBe(true);
    // a palette laid over the sprite's colours comes first, then the tint
    const key = Object.keys(own)[0] ?? '';
    figureLook({ species: 'splashet' }, { [key]: '#abcdef' }, dim);
    expect(seen[1]?.[key]).toBe('#abcdef');
    if (SHINY_SPECIES === undefined) throw new Error('no species has a Shiny palette');
    figureLook({ species: SHINY_SPECIES, shiny: true }, undefined, dim);
    expect(seen[2]).toMatchObject(shinyPalette(SHINY_SPECIES) ?? {});
  });

  it('draws a tinted figure as one sprite canvas, like an untinted one', () => {
    const tinted = draw(
      <CreatureFigure
        creature={{ species: 'splashet' }}
        tint={(c) => Object.fromEntries(Object.keys(c).map((k) => [k, '#101010']))}
      />,
    );
    expect(byClass(tinted.root, 'sprite')).toHaveLength(1);
    expect(byClass(tinted.root, 'creature-figure')).toHaveLength(0);
  });

  it('draws the sprite with the worn gear, and the bare one with none', () => {
    const base = gearContent.bases[0];
    if (base === undefined) throw new Error('no gear');
    const gear = [{ baseId: base.id }];
    expect(figureLook({ species: 'splashet', gear }).sprite).toBe(
      wornSprite('splashet', gear) ?? creatureSpriteOrFallback('splashet'),
    );
    expect(figureLook({ species: 'splashet', gear: [] }).sprite).toBe(
      creatureSpriteOrFallback('splashet'),
    );
  });

  it('is just the sprite canvas without a shadow or ribbon', () => {
    const p = draw(<CreatureFigure creature={{ species: 'splashet' }} />);
    expect(byClass(p.root, 'creature-figure')).toHaveLength(0);
    expect(byClass(p.root, 'creature-shadow')).toHaveLength(0);
    expect(byClass(p.root, 'sprite')).toHaveLength(1);
  });

  it('draws a shadow under the creature only when asked', () => {
    const p = draw(<CreatureFigure creature={{ species: 'splashet' }} scale={3} shadow />);
    const shadows = byClass(p.root, 'creature-shadow');
    expect(shadows).toHaveLength(1);
    expect(shadows[0]?.getAttribute('data-shadow')).toBe('shadow-m');
    // The creature's canvas and the shadow's.
    expect(byClass(p.root, 'sprite')).toHaveLength(2);
  });

  it('centres the shadow and picks its size by the sprite width', () => {
    expect(shadowNameFor(12)).toBe('shadow-s');
    expect(shadowNameFor(16)).toBe('shadow-m');
    expect(shadowNameFor(24)).toBe('shadow-l');
    expect(shadowFor(16).left).toBe(0);
    expect(shadowFor(24).left).toBe(0);
    expect(shadowFor(18).left).toBe(1);
  });

  it('names the picture for screen readers when it has alt text, and hides it otherwise', () => {
    const named = draw(<CreatureFigure creature={{ species: 'splashet' }} alt="Pip, Shiny" />);
    expect(byRole(named.root, 'img')).toHaveLength(1);
    expect(byRole(named.root, 'img')[0]?.getAttribute('aria-label')).toBe('Pip, Shiny');
    named.unmount();
    const plain = draw(<CreatureFigure creature={{ species: 'splashet' }} />);
    expect(byRole(plain.root, 'img')).toHaveLength(0);
    expect(byClass(plain.root, 'sprite')[0]?.getAttribute('aria-hidden')).toBe('true');
  });
});
