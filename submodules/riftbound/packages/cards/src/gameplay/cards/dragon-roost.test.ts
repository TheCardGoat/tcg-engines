import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
const roost = "ven-157-166",
  dragon = "ogn-001-298",
  rune = "ogn-089-298",
  breach = "ven-066-166";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [dragon, "sfd-015-221", "ogn-219-298", breach],
        board: [{ cardId: dragon }, ...Array.from({ length: 15 }, () => ({ cardId: rune }))],
      },
    },
    [roost, "ogn-278-298"],
  );
}

describe("Dragon Roost", () => {
  it("offers and pays two universal Power to enter an uncontrolled Roost", () => {
    const g = setup();
    g.playerOne.energy(5);
    const id = g.id("p1", dragon, "hand"),
      a = {
        type: "play" as const,
        card: id,
        dragonRoost: "battlefield:0" as const,
        location: "battlefield:0" as const,
      };
    g.playerOne.expectFailure(a);
    g.playerOne.power(rune, 2);
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(a));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    expect(g.card(id).location).toBe("battlefield:0");
  });
  it("is available to the opponent regardless of battlefield ownership", () => {
    const g = new RiftboundTestEngine(
      { p2: { hand: [dragon], board: Array.from({ length: 8 }, () => ({ cardId: rune })) } },
      [roost, "ogn-278-298"],
    );
    g.playerOne.endTurn();
    g.playerTwo.energy(5);
    g.playerTwo.power(rune, 2);
    const id = g.id("p2", dragon, "hand");
    g.playerTwo.play(id, { dragonRoost: "battlefield:0", location: "battlefield:0" });
    expect(g.card(id).controller).toBe("p2");
    expect(g.card(id).location).toBe("battlefield:0");
  });
  it("does not require the optional payment for ordinary base play", () => {
    const g = setup();
    g.playerOne.energy(5);
    const id = g.id("p1", dragon, "hand");
    g.playerOne.play(id);
    expect(g.card(id).location).toBe("p1:base");
  });
  it("rejects non-Dragons and cannot override a conquered-battlefield restriction", () => {
    const g = setup();
    g.playerOne.energy(5);
    g.playerOne.power(rune, 2);
    for (const id of ["ogn-219-298", "sfd-015-221"])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", id, "hand"),
        dragonRoost: "battlefield:0",
        location: "battlefield:0",
      });
  });
  it.each(["p1:base", "battlefield:0"] as const)(
    "allows Temporal Breach's original location or the paid Roost: %s",
    (location) => {
      const g = setup(),
        id = g.id("p1", dragon, "board"),
        cost = getGameplayCard(breach).cost;
      g.playerOne.energy(cost.energy);
      if (cost.power) g.playerOne.power(rune, cost.power);
      g.playerOne.play(g.id("p1", breach, "hand"), { targets: [[id]] });
      g.settle();
      g.playerOne.power(rune, 2);
      g.playerOne.play(id, { location, dragonRoost: "battlefield:0" });
      g.settle();
      expect(g.card(id)).toMatchObject({ zone: "board", location });
    },
  );
});
