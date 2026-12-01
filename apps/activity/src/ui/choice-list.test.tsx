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
