import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const hunter = "unl-033-219";
const bird = "unl-t02";
const rune = "ogn-042-298";
const discipline = "ogn-058-298";

describe("Frisky Hunter", () => {
  it("plays a Bird with Deflect at its location when played", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [hunter], board: Array.from({ length: 4 }, () => ({ cardId: rune })) },
      p2: { hand: [discipline], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
    });
    expect(game.ids("p1", bird, "board")).toHaveLength(0);
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", hunter, "hand"));
    game.resolveChain();
    const source = game.id("p1", hunter, "board");
    const birds = game.ids("p1", bird, "board");
    expect(birds).toHaveLength(1);
    expect(game.state.cards[birds[0]].location).toBe(game.state.cards[source].location);
    const birdId = birds[0];
    const before = might(game.state, game.state.cards[birdId]);
    game.playerOne.endTurn();
    game.resolveChain();
    game.energy("p2", 2);
    const cast = {
      type: "play" as const,
      card: game.id("p2", discipline, "hand"),
      targets: [[birdId]],
    };
    game.playerTwo.expectFailure(cast);
    game.power("p2", rune);
    game.act("p2", cast);
    game.resolveChain();
    expect(might(game.state, game.state.cards[birdId])).toBe(before + 2);
  });
});
