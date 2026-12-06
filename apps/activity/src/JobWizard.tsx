import { GLOSSARY_IDS, resourceName } from '@creatures/game';
import { useState } from 'preact/hooks';
import type { Creature } from './api';
import type { ReachId } from './gear-types';
import { workerLevelBadge, workerRow, workerSide, type WorkerRow } from './CreaturePicker';
import { CreatureList } from './ui/CreatureList';
import { baitCount } from './count-items';
import { creatureName } from './game';
import { CostList } from './GearArt';
import type { GearState } from './gear-types';
import { durationCountItem, oddsPercent, oddsText, qualityText, reachName } from './gear-view';
import { GlossaryTag } from './Glossary';
import type { JobWho } from './job-who';
import { formatDuration } from './time-format';
import { TreatBox } from './TreatBox';
import { Accordion } from './ui/Accordion';
import { Alert } from './ui/Alert';
import { PreviewStatus } from './ui/PreviewStatus';
import { CountBadge, type CountItem } from './ui/CountBadge';
import { Drawer } from './ui/Drawer';
import { RecipeCard, type RecipeInput } from './ui/RecipeCard';
import { WizardFooter, WizardView } from './ui/Wizard';
import { useJobWizard, type JobSpec, type JobStep, type JobWizard } from './use-job-wizard';
import { CreatureFigure } from './ui/CreatureFigure';

/** The recipe shown once at the top of the drawer (not a step): what goes in, what comes out, how long it takes. */
export interface JobRecipe {
  inputs: RecipeInput[];
  outputs: CountItem[];
  duration: CountItem;
  /** The recipe card's own words for its (unused) button: "Refine". */
  verb: string;
}

export interface JobDrawerProps {
  /** The drawer's title: "Refine Plain Lure". */
  title: string;
  /** The job's glossary kind, for the "?" beside the title. */
  helpKind: 'supply' | 'convert' | 'craft';
  recipe: JobRecipe;
  spec: JobSpec;
  gear: GearState;
  creatures: readonly Creature[];
  /** True while any action runs. */
  busy: boolean;
  /** The server's last error, shown in the footer after a start that failed (the page's own copy is behind the drawer). */
  error: string | null;
  /** The control that opened the drawer, which gets the focus back on close. */
  returnFocusTo?: HTMLElement | null | undefined;
  /** Starts the job; resolves true when it started (the drawer then closes). */
  onStart: (creatureId: string, treat: boolean, reach: ReachId) => Promise<boolean>;
  onClose: () => void;
  /** Where it starts: the step, a packed treat, the folded row open. The game starts on Who, folded, no treat; the workbench shows the others. */
  start?: { step?: JobStep; treat?: boolean; foldOpen?: boolean; reach?: ReachId } | undefined;
}

/**
 * The Workshop's supply jobs (Craft, Refine, Recycle) as one wizard in a drawer, on the shared wizard
 * (`ui/Wizard`): the recipe once at the top, then Who crafts, how hard to reach (a gear craft only) and Ready, with the gold start button pinned at
 * the bottom with the reason it is disabled. Back on the first step and Escape there close the drawer. A start
 * that failed keeps the drawer up and shows the server's error in the footer.
 */
export function JobDrawer(props: JobDrawerProps) {
  const { recipe, spec, gear, creatures, busy } = props;
  const [failed, setFailed] = useState(false);
  const job = useJobWizard({ spec, gear, creatures, onExit: props.onClose, start: props.start });
  const { wizard } = job;

  const finish = (): void => {
    if (job.request === null) return;
    setFailed(false);
    void props
      .onStart(job.request.creatureId, job.request.treat, job.request.reach)
      .then((started) => {
        if (started) props.onClose();
        else setFailed(true);
      });
  };

  return (
    <Drawer
      open
      onClose={props.onClose}
      title={props.title}
      titleHelp={<GlossaryTag entry={GLOSSARY_IDS.job(props.helpKind)} look="help" />}
      returnFocusTo={props.returnFocusTo}
      class="job-drawer"
      toolbar={
        <RecipeCard
          compact
          inputs={recipe.inputs}
          outputs={recipe.outputs}
          duration={recipe.duration}
          actionLabel={recipe.verb}
          onStart={() => undefined}
        />
      }
      footer={
        <WizardFooter
          wizard={wizard}
          blocked={job.blocker}
          busy={busy}
          disabled={wizard.last && job.request === null}
          onFinish={finish}
          extra={failed && props.error !== null && <Alert level="alert">{props.error}</Alert>}
          badge={
            wizard.last &&
            job.treat &&
            job.picked !== undefined && (
              <CountBadge
                {...baitCount(job.picked.creature.treatCost)}
                label={resourceName('bait')}
              />
            )
          }
        />
      }
    >
      <WizardView wizard={wizard} class="job-wizard" focus>
        {wizard.step === 'who' ? (
          <JobWhoStep
            who={job.who}
            value={job.picked?.creature.id ?? null}
            onPick={job.pick}
            startOpen={props.start?.foldOpen === true}
          />
        ) : wizard.step === 'reach' ? (
          <JobReachStep job={job} gear={gear} />
        ) : (
          <JobReadyStep job={job} busy={busy} />
        )}
      </WizardView>
    </Drawer>
  );
}

const WHO_GROUP = 'job-who';

/**
 * Step 1: the creatures that can do the job first (each with its time), then the busy ones at the level,
 * greyed with their reason, then one greyed row that folds the creatures under the level ("4 more need
 * Crafting level 3"). Tapping it lists them, greyed with their reason; it starts folded.
 */
export function JobWhoStep({
  who,
  value,
  onPick,
  startOpen = false,
  legend = 'Who crafts',
  groupName = WHO_GROUP,
  time = true,
  onTap,
}: {
  who: JobWho;
  value: string | null;
  onPick: (creatureId: string) => void;
  /** The folded row starts open (the workbench; the game starts it folded). */
  startOpen?: boolean;
  /** The group's name for screen readers ("Who dismantles" in the dismantle wizard). */
  legend?: string;
  /** Names the radio group; unique on the page. */
  groupName?: string;
  /** Each row that can do it shows the clock badge with its time; false for a job with no time (dismantling a pile). */
  time?: boolean;
  /**
   * A tap picks and goes on at once (a listbox, no radios and no Next): for a step whose next step is the confirmation that
   * spends or destroys something (dismantling a pile). Its rows say the Crafting level as their right-hand badge. It has no
   * clock and no folded rows (dismantling has no level rule).
   */
  onTap?: ((creatureId: string) => void) | undefined;
}) {
  const [open, setOpen] = useState(startOpen);
  if (onTap !== undefined) {
    return (
      <CreatureList<WorkerRow>
        options={[...who.able, ...who.busy].map((o) => workerRow(o, false, false))}
        selection={{ mode: 'pick', label: legend, onPick: onTap }}
        class="flat"
        chips={false}
        reasonSide
        badge={workerLevelBadge}
      />
    );
  }
  const rows = [...who.able, ...who.busy].map((o) => workerRow(o));
  const folded = who.tooLow.map((o) => workerRow(o, true));
  return (
    <CreatureList
      options={rows}
      selection={{
        mode: 'choose',
        name: groupName,
        value,
        onChange: onPick,
        legend,
      }}
      fieldClass="job-who"
      chips={false}
      reasonSide
      {...(time ? { side: workerSide } : {})}
      {...(who.summary === null
        ? {}
        : {
            fold: {
              options: folded,
              label: who.summary,
              open,
              id: `${groupName}-folded`,
              onToggle: () => {
                setOpen(!open);
              },
            },
          })}
    />
  );
}

/**
 * Step 2: who does it and for how long, and the treat. What the job uses is in the recipe at the top, so
 * there is no cost list here; the reason it cannot start, if any, is the footer's.
 */
export function JobReadyStep({ job, busy }: { job: JobWizard; busy: boolean }) {
  const { picked } = job;
  if (picked === undefined) return null;
  const { creature, level } = picked;
  const durationMs = job.durationMs ?? picked.durationMs;
  const way = job.reach?.chosen;
  return (
    <div class="job-ready dr-stack">
      <div class="pick on job-ready-who">
        <CreatureFigure creature={creature} scale={2} />
        <span class="pick-text">
          <span class="pick-name pix">{creatureName(creature)}</span>
          <span class="pick-meta">Crafting level {level}</span>
        </span>
        <span class="pick-side">
          <CountBadge {...durationCountItem(durationMs)} />
        </span>
      </div>
      {way !== undefined && (
        <div class="pick job-ready-reach">
          <span class="pick-text">
            <span class="pick-name pix">{reachName(way.reach)}</span>
            <span class="reach-odds">{oddsText(way.oddsBp)}</span>
          </span>
        </div>
      )}
      <TreatBox
        cost={creature.treatCost}
        bait={job.treatBait}
        checked={job.treat}
        disabled={busy}
        who={creatureName(creature)}
        onChange={job.setTreat}
      />
    </div>
  );
}

/**
 * The gear craft's extra step: the ways to start it (a plain craft, Reach for Rare, Reach for Epic), each with
 * its exact odds, time and cost, all the server's for the picked creature. The item level and the blueprint's
 * quality are one tap away under "Details". A way that costs more than the player holds can be picked; the
 * footer says what is short.
 */
export function JobReachStep({
  job,
  gear,
}: {
  job: JobWizard;
  gear: Pick<GearState, 'parts' | 'balances'>;
}) {
  const { reach } = job;
  if (reach === null) return null;
  const { preview, chosen } = reach;
  return (
    <fieldset class="picker reach-options dr-stack">
      <legend class="visually-hidden">How hard do you reach?</legend>
      <PreviewStatus status={reach.status} what="the odds" />
      {preview !== null && (
        <>
          {preview.options.map((o) => {
            const on = chosen?.reach === o.reach;
            return (
              <label
                key={o.reach}
                class={`pick reach${o.unlocked ? '' : ' busy'}${on ? ' on' : ''}`}
              >
                <input
                  type="radio"
                  name="job-reach"
                  value={o.reach}
                  checked={on}
                  disabled={!o.unlocked}
                  onChange={() => {
                    reach.choose(o.reach);
                  }}
                />
                <span class="pick-text dr-group">
                  <span class="pick-name pix">{reachName(o.reach)}</span>
                  <span class="reach-odds">{oddsText(o.oddsBp)}</span>
                  {o.unlocked ? (
                    <>
                      <span class="pick-meta">{formatDuration(o.durationMs)}</span>
                      <CostList
                        cost={o.parts}
                        have={gear.parts}
                        {...(o.essence > 0
                          ? { essence: o.essence, essenceHave: gear.balances.essence }
                          : {})}
                      />
                    </>
                  ) : (
                    <span class="pick-meta">Needs Crafting level {o.minLevel}</span>
                  )}
                </span>
              </label>
            );
          })}
          <Accordion title="Details" variant="compact" class="reach-details">
            <p class="muted">
              Item level {preview.itemLevel} (2 × Crafting level {preview.craftingLevel})
            </p>
            <p class="muted">
              Step-up chance {oddsPercent(preview.stepUpBp)}: 1% per Crafting level above 1 and per
              point of blueprint quality ({qualityText(preview.marks)})
            </p>
          </Accordion>
        </>
      )}
    </fieldset>
  );
}
