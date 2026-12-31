import { expect, test } from "bun:test";
import { applyMove, createGame, projectGame, starterDecks } from "./index";
import type { GameState, Move } from "./types";

function verifyInventory(state: GameState) {
  const identities = state.players
    .flatMap((player) => [
      ...player.council,
      ...player.network,
      ...player.archives,
      ...player.scrap,
      ...player.score,
      ...player.grid.filter((card) => card !== null),
    ])
    .map((card) => card.id);
  if (state.ability?.resolvingMoment) identities.push(state.ability.resolvingMoment.id);
  for (let delve = state.delve; delve; delve = delve.outside?.delve ?? null) {
    if (delve.outside?.resolvingMoment) identities.push(delve.outside.resolvingMoment.id);
    identities.push(...delve.aside.map((card) => card.id));
  }
  expect(identities.length).toBe(72);
  expect(new Set(identities).size).toBe(72);
}

// Sample each kind of action, then a legal target. Sampling targets directly
// would heavily favor staging (up to nine destinations per card).
function sample(moves: Move[], random: () => number): Move {
  const choices = moves.filter((move) => move.kind !== "mulliganToggle");
  const groups = Map.groupBy(choices, (move) => move.kind);
  const kinds = [...groups.keys()];
  const kind = kinds[Math.floor(random() * kinds.length)];
  const group = groups.get(kind)!;
  return group[Math.floor(random() * group.length)];
}

test("all seeker pairings can play a complete, replayable game through public decisions", () => {
  for (const [i, first] of starterDecks.entries()) {
    for (const [j, second] of starterDecks.entries()) {
      const seed = i * 4 + j + 1;
      const opening = {
        seed,
        decks: [first.id, second.id] as [string, string],
        firstPlayer: seed % 2 === 0 ? (0 as const) : (1 as const),
      };
      let state = createGame(opening);
      let entropy = seed;
      const random = () => {
        entropy = (Math.imul(entropy, 1664525) + 1013904223) >>> 0;
        return entropy / 0x100000000;
      };
      const history: string[] = [];
      while (state.winner === null && history.length < 3000) {
        const view = projectGame(state, state.actor);
        const rival = state.actor === 0 ? 1 : 0;
        expect(projectGame(state, rival).moves).toHaveLength(0);
        expect(view.players[rival].council.every((card) => card.definition === null)).toBe(true);
        expect(view.moves.length).toBeGreaterThan(0);
        verifyInventory(state);
        const move = sample(view.moves, random);
        history.push(move.id);
        state = applyMove(state, state.actor, move.id);
      }
      expect(state.winner).not.toBeNull();
      verifyInventory(state);
      const replay = history.reduce(
        (game, id) => applyMove(game, game.actor, id),
        createGame(opening),
      );
      expect(replay).toEqual(state);
    }
  }
}, 30000);
