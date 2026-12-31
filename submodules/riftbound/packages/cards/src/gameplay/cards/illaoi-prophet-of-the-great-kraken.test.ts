import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const illaoi = "ven-109-166",
  tentacle = "token:tentacle",
  rune = "ogn-089-298";
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else {
      expect(applyAction(JSON.parse(JSON.stringify(s)), s.priority, { type: "pass" }).ok).toBe(
        true,
      );
      g.pass();
    }
  }
  throw new Error("Unsettled");
}
describe("Illaoi, Prophet of the Great Kraken", () => {
  it("plays an exhausted Tentacle at base and immediately gains its Might bonus", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [illaoi], board: Array.from({ length: 6 }, () => ({ cardId: rune })) },
    });
    g.playerOne.energy(6);
    g.playerOne.play(g.id("p1", illaoi, "hand"));
    settle(g);
    expect(g.ids("p1", tentacle, "board")).toHaveLength(1);
    expect(g.card(g.id("p1", tentacle, "board"))).toMatchObject({
      location: "p1:base",
      ready: false,
    });
    expect(g.might(g.id("p1", illaoi, "board"))).toBe(5);
  });
  it("counts friendly unit tokens anywhere, excluding enemy tokens, Gold, and ordinary units", () => {
    const g = new RiftboundTestEngine({
      p1: {
        board: [
          { cardId: illaoi },
          { cardId: tentacle },
          { cardId: "token:mech", location: "battlefield:0" },
          { cardId: "sfd-t03" },
          { cardId: "ogn-219-298" },
        ],
      },
      p2: { board: [{ cardId: tentacle }] },
    });
    expect(g.might(g.id("p1", illaoi, "board"))).toBe(6);
  });
  it("loses the continuous bonus when a token leaves the board", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: ["ven-052-166"],
        board: [{ cardId: illaoi }, { cardId: tentacle }, { cardId: rune }, { cardId: rune }],
      },
    });
    const id = g.id("p1", illaoi, "board"),
      token = g.id("p1", tentacle, "board");
    expect(g.might(id)).toBe(5);
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", "ven-052-166", "hand"), { modes: [0], targets: [[token]] });
    settle(g);
    expect(g.card(token).zone).toBe("removed");
    expect(g.might(id)).toBe(4);
  });
  it("creates a token for its conquer and hold, but not another unit's score", () => {
    const g = new RiftboundTestEngine(
      { p1: { board: [{ cardId: illaoi }, { cardId: "ogn-219-298" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", illaoi, "board");
    g.playerOne.move([g.id("p1", "ogn-219-298", "board")], "battlefield:1");
    settle(g);
    expect(g.ids("p1", tentacle, "board")).toHaveLength(0);
    g.playerOne.move([id], "battlefield:0");
    settle(g);
    expect(g.ids("p1", tentacle, "board")).toHaveLength(1);
    expect(g.might(id)).toBe(5);
    g.playerOne.endTurn();
    settle(g);
    g.playerTwo.endTurn();
    settle(g);
    expect(g.ids("p1", tentacle, "board")).toHaveLength(2);
    expect(g.might(id)).toBe(6);
    for (const token of g.ids("p1", tentacle, "board"))
      expect(g.card(token).location).toBe("p1:base");
  });
});
