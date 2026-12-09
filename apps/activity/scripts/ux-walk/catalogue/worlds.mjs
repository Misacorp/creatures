/**
 * Worlds for the UX walker's catalogue: the game's answers for a kind of player, built from the valley e2e's scenario state
 * (`game.stores`, `game.setState`, `game.answerOverride`). A state's `server` calls one and then makes its own changes.
 */

/** Every creature at home and resting, the valley's systems answering: the base of every valley place. */
export function restingWorld(game, extra = {}) {
  const creatures = game.baseState.creatures.map((c) => ({ ...c, busy: null, away: false }));
  game.stores.scouts.seats = [];
  game.stores.scouts.ids = creatures.map((c) => c.id);
  game.setState({ creatures, valley: game.valleyBlock(), ...extra });
  return creatures;
}

/** The house's answers (the app's own samples), for a state with housing on. */
export function houseWorld(game) {
  const samples = game.houseSamples;
  game.answerOverride.set('/api/house', () => ({ house: samples.house, own: samples.own }));
  game.answerOverride.set('/api/houses', () => samples.list);
  game.answerOverride.set('/api/house/catalogue', () => samples.catalogue);
}
