import { expect, it } from "vitest";
import { evaluateRiftbound } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it.each([
  { points: 6, shouldStage: true },
  { points: 3, shouldStage: false },
])(
  "values staging according to the hold race at six points against $points",
  ({ points, shouldStage }) => {
    const sergeant = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 6,
          board: [
            { cardId: sergeant, location: "battlefield:0" },
            { cardId: sergeant, location: "battlefield:0" },
          ],
        },
        p2: { points, board: [{ cardId: sergeant, location: "battlefield:1" }] },
      },
      ["sfd-209-221", "unl-215-219"],
    );
    const before = evaluateRiftbound(game.state, "p1");
    const unit = game.ids("p1", sergeant, "board")[0]!;
    game.playerOne.move([unit], "p1:base");
    expect(game.state.battlefields[0].controller).toBe("p1");
    const after = evaluateRiftbound(game.state, "p1");
    if (shouldStage) expect(after).toBeGreaterThan(before);
    else expect(after).toBeLessThan(before);
  },
);
