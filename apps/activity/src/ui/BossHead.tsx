/**
 * The boss's head line: its name, its element chip and its armour chip (and its Boss Rank when it has one), on one wrapping row. The one
 * head the raid shows everywhere it names the boss: under the boss on the placing scene, under it on a stage playing, and at the top
 * of the Boss drawer.
 */
import type { ComponentChildren } from 'preact';
import { ArmourChip } from '../BossCardV2';
import { ElementChip } from '../sprites/ElementChip';
import { Tag } from './Tag';

export function BossHead({
  name,
  element,
  armour,
  rank,
  align = 'center',
  children,
}: {
  name: string;
  element: string;
  armour: number;
  /** The boss's rank words (`rankLabel`); null or absent: none. */
  rank?: string | null;
  align?: 'center' | 'start';
  /** More after the chips (the drawer's "?" help button). */
  children?: ComponentChildren;
}) {
  return (
    <div class={`stage-foe-line boss-head${align === 'start' ? ' boss-head-start' : ''}`}>
      <p class="stage-foe-name pix">{name}</p>
      <ElementChip element={element} context="boss" />
      <ArmourChip armour={armour} />
      {rank !== undefined && rank !== null && (
        <Tag tone="rank" entry="boss-rank">
          {rank}
        </Tag>
      )}
      {children}
    </div>
  );
}
