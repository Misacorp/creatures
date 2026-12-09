# UX audit rubric

What a critic judges a picture of the game against (the UX audit of 2026-11-30, `docs/design/ux-audit/`). It is Misa's own words and standing rules in one page: `review-brief.md` (his priorities), `ux-patterns.md` (the rules behind them) and his wishes of November 2026. A critic sees only the walker's pictures, the facts in the gallery's `index.json` and this page, never the code.

Each line has an id. A finding names the line it breaks.

## A. Fits and is reachable

- **A1 Fits a phone.** Everything fits at 360 and 412 px wide without panning or sideways scroll. Nothing essential is under the fold on a canvas place.
- **A2 A place never scrolls.** The page, frame and document do not scroll on a canvas place; only a drawer's own body may.
- **A3 Nothing is clipped or covered.** No button, name plate or text is cut by the window, the tray, the HUD or a drawer.
- **A4 Easy to tap.** A control that stands on its own is at least 44 px on a phone. In a big scene the things to click are not tiny or cramped into a corner ("everything essential cramped into a small space ... I can barely click").
- **A5 Readable.** Text is not cut mid-word (a long name ends in "…"), does not overlap other text, and has enough contrast against what is behind it.

## B. A place is a canvas

- **B1 The scene fills the window.** Art to every edge; no large empty band, no flat colour where art should be. The clickable cluster is centred.
- **B2 Things stand where they belong.** Nothing floats above the horizon, on a tree or in the sky; creatures stand by their feet and do not overlap each other's faces or plates.
- **B3 One cue per clickable.** Every clickable thing in a scene shows its short name plate; decoration has none. A player can tell at a glance what is clickable.
- **B4 No focus rings in art.** No outline or ring on anything in a scene.
- **B5 The scene holds still.** Opening or closing a drawer does not move, shrink or rescale the scene.
- **B6 Drawers, used one way.** Right drawer: the one thing clicked. Left drawer: collections and overviews (bag, plans, board, lists). A drawer is slim (22 rem; "a third of the width each" was too big). A choice inside a drawer is a step of the same drawer (Back at the top left), never a sheet on top. The first step has no Back, only the X. On a phone an open panel is one full page.
- **B7 Slim card beside a list.** An item card that sits beside its list shows no header and no pager of its own.
- **B8 What is centred is centred.** The raid board, rows of seats, the boss, a map: in the middle of the space they have.

## C. Show, don't tell

- **C1 Few words.** Icons, colours and places over prose. No sentence about what the screen already shows; no titles where a fixed place says what a thing is.
- **C2 Numbers are badges.** Costs, prices, gains and holdings are an icon and a number, never a resource's name in a sentence. Counts read "3 / 12".
- **C3 Only what is time sensitive on the main view.** Everything else is one tap away, not on the main view.
- **C4 Fewer boxes.** No boxes in boxes, no frames for the sake of frames, few coloured outlines.
- **C5 Pixel style.** Hard edges, no soft glows or blurs, two or three colours per thing. Art of one screen looks like it was drawn by one hand at one pixel scale.
- **C6 The thing played is the focus.** In a fight the boss and the creatures are the main event, in the middle; side elements stay small and float around them.

## D. One way to do each thing

- **D1 One drawer pattern, one way to close.** The same head, X, Back and pinned gold action in every drawer; no "Hide", "Dismiss" or "Done" doing the X's job.
- **D2 One item tile and one item card.** An item looks the same in the bag, on a creature, in a reward, at the visitor and in the paper.
- **D3 One name plate.** The same plate (look, size, where it sits) for places, things and creatures in every scene.
- **D4 One creature row and one creature picker.** Picture, name in its rarity colour, level; the same list wherever the game asks "which creature".
- **D5 One highlight language.** Selected, recommended, new, ready and locked each look the same everywhere; colour is never the only cue.
- **D6 One button language.** One gold action per step, pinned under the step; the destructive action last, apart.
- **D7 Results read alike.** Anything gained or found uses the same reward look, so a player learns to recognise a reward.

## E. Feel

- **E1 Collecting gear is a moment.** Finding or forging a piece feels like an event (a reveal, the best last), not a row appearing in a list.
- **E2 Light, fun and predictable.** Nothing hidden, nothing that surprises a player who cannot reason about it.
- **E3 Learn once.** A pattern, icon or colour means the same thing on every screen, so it is learned once.
- **E4 Empty and locked states say what to do** in a few words or a picture, not a blank scene.

## How a critic reports

For each finding: the picture (screen, state, size), the line broken, what is wrong in one sentence, the severity and the kind.

- **Severity:** `blocks` (a player cannot do the thing or cannot see it), `hurts` (works, but confusing, cramped or ugly enough to notice every time), `polish`.
- **Kind:** `rule` (breaks a rule Misa already set: the owner just fixes it) or `taste` (changes how a screen works or looks: Misa picks from variations).
- **Owner:** `valley` (places, map, tray, Gazette), `combat` (raid, Cave, creature page, gear, bag, fights), `housing` (House), `art` (a picture needs redrawing).
- Judge only from the pictures and the measured facts. Say what a still cannot show. Deduplicate: one finding per problem, with every picture that shows it. At most 15 per critic, the most important first.
