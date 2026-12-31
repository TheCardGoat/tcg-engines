import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
const heart = "ven-155-166",
  flow = "ven-049-166",
  unit = "ogn-219-298",
  champ = "ogn-232-298",
  rune = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        legend: heart,
        champion: champ,
        hand: [flow],
        board: [{ cardId: unit }, ...Array.from({ length: 12 }, () => ({ cardId: rune }))],
      },
      p2: {
        trash: [flow],
        board: [{ cardId: unit }, ...Array.from({ length: 4 }, () => ({ cardId: rune }))],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function dredge(g: RiftboundTestEngine, from: "hand" | "trash", player: "p1" | "p2" = "p1") {
  const def = getGameplayCard(flow),
    cost = from === "hand" ? def.cost : def.behavior!.flow![0];
  g.energy(player, cost.energy);
  g.asPlayer(player).play(g.id(player, flow, from));
  g.settle({ triggerOrder: "listed" });
}
describe("Heart of the Tempest", () => {
  it("lets the chosen unit use the granted Assault in combat", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          legend: heart,
          trash: [flow],
          board: [{ cardId: unit }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", heart, "legend");
    const target = g.id("p1", unit, "board");
    const before = might(g.state, g.state.cards[target]);
    dredge(g, "trash");
    g.playerOne.activate(source, 0, { targets: [[target]], costs: [[source]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.move([target], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[target])).toBe(before + 2);
  });
  it("ignores hand plays and empowers after Flow resolves", () => {
    const g = setup(),
      id = g.id("p1", heart, "legend");
    dredge(g, "hand");
    expect(g.card(id).empowered).toBeFalsy();
    dredge(g, "trash");
    expect(g.card(id).empowered).toBe(true);
  });
  it("pays disempower and exhaust before granting Assault, which expires", () => {
    const g = setup(),
      id = g.id("p1", heart, "legend"),
      target = g.id("p2", unit, "board"),
      action = {
        type: "activate" as const,
        card: id,
        ability: 0,
        targets: [[target]],
        costs: [[id]],
      };
    g.playerOne.expectFailure(action);
    dredge(g, "hand");
    dredge(g, "trash");
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(id)).toMatchObject({ empowered: false, ready: false });
    g.settle();
    expect(keyword(g.state, g.card(target), "assault")).toBe(2);
    g.playerOne.expectFailure(action);
    g.playerOne.endTurn();
    g.settle();
    expect(keyword(g.state, g.card(target), "assault")).toBe(0);
  });
  it("recognizes champion-zone unit plays", () => {
    const g = setup(),
      def = getGameplayCard(champ);
    g.playerOne.energy(def.cost.energy);
    if (def.cost.power) g.playerOne.power(rune, def.cost.power);
    g.playerOne.play(g.id("p1", champ, "champion"));
    g.settle();
    expect(g.card(g.id("p1", heart, "legend")).empowered).toBe(true);
  });
  it("ignores an opponent's Flow play", () => {
    const g = setup();
    g.playerOne.endTurn();
    g.settle();
    dredge(g, "trash", "p2");
    expect(g.card(g.id("p1", heart, "legend")).empowered).toBeFalsy();
  });
});
