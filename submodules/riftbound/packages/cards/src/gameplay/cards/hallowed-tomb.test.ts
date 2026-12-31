import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { runes } from "../testing/battlefields.ts";

describe("Hallowed Tomb", () => {
  it("Hallowed Tomb returns the selected champion instance", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          champion: "ogn-078-298",
          trash: ["ogn-078-298"],
          hand: ["ogn-229-298"],
          board: [
            ...runes(16),
            ...Array.from({ length: 3 }, () => ({ cardId: "ogn-042-298" })),
            ...Array.from({ length: 3 }, () => ({ cardId: "ogn-214-298" })),
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      ["ogn-281-298", "ogn-297-298"],
    );
    const chosen = game.state.players.p1.chosenChampion!,
      other = game.id("p1", "ogn-078-298", "trash");
    game.energy("p1", 5);
    game.power("p1", "ogn-042-298");
    game.playerOne.play(chosen);
    game.energy("p1", 4);
    game.power("p1", "ogn-214-298", 2);
    game.playerOne.play(game.id("p1", "ogn-229-298"), { targets: [[chosen]] });
    game.resolveChain();
    expect(game.state.cards[chosen].zone).toBe("trash");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([[other]]);
    game.resolveChain();
    expect(game.state.cards[chosen].zone).toBe("trash");
    expect(game.state.cards[other].zone).toBe("champion");
    expect(game.state.players.p1.chosenChampion).toBe(chosen);
  });
});
