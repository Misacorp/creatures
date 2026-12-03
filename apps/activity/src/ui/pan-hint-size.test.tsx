import { createRef } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { createPage, find, type Page } from '../test-dom';
import { PanHint } from './PanHint';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function hintClass(node: preact.ComponentChild): string {
  page?.unmount();
  page = createPage();
  page.draw(node);
  const layer = find(page.root, (el) => el.getAttribute('data-pan-hint') !== null)[0];
  return layer?.getAttribute('class') ?? '';
}

describe('the pan hint size', () => {
  it('is the normal hint unless asked for the small one', () => {
    const target = createRef<HTMLElement>();
    const plain = hintClass(<PanHint target={target} id="size-a" />);
    expect(plain.split(/\s+/)).not.toContain('pan-hint-small');
    const normal = hintClass(<PanHint target={target} id="size-b" size="normal" />);
    expect(normal).toBe(plain);
    const small = hintClass(<PanHint target={target} id="size-c" size="small" />);
    expect(small.split(/\s+/)).toContain('pan-hint-small');
  });

  it('combines with the up and down axis', () => {
    const target = createRef<HTMLElement>();
    const classes = hintClass(<PanHint target={target} id="size-d" axis="y" size="small" />);
    expect(classes.split(/\s+/)).toEqual(expect.arrayContaining(['pan-hint-y', 'pan-hint-small']));
  });
});
