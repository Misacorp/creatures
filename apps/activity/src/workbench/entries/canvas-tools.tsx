import { useState } from 'preact/hooks';
import { cssVars } from '../../css-vars';
import { CanvasTools, type CanvasToolSpec } from '../../valley/PlaceCanvas';
import { Glyph } from '../../valley/parts';
import { bool, num, str } from '../props';
import type { Entry, Props } from '../types';

const TOOLS: readonly { id: string; glyph: string; label: string }[] = [
  { id: 'board', glyph: 'flag', label: 'Board' },
  { id: 'packs', glyph: 'gift', label: 'Packs' },
  { id: 'scouts', glyph: 'compass', label: 'Scouts' },
  { id: 'anvils', glyph: 'anvil', label: 'Anvils' },
  { id: 'home', glyph: 'home', label: 'Home' },
  { id: 'door', glyph: 'door', label: 'Door' },
  { id: 'stats', glyph: 'stats', label: 'Stats' },
  { id: 'peaks', glyph: 'peaks', label: 'Peaks' },
  { id: 'paw', glyph: 'paw', label: 'Paws' },
];

function ToolsDemo({ p }: { p: Props }) {
  const [open, setOpen] = useState<string | null>(null);
  const count = num(p, 'tools');
  const newOn = str(p, 'new');
  const max = num(p, 'max');
  const specs: CanvasToolSpec[] = TOOLS.slice(0, count).map((tool, i, all) => ({
    id: tool.id,
    name: `${tool.label}. Open`,
    picture: <Glyph id={tool.glyph} scale={2} />,
    label: tool.label,
    expanded: open === tool.id,
    ...(bool(p, 'counts') && i % 3 === 1 ? { count: i + 1 } : {}),
    ...((newOn === 'first' && i === 0) || (newOn === 'last' && i === all.length - 1)
      ? { isNew: true }
      : {}),
    onOpen: () => {
      setOpen((now) => (now === tool.id ? null : tool.id));
    },
  }));
  const layout =
    str(p, 'layout') === 'row' ? 'row' : str(p, 'layout') === 'grid' ? 'grid' : 'column';
  return (
    <div
      class="wb-tools-stage"
      ref={cssVars({ '--wb-stage-h': `${String(num(p, 'stageHeight'))}px` })}
    >
      <CanvasTools
        tools={specs}
        layout={layout}
        columns={3}
        at={str(p, 'at') === 'end' ? 'end' : 'start'}
        label="Workbench tools"
        {...(bool(p, 'overflow') ? { overflow: 'more' as const } : {})}
        {...(max > 0 ? { max } : {})}
      />
    </div>
  );
}

const canvasTools: Entry = {
  name: 'CanvasTools',
  file: 'apps/activity/src/valley/PlaceCanvas.tsx',
  group: 'Controls',
  description:
    "The buttons in a canvas place's corner (the board, the scouts, the games). A tool can wear the nav's attention pip when something new waits behind it. When the tools do not fit the edge (`overflow`: the stage's height for a column or grid, its width for a row) or there are more than `max`, the last ones go behind a \"More\" tool that opens them in the game's popover; the pip moves to More while a hidden tool is new. Shrink `stageHeight` to see it.",
  controls: {
    tools: { kind: 'number', min: 1, max: 9 },
    layout: { kind: 'select', options: ['column', 'row', 'grid'] },
    at: { kind: 'select', options: ['start', 'end'] },
    overflow: { kind: 'toggle' },
    max: { kind: 'number', min: 0, max: 9 },
    new: { kind: 'select', options: ['none', 'first', 'last'] },
    counts: { kind: 'toggle' },
    stageHeight: { kind: 'number', min: 120, max: 600, step: 20 },
  },
  defaults: {
    tools: 4,
    layout: 'column',
    at: 'start',
    overflow: false,
    max: 0,
    new: 'none',
    counts: false,
    stageHeight: 400,
  },
  presets: [
    { name: 'Four tools, all fit', props: {} },
    { name: 'A new dot on a tool', props: { new: 'first' } },
    {
      name: 'Too many for the edge: the rest behind More',
      props: { tools: 8, overflow: true, stageHeight: 320 },
    },
    {
      name: 'Behind More, one of them new',
      props: { tools: 8, overflow: true, stageHeight: 320, new: 'last' },
    },
    { name: 'A row, capped at three', props: { tools: 6, layout: 'row', max: 3, new: 'last' } },
    {
      name: 'A grid of three, in the right corner',
      props: { tools: 9, layout: 'grid', at: 'end', overflow: true, stageHeight: 200 },
    },
  ],
  render: (p) => <ToolsDemo p={p} />,
};

export const canvasToolsEntries: readonly Entry[] = [canvasTools];
