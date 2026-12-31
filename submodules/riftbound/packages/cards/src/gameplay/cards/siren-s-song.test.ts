import { expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import { song, unit, resources, settle, fight } from "../testing/radiance-sirens-gold.ts";
it("Siren's Song reacts to a moved enemy, preserves exhaustion, and loses eligibility next turn", () => {
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [song, song], board: resources() },
      p2: { board: [{ cardId: unit }, { cardId: "ogn-049-298" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const enemy = g.id("p2", unit, "board"),
    stationary = g.id("p2", "ogn-049-298", "board"),
    card = g.id("p1", song, "hand");
  g.energy("p1", 2);
  g.playerOne.expectFailure({
    type: "play",
    card,
    targets: [[enemy]],
    destinations: ["battlefield:0"],
  });
  g.playerOne.endTurn();
  g.playerTwo.move([enemy], "battlefield:0");
  settle(g);
  if (g.state.priority !== "p1") g.pass();
  g.energy("p1", 2);
  const action = {
    type: "play" as const,
    card,
    targets: [[enemy]],
    destinations: ["battlefield:1" as const],
  };
  g.playerOne.expectFailure({ ...action, targets: [[stationary]] });
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
  fight(g);
  expect(g.state.cards[enemy]).toMatchObject({ location: "battlefield:1", ready: false });
  g.playerTwo.endTurn();
  settle(g);
  g.energy("p1", 2);
  g.playerOne.expectFailure({
    ...action,
    card: g.id("p1", song, "hand"),
    destinations: ["battlefield:0"],
  });
});
