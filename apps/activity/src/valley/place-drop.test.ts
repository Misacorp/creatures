/**
 * The drop table: what each place that takes a creature from the tray accepts, and why it refuses the rest. The Paddock's yard has its
 * own rule (`paddockDrop`, tested in `PaddockCanvas.test`); the Market and the Bonfire take the helper spot only (their canvas tests
 * drop on it, too).
 */
import { describe, expect, it } from 'vitest';
import { communalDrop } from './builders-corner';
import { placeDrop, type DropRefusal, type DropSeat, type PlaceDrop } from './place-drop';

const seats: DropSeat[] = [
  { id: 's0', creatureId: 'sitter' },
  { id: 's1', creatureId: null },
];
// The School names its desks the way its canvas does.
const desks: DropSeat[] = [
  { id: 'school-seat-0', creatureId: 'sitter' },
  { id: 'school-seat-1', creatureId: null },
];

const refused = (reason: DropRefusal): PlaceDrop => ({ kind: 'none', reason });
const help: PlaceDrop = { kind: 'help' };
const seat = (id: string): PlaceDrop => ({ kind: 'seat', seat: id });

interface Row {
  place: string;
  /** Where the hand is, and what the place answers. */
  target: string | null;
  creature: string;
  helper?: string | null;
  seats: DropSeat[];
  swap: boolean;
  open?: boolean;
  answer: PlaceDrop;
}

const rows: [string, Row][] = [
  // The helper spot is the same everywhere.
  ...['school', 'forge', 'signpost', 'market', 'bonfire'].map((place): [string, Row] => [
    `${place}: the helper spot takes a free creature`,
    {
      place,
      target: communalDrop(place),
      creature: 'free',
      seats: [],
      swap: place === 'forge' || place === 'signpost',
      answer: help,
    },
  ]),
  ...['school', 'forge', 'signpost', 'market', 'bonfire'].map((place): [string, Row] => [
    `${place}: the helper spot refuses the one that already helps`,
    {
      place,
      target: communalDrop(place),
      creature: 'helper',
      helper: 'helper',
      seats: [],
      swap: false,
      answer: refused('already-helper'),
    },
  ]),
  ...['school', 'forge', 'signpost', 'market', 'bonfire'].map((place): [string, Row] => [
    `${place}: another place's helper spot is bare ground here`,
    {
      place,
      target: communalDrop('elsewhere'),
      creature: 'free',
      seats: [],
      swap: false,
      answer: refused('no-such-seat'),
    },
  ]),
  ...['school', 'forge', 'signpost', 'market', 'bonfire'].map((place): [string, Row] => [
    `${place}: a cancelled hand does nothing`,
    { place, target: null, creature: 'free', seats: [], swap: false, answer: refused('cancelled') },
  ]),
  // The Forge and the Signpost: a seat takes a creature, and replaces the one posted.
  ...['forge', 'signpost'].flatMap((place): [string, Row][] => [
    [
      `${place}: a free seat takes the creature`,
      { place, target: 's1', creature: 'free', seats, swap: true, answer: seat('s1') },
    ],
    [
      `${place}: a taken seat gives way to another creature`,
      { place, target: 's0', creature: 'free', seats, swap: true, answer: seat('s0') },
    ],
    [
      `${place}: a creature dropped on its own seat stays`,
      {
        place,
        target: 's0',
        creature: 'sitter',
        seats,
        swap: true,
        answer: refused('already-there'),
      },
    ],
    [
      `${place}: bare ground takes nothing`,
      {
        place,
        target: 'nowhere',
        creature: 'free',
        seats,
        swap: true,
        answer: refused('no-such-seat'),
      },
    ],
  ]),
  // The School: a desk stays with its student, one desk a creature, and none before the lectern is out.
  [
    'school: a free desk takes the creature',
    {
      place: 'school',
      target: 'school-seat-1',
      creature: 'free',
      seats: desks,
      swap: false,
      answer: seat('school-seat-1'),
    },
  ],
  [
    'school: a taken desk refuses another creature',
    {
      place: 'school',
      target: 'school-seat-0',
      creature: 'free',
      seats: desks,
      swap: false,
      answer: refused('seat-taken'),
    },
  ],
  [
    'school: its own desk is a no-op',
    {
      place: 'school',
      target: 'school-seat-0',
      creature: 'sitter',
      seats: desks,
      swap: false,
      answer: refused('already-there'),
    },
  ],
  [
    'school: a student already seated does not take a second desk',
    {
      place: 'school',
      target: 'school-seat-1',
      creature: 'sitter',
      seats: desks,
      swap: false,
      answer: refused('already-seated'),
    },
  ],
  [
    'school: no desk takes anyone before the lectern is out',
    {
      place: 'school',
      target: 'school-seat-1',
      creature: 'free',
      seats: desks,
      swap: false,
      open: false,
      answer: refused('seat-closed'),
    },
  ],
  [
    'school: a desk that does not exist takes nothing',
    {
      place: 'school',
      target: 'school-seat-9',
      creature: 'free',
      seats: desks,
      swap: false,
      answer: refused('no-such-seat'),
    },
  ],
  [
    'school: the helper spot still takes a creature before the lectern is out',
    {
      place: 'school',
      target: communalDrop('school'),
      creature: 'free',
      seats: desks,
      swap: false,
      open: false,
      answer: help,
    },
  ],
];

describe('what a place does with a creature dropped from the tray', () => {
  it.each(rows)('%s', (_name, row) => {
    expect(
      placeDrop({
        place: row.place,
        creatureId: row.creature,
        target: row.target,
        helperId: row.helper ?? null,
        seats: row.seats,
        swap: row.swap,
        ...(row.open === undefined ? {} : { open: row.open }),
      }),
    ).toEqual(row.answer);
  });
});
