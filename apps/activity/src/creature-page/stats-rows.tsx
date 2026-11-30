import { RULES } from '@creatures/game';
import type { Creature } from '../api';
import { creatureV2, critText, type StatsV2 } from '../combat-v2-view';
import { creatureDodgeText, type DodgeRules } from '../dodge-view';
import { gearShare } from '../gear-view';
import { GlossaryTag } from '../Glossary';
import type { DataRow } from '../ui/DataTable';

/** One stat with gear folded in, and the gear's own share next to it in the gear colour ("ATK 79 +12"). */
export function statRow(label: string, stat: 'hp' | 'atk' | 'spd', creature: Creature): DataRow {
  const share = gearShare(creature).find((s) => s.stat === stat)?.amount ?? 0;
  return {
    label,
    value: creature.statsWithGear[stat],
    ...(share > 0
      ? {
          extra: (
            <span class="gear-share" aria-label={`plus ${String(share)} from gear`}>
              +{share}
            </span>
          ),
        }
      : {}),
  };
}

/**
 * The rows of the Stats table: HP, Attack, Speed and, while dodge is on (`RULES.combat.dodge.enabled`),
 * Dodge under Speed (the Speed part plus the flat dodge of gear and talents, capped; the number the
 * fight uses). `dodge` is the rules to read (the game's own by default; tests pass their own).
 */
export function statRows(creature: Creature, dodge: DodgeRules = RULES.combat.dodge): DataRow[] {
  // Combat v2: the numbers the fight reads (gear and talents already in), with Armour and crit.
  const v2 = creatureV2(creature);
  if (v2 !== null) return statRowsV2(v2.statsV2);
  const dodgeText = creatureDodgeText(creature, dodge);
  return [
    statRow('HP', 'hp', creature),
    statRow('Attack', 'atk', creature),
    statRow('Speed', 'spd', creature),
    ...(dodgeText === null
      ? []
      : [{ label: <GlossaryTag entry="stat-dodge">Dodge</GlossaryTag>, value: dodgeText }]),
  ];
}

/** The Stats rows under combat v2: HP, Attack, Speed, Armour and crit ("Crit 17% · 3x": the chance and the multiplier, R7.1). */
export function statRowsV2(stats: StatsV2): DataRow[] {
  return [
    { label: 'HP', value: stats.hp },
    { label: 'Attack', value: stats.atk },
    { label: 'Speed', value: stats.spd },
    { label: 'Armour', value: stats.armour },
    { label: 'Crit', value: critText(stats) },
  ];
}

/** The creature's own count of expeditions, the last row of the page's Stats table ("Expeditions 7"). */
export function expeditionRow(creature: Creature): DataRow {
  return { label: 'Expeditions', value: creature.explorer.trips };
}
