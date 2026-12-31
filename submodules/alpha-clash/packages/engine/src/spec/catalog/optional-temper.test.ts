import { expect, test } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { AcTestEngine } from "../../testing/index.ts";

for (const initial of [0, 1]) {
  for (const accept of [false, true]) {
    test(`Discover offers Temper before its target (initial ${initial}, accept ${accept})`, () => {
      const gearwin = getCard("ac-ac7-150");
      const weapon = getCard("ac-st2-010");
      const office = getCard("ac-ac5-121");
      const filler = getCard("ac-ac1-027");
      const game = AcTestEngine.fromFixture({
        playerOne: {
          contender: getCard("ac-st-001"),
          hand: [office],
          deck: [gearwin, filler, filler, filler],
          accessory: [{ card: weapon, counters: { temper: initial } }],
          resource: [office, office, office, office, office],
        },
        playerTwo: { contender: getCard("ac-ac1-096") },
      });
      game.playerOne.playAndResolve(office);
      const choice = game.state.pendingChoices[0]!;
      expect(choice.kind).toBe("option");
      expect(choice.prompt).toContain("Temper");
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: accept ? "yes" : "no",
      });
      if (accept) {
        const target = game.state.pendingChoices[0]!;
        expect(target.kind).toBe("target");
        game.run({
          type: "resolveChoice",
          playerId: target.playerId,
          choiceId: target.id,
          optionId: game.playerOne.at(weapon, "accessory").instanceId,
        });
      }
      expect(game.playerOne.at(weapon, "accessory").counters.temper ?? 0).toBe(
        accept ? 1 : initial,
      );
      expect(game.state.pendingChoices).toHaveLength(0);
    });
  }
}
