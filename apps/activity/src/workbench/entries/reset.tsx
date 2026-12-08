import { BackSoonCard } from '../../reset/BackSoonCard';
import { NewValleyCard } from '../../reset/NewValleyCard';
import { ResetDmPreview } from '../../reset/ResetDmPreview';
import type { Entry } from '../types';

const newValleyCard: Entry = {
  name: 'NewValleyCard',
  file: 'apps/activity/src/reset/NewValleyCard.tsx',
  group: 'Headings & banners',
  description:
    'The one-time card on the first open after the reset ("A new valley"): the level reset card with the valley bonfire gone quiet above the words. Shown once per player on a server that was reset, until Got it.',
  controls: {},
  defaults: {},
  presets: [],
  render: () => <NewValleyCard onDismiss={() => undefined} />,
};

const resetDmPreview: Entry = {
  name: 'ResetDmPreview',
  file: 'apps/activity/src/reset/ResetDmPreview.tsx',
  group: 'Headings & banners',
  description:
    "The goodbye DM each player gets before the reset, drawn the way Discord draws an embed (a colour bar, the title, the description, inline fields in a grid, the creature field below) with a sample player. The worker builds the real embed within Discord's limits.",
  controls: {},
  defaults: {},
  presets: [],
  render: () => <ResetDmPreview />,
};

const backSoonCard: Entry = {
  name: 'BackSoonCard',
  file: 'apps/activity/src/reset/BackSoonCard.tsx',
  group: 'Headings & banners',
  description:
    'The card a server shows while it is closed for the reset ("Back soon"): the "A new valley" card\'s frame with the bonfire at night and one button, Check again, that loads the game again. It is the whole screen: the server answers closed_for_reset to everything meanwhile.',
  controls: {},
  defaults: {},
  presets: [],
  render: () => <BackSoonCard onRetry={() => undefined} />,
};

export const resetEntries: readonly Entry[] = [newValleyCard, backSoonCard, resetDmPreview];
