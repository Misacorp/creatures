/**
 * The Cave stands on the shared parts of a canvas place (UX audit, "unify code and UX patterns"): the valley's tray and hand, its drawers,
 * and the one creature picture. A source guard, so a second copy of any of them cannot creep back in.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRAY_TARGET } from '../valley/tray-drop';
import { MOUTH_SEAT, MOUTH_TARGET, TRAY_SEAT, seatSlot, seatTarget } from './taps';

const read = (path: string): string => readFileSync(`src/${path}`, 'utf8');

describe('the Cave uses the shared canvas parts', () => {
  const canvas = read('cave-canvas/CaveCanvas.tsx');

  it('draws the tray and the hand with CanvasTray and useCanvasDrop', () => {
    expect(canvas).toContain('<CanvasTray');
    expect(canvas).toContain('useCanvasDrop(');
    expect(canvas).not.toContain('useDragDrop');
    expect(canvas).not.toContain('<Tray');
    expect(canvas).not.toContain('<DragGhost');
  });

  it('keeps its drawers in usePlaceDrawers and its root in pc-host', () => {
    expect(canvas).toContain('usePlaceDrawers<');
    expect(canvas).not.toMatch(/useState<\{ panel: (Right|Left)Panel/);
    expect(canvas).toContain('class="pc-host"');
    expect(canvas).toContain('caption={');
    expect(read('cave-canvas/CaveScene.tsx')).not.toContain('p.onNow');
    expect(read('styles/views/cave-canvas.css').replace(/\/\*[^]*?\*\//g, '')).not.toMatch(
      /\.pc-root|:has\(/,
    );
  });

  it('keeps the cave mouth above the map box, so the Enter plate answers its whole 44 px tap', () => {
    const css = read('styles/views/cave-canvas.css').replace(/\/\*[^]*?\*\//g, '');
    const mouth = /\n\.cave-mouth \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(mouth).toMatch(/z-index:\s*2/);
  });

  it('draws every creature with CreatureFigure, never a hand-built sprite', () => {
    for (const file of ['cave-canvas/CaveScene.tsx', 'stage/StageUnit.tsx']) {
      const src = read(file);
      expect(src, file).toContain('<CreatureFigure');
      expect(src, file).not.toContain('creatureSpriteOrFallback');
      expect(src, file).not.toContain('wornSprite');
    }
  });
});

describe('the creature drawers use the shared panels', () => {
  it('opens a team creature in TeamCreaturePanel (pickers are steps of the drawer, never a sheet)', () => {
    for (const file of ['cave-canvas/panels.tsx', 'raid-canvas/panels.tsx']) {
      const src = read(file);
      expect(src, file).toContain('<TeamCreaturePanel');
      expect(src, file).not.toContain('<CreatureConfigurator');
    }
  });

  it("draws another player's creature with ForeignCreature", () => {
    const src = read('raid-canvas/panels.tsx');
    expect(src).toContain('<ForeignCreature');
    expect(src).not.toContain('rc-head');
    expect(src).not.toContain('<TalentChip');
  });

  it("shows a drawer's head (title and X) on a phone's first step, in both canvases", () => {
    for (const file of ['raid-canvas/RaidCanvas.tsx', 'cave-canvas/CaveCanvas.tsx']) {
      const src = read(file);
      expect(src, file).toContain('closeOnly: true');
      expect(src, file).not.toContain('pickerOpen');
    }
  });
});

describe('the stage unit keeps its grey and its flash', () => {
  // The figure is the sprite alone (no ground shadow), so the canvas is a direct child of `.unit-art`; with a wrapper it is the figure's.
  it('has CSS rules for the knocked-out grey and the hit flash that match the unit markup', () => {
    const unit = read('stage/StageUnit.tsx');
    expect(unit).not.toMatch(/<CreatureFigure[^>]*\bshadow\b/);
    const strip = (css: string): string => css.replace(/\/\*[^]*?\*\//g, '');
    const ko = strip(read('styles/stage/units.css'));
    const hit = strip(read('styles/stage/motion.css'));
    expect(ko).toContain('.stage-unit.ko .unit-art > canvas.sprite');
    expect(ko).toContain('.stage-unit.ko .unit-art > .creature-figure > canvas.sprite');
    expect(hit).toContain('.stage-unit.hit .unit-art > canvas.sprite');
    expect(hit).toContain('.stage-unit.hit .unit-art > .creature-figure > canvas.sprite');
  });
});

describe('the Cave seats', () => {
  it('reads a seat id as a drop target', () => {
    expect(seatTarget(TRAY_SEAT)).toEqual(TRAY_TARGET);
    expect(seatTarget(MOUTH_SEAT)).toEqual(MOUTH_TARGET);
    expect(seatTarget('slot-2')).toEqual({ kind: 'slot', slot: 2 });
    expect(seatTarget(null)).toBeNull();
    expect(seatTarget('elsewhere')).toBeNull();
  });

  it('names the place of the row, and only that', () => {
    expect(seatSlot('slot-0')).toBe(0);
    expect(seatSlot(TRAY_SEAT)).toBeNull();
    expect(seatSlot(MOUTH_SEAT)).toBeNull();
  });
});
