import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  cat,
  unit,
  rune,
  resources,
  settle,
  combat,
} from "../testing/radiance-goatherd-cataclysm-graves.ts";

describe("Cataclysm", () => {
  it("moves its ally, bans opposing spells after resolution, and expires at turn end", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [cat, "rad-034-167"], board: [...resources(), { cardId: unit }] },
        p2: {
          hand: ["rad-034-167"],
          board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const ally = g.id("p1", unit, "board"),
      enemy = g.id("p2", "ogn-049-298", "board");
    g.energy("p1", 4);
    g.power("p1", rune, 1);
    const action = {
      type: "play" as const,
      card: g.id("p1", cat, "hand"),
      targets: [[ally]],
      destinations: ["battlefield:0" as const],
    };
    g.playerOne.expectFailure({ ...action, destinations: ["battlefield:1"] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[ally].location).toBe("battlefield:0");
    if (g.state.priority !== "p2") g.pass();
    g.energy("p2", 1);
    g.playerTwo.expectFailure({
      type: "play",
      card: g.id("p2", "rad-034-167", "hand"),
      targets: [[enemy]],
    });
    if (g.state.priority !== "p1") g.pass();
    combat(g);
    g.playerOne.endTurn();
    settle(g);
    g.energy("p2", 1);
    expect(
      g.attempt("p2", { type: "play", card: g.id("p2", "rad-034-167", "hand"), targets: [[enemy]] })
        .ok,
    ).toBe(true);
  });
});
