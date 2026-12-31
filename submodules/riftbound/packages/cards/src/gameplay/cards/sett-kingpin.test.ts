import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { expectTankAssignment } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Sett, Kingpin", () => {
  it("must be assigned combat damage first", () => expectTankAssignment("ogn-240-298"));
  it("gains Might when a local ally is buffed and loses it when the buff is spent", () => {
    const card = "ogn-240-298",
      allyCard = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-136-298", "ogn-207-298"],
          board: [
            ...resources(),
            { cardId: card, location: "battlefield:0" },
            { cardId: allyCard, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const sett = game.id("p1", card),
      ally = game.id("p1", allyCard),
      before = might(game.state, game.state.cards[sett]);
    play(game, "ogn-136-298");
    game.playerOne.chooseTargets([[ally]]);
    settle(game);
    expect(might(game.state, game.state.cards[sett])).toBe(before + 1);
    game.playerOne.play(game.id("p1", "ogn-207-298"), { targets: [[ally]], costs: [[ally]] });
    settle(game);
    expect(might(game.state, game.state.cards[sett])).toBe(before);
  });
});
