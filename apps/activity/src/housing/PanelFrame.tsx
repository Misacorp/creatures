import type { ComponentChildren } from 'preact';
import { PanelBody } from '../valley/PlaceCanvas';

/**
 * How a panel of the House is framed in its drawer: the body that scrolls and the footer pinned under it (the valley's rule: one gold
 * action per step, in `PanelBody`'s footer). A panel decides what its footer holds (its one main action, or nothing) and hands both to
 * its frame; the host decides the frame (a plain `PanelBody`, or a step with a Back head, `valley/PanelStep` `StepBody`).
 */
export type Frame = (body: ComponentChildren, footer: ComponentChildren) => ComponentChildren;

/** The plain drawer body. */
export const panelFrame: Frame = (body, footer) => <PanelBody footer={footer}>{body}</PanelBody>;
