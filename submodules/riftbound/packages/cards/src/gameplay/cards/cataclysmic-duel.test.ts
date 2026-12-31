import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const duel = "ven-090-166",
  unit = "ogn-219-298",
  other = "ogn-044-298",
  gear = "ogn-090-298",
  rune = "ogn-126-298";
function setup(first = true, second = true) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [duel],
        board: [
          ...(first
            ? [{ cardId: unit }, { cardId: other, location: "battlefield:0" as const }]
            : []),
          { cardId: gear },
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          ...(second
            ? [{ cardId: unit }, { cardId: other, location: "battlefield:1" as const }]
            : []),
          { cardId: gear },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function play(g: RiftboundTestEngine) {
  g.playerOne.energy(8);
  g.playerOne.power(rune, 3);
  g.playerOne.play(g.id("p1", duel, "hand"));
  g.settle();
}
describe("Cataclysmic Duel", () => {
  it("lets each player select a survivor before killing all other units across locations", () => {
    const g = setup(),
      saved1 = g.id("p1", unit, "board"),
      saved2 = g.id("p2", other, "board"),
      dead1 = g.id("p1", other, "board"),
      dead2 = g.id("p2", unit, "board");
    play(g);
    expect(g.state.prompt).toMatchObject({ type: "selectCards", player: "p1", min: 1, max: 1 });
    g.playerOne.chooseCards([saved1]);
    expect(g.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    expect(g.card(dead1).zone).toBe("board");
    expect(g.card(dead2).zone).toBe("board");
    const action = { type: "chooseCards" as const, cards: [saved2] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle();
    expect(g.card(saved1).zone).toBe("board");
    expect(g.card(saved2).zone).toBe("board");
    expect(g.card(dead1).zone).toBe("trash");
    expect(g.card(dead2).zone).toBe("trash");
    expect(g.ids("p1", gear, "board")).toHaveLength(1);
    expect(g.ids("p2", gear, "board")).toHaveLength(1);
    expect(g.ids("p1", rune, "board")).toHaveLength(9);
  });
  it("requires exactly one own unit and enforces the choosing player", () => {
    const g = setup();
    play(g);
    const own = g.id("p1", unit, "board");
    for (const cards of [
      [],
      [own, g.id("p1", other, "board")],
      [g.id("p2", unit, "board")],
      [g.id("p1", gear, "board")],
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseCards", cards });
      expect(g.state).toEqual(before);
    }
    g.playerTwo.expectFailure({ type: "chooseCards", cards: [own] });
  });
  it.each([
    [false, true],
    [true, false],
    [false, false],
  ])("skips players without units (%s, %s)", (first, second) => {
    const g = setup(first, second);
    play(g);
    for (const player of ["p1", "p2"] as const) {
      if (player === "p1" ? first : second) {
        expect(g.state.prompt).toMatchObject({ type: "selectCards", player });
        g.asPlayer(player).chooseCards([g.id(player, unit, "board")]);
      }
    }
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    for (const player of ["p1", "p2"] as const)
      expect(g.ids(player, other, "board")).toHaveLength(0);
  });
});
