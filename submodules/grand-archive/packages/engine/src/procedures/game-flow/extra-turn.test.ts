import type {
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
  GrandArchiveEffect,
} from "@tcg/grand-archive-types";
import { spiritOfFire, woodlandSquirrels, fireball } from "@tcg/grand-archive-cards";
import { describe, it, expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../testing/index.ts";

function action(
  id: string,
  effect: GrandArchiveEffect,
): GrandArchiveCard<GrandArchiveExecutableAbility> {
  if (fireball.layout.kind !== "single-faced") throw new Error("Missing action face");
  return {
    ...fireball,
    slug: id,
    canonicalId: id,
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        name: id,
        id: `${id}:face:default`,
        catalogId: id,
        speed: "slow",
        cost: { kind: "reserve", amount: 0 },
        abilities: [{ kind: "card-resolution", id: `${id}-a1`, text: "Grant turns.", effect }],
      },
    },
  };
}
const me: GrandArchiveEffect = { kind: "extra-turn", player: "controller" };
const them: GrandArchiveEffect = { kind: "extra-turn", player: "opponent" };
const twice = action("grantTwo", { kind: "sequence", effects: [me, them] });
const again = action("another", me);
const single = action("single", them);
const end = action("grantEnd", { kind: "sequence", effects: [me, { kind: "end-turn" }] });

function setup(hasTakenFirstTurn = true) {
  const deck = Array.from({ length: 10 }, () => woodlandSquirrels);
  return GrandArchiveTestEngine.startFixture({
    playerOne: {
      hasTakenFirstTurn,
      champion: spiritOfFire,
      zones: { hand: [twice, single, end], "main-deck": deck },
    },
    playerTwo: { champion: spiritOfFire, zones: { hand: [again], "main-deck": deck } },
  });
}
function main(game: GrandArchiveTestEngine, number: number, seat: string) {
  for (let i = 0; i < 100; i++) {
    const turn = game.state.turn;
    expect(turn.number).toBeLessThanOrEqual(number);
    if (turn.number === number && turn.phase === "main" && !game.state.stack.length) {
      expect(turn.playerId).toBe(seat);
      return;
    }
    const wait = game.waitState();
    if (wait.kind === "materialization-choice")
      game.player(wait.playerId).execute({ move: "skip-materialization" });
    else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else throw new Error(`Unexpected ${wait.kind}`);
  }
  throw new Error("Did not reach main");
}

describe("extra turns", () => {
  it("takes the latest grant first and accepts new grants during the extra turn", () => {
    const game = setup();
    const p = game.player("player-one"),
      q = game.player("player-two");
    const order = [...game.state.turnOrder],
      n = game.state.turn.number;
    p.activate(twice);
    main(game, n + 1, q.id);
    expect(game.state.turn.extraTurns).toEqual({ resumeAfter: p.id, pending: [p.id] });
    expect(game.state.turnOrder).toEqual(order);
    q.activate(again);
    main(game, n + 2, q.id);
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const branch of [game, restored]) {
      main(branch, n + 3, p.id);
      main(branch, n + 4, q.id);
      expect(branch.state.turn.extraTurns).toBeUndefined();
      main(branch, n + 5, p.id);
      expect(branch.state.turnOrder).toEqual(order);
    }
  });
  it("does not skip the next normal seat even when it received the extra turn", () => {
    const game = setup(),
      p = game.player("player-one"),
      q = game.player("player-two"),
      n = game.state.turn.number;
    p.activate(single);
    main(game, n + 1, q.id);
    main(game, n + 2, q.id);
    main(game, n + 3, p.id);
  });
  it("handles immediate turn termination and a second turn for the first player", () => {
    const game = setup(false),
      p = game.player("player-one"),
      q = game.player("player-two"),
      n = game.state.turn.number;
    p.activate(end);
    main(game, n + 1, p.id);
    expect(game.state.players[p.id]?.hasTakenFirstTurn).toBe(true);
    expect(
      game.state.eventHistory.some(
        (event) => event.type === "phase-changed" && event.phase === "materialize",
      ),
    ).toBe(true);
    main(game, n + 2, q.id);
  });
});
