import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const witness = "ven-028-166",
  small = "ogn-044-298",
  big = "ogn-088-298",
  ride = "ogn-173-298",
  retreat = "ogn-104-298",
  rune = "ogn-166-298";
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: 8 }, () => ({ cardId: rune })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function finish(g: RiftboundTestEngine, stopAtEmpower = false) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (
      stopAtEmpower &&
      s.chain.some((item) => item.ability.effects.some((e) => e.type === "empower"))
    )
      return;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt?.type === "damage")
      g.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt) throw new Error(`Unexpected ${s.prompt.type}`);
    else if (s.showdown || s.chain.length) g.pass();
    else return;
  }
  throw new Error("Unsettled");
}
describe("Mournful Witness", () => {
  it("empowers a surviving attacker after combat and conquest", () => {
    const g = setup(
        { board: [{ cardId: witness, buff: 1 }] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      id = g.id("p1", witness, "board");
    g.playerOne.move([id], "battlefield:0");
    expect(g.card(id).empowered).toBeUndefined();
    finish(g);
    expect(g.card(id)).toMatchObject({ empowered: true, damage: 0 });
    expect(g.might(id)).toBe(5);
    expect(g.playerOne.state.points).toBe(1);
  });
  it("also empowers a surviving defender", () => {
    const g = setup(
        { board: [{ cardId: witness, buff: 1, location: "battlefield:0" }] },
        { board: [{ cardId: small }] },
      ),
      id = g.id("p1", witness, "board");
    g.playerOne.endTurn();
    finish(g);
    g.playerTwo.move([g.id("p2", small, "board")], "battlefield:0");
    finish(g);
    expect(g.card(id).empowered).toBe(true);
  });
  it("does not empower a dead participant", () => {
    const g = setup(
        { board: [{ cardId: witness }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", witness, "board");
    g.playerOne.move([id], "battlefield:0");
    finish(g);
    expect(g.card(id).zone).toBe("trash");
    expect(g.state.events.some((e) => e.type === "empowered" && e.card === id)).toBe(false);
  });
  it("remembers a participant that moves back to base before combat ends", () => {
    const g = setup(
        { hand: [ride], board: [{ cardId: witness }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", witness, "board");
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    g.playerOne.move([id], "battlefield:0");
    g.playerOne.play(g.id("p1", ride, "hand"), { targets: [[id]], destinations: ["p1:base"] });
    finish(g);
    expect(g.card(id)).toMatchObject({ location: "p1:base", empowered: true });
    expect(g.might(id)).toBe(4);
  });
  it("does not treat an uncontested showdown as combat", () => {
    const g = setup({ board: [{ cardId: witness }] }),
      id = g.id("p1", witness, "board");
    g.playerOne.move([id], "battlefield:0");
    finish(g);
    expect(g.card(id).empowered).toBeUndefined();
  });
  it("does not empower a Witness that never participated", () => {
    const g = setup(
        { board: [{ cardId: witness }, { cardId: big }] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      id = g.id("p1", witness, "board");
    g.playerOne.move([g.id("p1", big, "board")], "battlefield:0");
    finish(g);
    expect(g.card(id).empowered).toBeUndefined();
  });
  it("uses a separate respondable end trigger and preserves it through JSON", () => {
    const g = setup(
        { hand: [retreat], board: [{ cardId: witness, buff: 1 }] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      id = g.id("p1", witness, "board");
    g.playerOne.energy(1);
    g.playerOne.move([id], "battlefield:0");
    finish(g, true);
    expect(g.state.showdown).toBeUndefined();
    expect(g.card(id).empowered).toBeUndefined();
    const action = { type: "play" as const, card: g.id("p1", retreat, "hand"), targets: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    finish(g);
    expect(g.card(id).zone).toBe("hand");
    expect(g.card(id).empowered).toBeUndefined();
  });
});
