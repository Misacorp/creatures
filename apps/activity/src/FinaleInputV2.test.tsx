/** The finale's order button names the round it takes effect in, and says nothing of a round that does not exist. */
import { afterEach, describe, expect, it } from 'vitest';
import { FinaleInputV2 } from './FinaleInputV2';
import type { LiveAbilityV2 } from './fight-v2-api';
import { byClass, createPage, visibleText, type FakeElement, type Page } from './test-dom';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

const ability: LiveAbilityV2 = {
  key: 'm1:basic',
  alias: 'm1',
  abilityId: 'rally',
  kind: 'rally',
  mode: 'default',
  autoFire: true,
  fired: false,
  firedAtRound: null,
  fireAtRound: null,
  defaultRound: 6,
  row: null,
};

function text(round: number): string {
  const p = createPage();
  page = p;
  p.draw(
    <FinaleInputV2
      snapshot={{ status: 'live', round, rounds: 8, bossDef: null }}
      ability={ability}
      busy={false}
      error={null}
      onFire={() => undefined}
      onAuto={() => undefined}
    />,
  );
  return visibleText(byClass(p.root, 'finale-input')[0] as FakeElement);
}

describe('the order button', () => {
  it('names the next round while one is left', () => {
    expect(text(7)).toContain('Acts in round 8');
  });

  it('in the last round it does not name a round after it', () => {
    expect(text(8)).not.toContain('round 9');
  });
});
