import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const lacerate = "ven-127-166",
  small = "ogn-044-298",
  big = "ogn-219-298",
  steel = "ven-043-166",
  grayback = "ven-124-166",
  sanction = "ven-035-166",
  discipline = "ogn-058-298",
  order = "ogn-214-298",
  calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [order, calm].flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: p1.hand ?? [lacerate, sanction],
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(3);
  g.playerOne.power(calm);
  g.playerOne.play(g.id("p1", sanction, "hand"), { modes: [0], targets: [[id]] });
  g.settle({ triggerOrder: "listed" });
}
function cast(g: RiftboundTestEngine, id: string, from: "hand" | "trash" = "hand") {
  g.playerOne.energy(from === "hand" ? 2 : 4);
  g.playerOne.power(order, from === "hand" ? 1 : 2);
  g.playerOne.play(g.id("p1", lacerate, from), { targets: [[id]] });
}
describe("Lacerate", () => {
  it.each([steel, grayback])("checks %s Might after removing Empowered", (card) => {
    const g = setup({}, { board: [{ cardId: card }] });
    const id = g.id("p2", card, "board");
    if (card === steel) g.playerOne.power(order);
    empower(g, id);
    expect(g.might(id)).toBeGreaterThan(3);
    if (card === steel) g.playerOne.power(order);
    cast(g, id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
  });
  it("disempowers but does not kill a unit still above 3 Might", () => {
    const g = setup({}, { board: [{ cardId: big }] });
    const id = g.id("p2", big, "board");
    empower(g, id);
    cast(g, id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "board", empowered: false });
  });
  it.each(["p1", "p2"] as const)("kills an unempowered small unit controlled by %s", (player) => {
    const g = setup(
      { board: [{ cardId: small }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = g.id(player, small, "board");
    cast(g, id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
  });
  it("preserves a unit raised above the threshold in response", () => {
    const g = setup({}, { hand: [discipline], board: [{ cardId: small }] });
    const id = g.id("p2", small, "board");
    cast(g, id);
    g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", discipline, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
    expect(g.might(id)).toBe(4);
  });
  it("preserves a unit whose remaining buff keeps it above 3 Might", () => {
    const g = setup({}, { board: [{ cardId: grayback, buff: 1 }] });
    const id = g.id("p2", grayback, "board");
    empower(g, id);
    cast(g, id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "board", empowered: false, buff: 1 });
    expect(g.might(id)).toBe(4);
  });
  it("uses its higher Flow cost and is banished after resolution", () => {
    const g = setup({ hand: [], trash: [lacerate] }, { board: [{ cardId: small }] });
    const id = g.id("p2", small, "board"),
      spell = g.id("p1", lacerate, "trash");
    g.playerOne.energy(4);
    g.playerOne.power(order);
    const action = { type: "play" as const, card: spell, targets: [[id]] };
    g.playerOne.expectFailure(action);
    g.playerOne.power(order);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(spell).zone).toBe("banished");
    expect(g.playerOne.state.energy).toBe(0);
  });
});
