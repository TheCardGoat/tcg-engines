import { describe, expect, it } from "vitest";
import { expectDeploy } from "../testing/keywords.ts";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { extractor, unit, resources, settle } from "../testing/radiance-mind-support.ts";

describe("Resource Extractor", () => {
  it("obeys Deploy when played and held by an opponent", () => {
    expectDeploy("rad-052-167", 1);
  });
  it.each([true, false])(
    "creates exhausted Gold only when its own battlefield is controlled: %s",
    (controlled) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [extractor],
            board: [
              ...resources(),
              { cardId: unit, location: controlled ? "battlefield:0" : "battlefield:1" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.energy("p1", 1);
      g.playerOne.play(g.id("p1", extractor, "hand"), { location: "battlefield:0" });
      settle(g);
      g.playerOne.endTurn();
      settle(g);
      const gold = Object.values(g.state.cards).filter(
        (c) => c.cardId === "unl-t05" && c.zone === "board",
      );
      expect(gold).toHaveLength(controlled ? 1 : 0);
      if (controlled) expect(gold[0]).toMatchObject({ ready: false, location: "p1:base" });
      g.playerTwo.endTurn();
      settle(g);
      expect(
        Object.values(g.state.cards).filter((c) => c.cardId === "unl-t05" && c.zone === "board"),
      ).toHaveLength(controlled ? 1 : 0);
    },
  );
});
