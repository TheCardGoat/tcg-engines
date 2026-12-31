import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const pride = "rad-147-167",
  strikes = "rad-148-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  fiora = "ogn-232-298";
const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function grant(g: RiftboundTestEngine, target: string, printing = pride) {
  g.playerOne.energy(1);
  const action = {
    type: "activate" as const,
    card: g.id("p1", printing, "legend"),
    ability: 0,
    targets: [[target]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
}
function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0]], c.power);
}
function strike(g: RiftboundTestEngine, friend: string, enemy: string) {
  fund(g, strikes);
  g.playerOne.play(g.id("p1", strikes, "hand"), { targets: [[friend], [enemy]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Pride of Nazumah", () => {
  it.each([pride, "rad-172-167"])(
    "adds live Assault to printed Assault and follows later Shield changes: %s",
    (printing) => {
      const both = "ogs-007-024",
        g = setup(
          { legend: printing, hand: [strikes], board: [{ cardId: both }] },
          { board: [{ cardId: big }] },
        );
      const friend = g.id("p1", both, "board"),
        enemy = g.id("p2", big, "board");
      grant(g, friend, printing);
      expect(keyword(g.state, g.card(friend), "assault")).toBe(4);
      strike(g, friend, enemy);
      expect(keyword(g.state, g.card(friend), "shield")).toBe(4);
      expect(keyword(g.state, g.card(friend), "assault")).toBe(6);
      expect(g.card(enemy).damage).toBe(4);
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(keyword(g.state, g.card(friend), "assault")).toBe(2);
      expect(keyword(g.state, g.card(friend), "shield")).toBe(2);
    },
  );
  it("tracks Shield gained and lost through Equipment", () => {
    const shield = "sfd-064-221",
      offer = "rad-101-167",
      g = setup({ legend: pride, hand: [offer], board: [{ cardId: unit }, { cardId: shield }] });
    const friend = g.id("p1", unit, "board"),
      gear = g.id("p1", shield, "board");
    grant(g, friend);
    expect(keyword(g.state, g.card(friend), "assault")).toBe(0);
    g.playerOne.power(runes.mind);
    g.playerOne.activate(gear, 0, { targets: [[friend]] });
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(friend), "assault")).toBe(2);
    fund(g, offer);
    g.playerOne.play(g.id("p1", offer, "hand"), { targets: [[gear]] });
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(friend), "assault")).toBe(0);
  });
  it.each([false, true])(
    "evaluates Fiora's conditional Shield in combat without circular self-grants; buff=%s",
    (buff) => {
      const g = setup(
        { legend: pride, board: [{ cardId: fiora, buff: buff ? 1 : 0 }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      );
      const friend = g.id("p1", fiora, "board");
      grant(g, friend);
      g.playerOne.move([friend], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      expect(keyword(g.state, g.card(friend), "shield")).toBe(buff ? 1 : 0);
      expect(keyword(g.state, g.card(friend), "assault")).toBe(buff ? 1 : 0);
      expect(g.might(friend)).toBe(buff ? 6 : 4);
    },
  );
  it("lets an external Shield grant make attacking Fiora Mighty before its own Shield applies", () => {
    const g = setup(
      { legend: pride, hand: [strikes], board: [{ cardId: fiora }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const friend = g.id("p1", fiora, "board"),
      enemy = g.id("p2", big, "board");
    grant(g, friend);
    strike(g, friend, enemy);
    expect(keyword(g.state, g.card(friend), "assault")).toBe(2);
    g.playerOne.move([friend], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(friend), "shield")).toBe(3);
    expect(keyword(g.state, g.card(friend), "assault")).toBe(3);
    expect(g.might(friend)).toBe(7);
  });
  it("recomputes conditional Shield before Ntofo damage when Shield is gained during combat", () => {
    const g = setup(
      { legend: pride, hand: [strikes], board: [{ cardId: fiora }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const friend = g.id("p1", fiora, "board"),
      enemy = g.id("p2", big, "board");
    grant(g, friend);
    g.playerOne.move([friend], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(friend), "shield")).toBe(0);
    strike(g, friend, enemy);
    expect(keyword(g.state, g.card(friend), "shield")).toBe(3);
    expect(g.might(friend)).toBe(7);
    expect(g.card(enemy).damage).toBe(3);
  });
  it("does not keep the granted ability after returning and replaying a unit", () => {
    const friendCard = "ogn-052-298",
      retreat = "ogn-104-298",
      g = setup({ legend: pride, hand: [retreat], board: [{ cardId: friendCard }] });
    const friend = g.id("p1", friendCard, "board");
    grant(g, friend);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[friend]] });
    g.settle({ triggerOrder: "listed" });
    fund(g, friendCard);
    g.playerOne.play(friend);
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(friend), "shield")).toBe(1);
    expect(keyword(g.state, g.card(friend), "assault")).toBe(0);
  });
});
describe("Ntofo Strikes", () => {
  it.each([
    [unit, 2],
    ["ogn-052-298", 3],
    ["ogs-007-024", 4],
  ] as const)(
    "grants Shield then deals the full current Shield, including printed Shield: %s",
    (friendCard, amount) => {
      const g = setup(
        { hand: [strikes], board: [{ cardId: friendCard }] },
        { board: [{ cardId: big }] },
      );
      const friend = g.id("p1", friendCard, "board"),
        enemy = g.id("p2", big, "board");
      fund(g, strikes);
      const action = {
        type: "play" as const,
        card: g.id("p1", strikes, "hand"),
        targets: [[friend], [enemy]],
      };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(keyword(g.state, g.card(friend), "shield")).toBe(amount);
      expect(g.card(enemy).damage).toBe(amount);
    },
  );
  it("does no linked damage if the friendly target leaves in response", () => {
    const retreat = "ogn-104-298",
      g = setup(
        { hand: [strikes, retreat], board: [{ cardId: unit }] },
        { board: [{ cardId: big }] },
      );
    const friend = g.id("p1", unit, "board"),
      enemy = g.id("p2", big, "board");
    fund(g, strikes);
    g.playerOne.play(g.id("p1", strikes, "hand"), { targets: [[friend], [enemy]] });
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[friend]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(friend).zone).toBe("hand");
    expect(g.card(enemy).damage).toBe(0);
  });
  it("still grants Shield if the enemy target leaves in response", () => {
    const retreat = "ogn-104-298",
      g = setup(
        { hand: [strikes], board: [{ cardId: unit }] },
        { hand: [retreat], board: [{ cardId: big }] },
      );
    const friend = g.id("p1", unit, "board"),
      enemy = g.id("p2", big, "board");
    fund(g, strikes);
    g.playerOne.play(g.id("p1", strikes, "hand"), { targets: [[friend], [enemy]] });
    g.pass();
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[enemy]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).zone).toBe("hand");
    expect(keyword(g.state, g.card(friend), "shield")).toBe(2);
  });
  it("can be played during the opponent's turn in a showdown and increases defending Might", () => {
    const g = setup(
      { board: [{ cardId: unit }] },
      { hand: [strikes], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attacker = g.id("p1", unit, "board"),
      defender = g.id("p2", unit, "board");
    g.playerOne.move([attacker], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    if (g.state.priority !== "p2") g.pass();
    fund(g, strikes, "p2");
    g.playerTwo.play(g.id("p2", strikes, "hand"), { targets: [[defender], [attacker]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(attacker).damage).toBe(2);
    expect(g.might(defender)).toBe(6);
  });
});
