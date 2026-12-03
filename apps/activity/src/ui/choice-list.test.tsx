import { afterEach, describe, expect, it } from 'vitest';
import { byClass, createPage, type Page } from '../test-dom';
import { ChoiceButton, ChoiceList } from './ChoiceList';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function drawn(picture?: string) {
  page = createPage();
  page.draw(
    <ChoiceList label="Plans">
      <ChoiceButton
        label="Bronze"
        line="A piece"
        disabled={false}
        onClick={() => undefined}
        {...(picture === undefined ? {} : { picture })}
      />
    </ChoiceList>,
  );
  return page.root;
}

describe('the ChoiceButton picture', () => {
  it('gives the button has-pic and an aria-hidden choice-pic before the words', () => {
    const root = drawn('PIC');
    const [button] = byClass(root, 'choice');
    expect(button?.getAttribute('class')).toContain('has-pic');
    const [pic] = byClass(root, 'choice-pic');
    expect(pic?.getAttribute('aria-hidden')).toBe('true');
    expect(byClass(root, 'choice-text')).toHaveLength(1);
  });

  it('has neither without a picture', () => {
    const root = drawn();
    const [button] = byClass(root, 'choice');
    expect(button?.getAttribute('class')).not.toContain('has-pic');
    expect(byClass(root, 'choice-pic')).toHaveLength(0);
  });
});

describe('the ChoiceButton in-use tick and padlock', () => {
  function draw(props: { inUse?: boolean; selected?: boolean; locked?: boolean }) {
    page = createPage();
    page.draw(
      <ChoiceList label="Knacks">
        <ChoiceButton label="Zoom" disabled={false} onClick={() => undefined} {...props} />
      </ChoiceList>,
    );
    return page.root;
  }

  it('shows the tick badge in the corner for the choice in use, and no ring class', () => {
    const root = draw({ inUse: true });
    const [button] = byClass(root, 'choice');
    expect(byClass(root, 'in-use-mark')).toHaveLength(1);
    expect(button?.getAttribute('aria-pressed')).toBe('true');
    expect(button?.getAttribute('class')).not.toContain('selected');
  });

  it('shows a picked choice as the ring class only: no tick, no check mark', () => {
    const root = draw({ selected: true });
    const [button] = byClass(root, 'choice');
    expect(button?.getAttribute('class')).toContain('selected');
    expect(button?.getAttribute('aria-pressed')).toBe('true');
    expect(byClass(root, 'in-use-mark')).toHaveLength(0);
    expect(byClass(root, 'check-mark')).toHaveLength(0);
    expect(byClass(root, 'choice-check')).toHaveLength(0);
  });

  it('greys a locked choice with the slots padlock and announces it as unavailable, still tappable', () => {
    const root = draw({ locked: true });
    const [button] = byClass(root, 'choice');
    expect(button?.getAttribute('class')).toContain('choice-locked');
    expect(byClass(root, 'lock-icon')).toHaveLength(1);
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(button?.hasAttribute('disabled')).toBe(false);
  });
});
