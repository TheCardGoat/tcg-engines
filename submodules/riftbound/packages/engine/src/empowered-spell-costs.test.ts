import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const researchers = "ven-055-166",
  helm = "ven-045-166",
  formula = "ven-062-166",
  brittle = "ven-003-166",
  dredge = "ven-049-166",
  frigid = "sfd-066-221",
  unit = "ogn-219-298",
  gear = "unl-138-219",
  paws = "ven-043-166";
const fury = "ogn-007-298",
  calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [fury, calm].flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine, id: string, cost = 3) {
  g.playerOne.energy(cost);
  g.playerOne.activate(id, 0);
  g.settle({ triggerOrder: "listed" });
}
function empowerEnemyHelms(g: RiftboundTestEngine) {
  const fs = g.ids("p1", formula, "board"),
    hs = g.ids("p2", helm, "board");
  for (let i = 0; i < hs.length; i++) {
    g.playerOne.activate(fs[i], 0, { targets: [[hs[i]]] });
    g.settle({ triggerOrder: "listed" });
  }
}
describe("Applied Researchers", () => {
  it.each([false, true])("discounts only while Empowered (%s)", (active) => {
    const g = setup({ hand: [brittle], board: [{ cardId: researchers }, { cardId: gear }] }),
      id = g.id("p1", researchers, "board");
    if (active) empower(g, id);
    g.playerOne.energy(active ? 1 : 2);
    if (!active) g.playerOne.power(fury);
    g.playerOne.play(g.id("p1", brittle, "hand"), { targets: [[g.id("p1", gear, "board")]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.card(g.id("p1", gear, "trash")).zone).toBe("trash");
  });
  it.each([1, 2, 3])("keeps the one-Energy floor with %i copies", (count) => {
    const g = setup({
      hand: [dredge],
      board: Array.from({ length: count }, () => ({ cardId: researchers })),
    });
    for (const id of g.ids("p1", researchers, "board")) empower(g, id);
    const action = { type: "play" as const, card: g.id("p1", dredge, "hand") };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(1);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("discounts the total Repeat cost only once", () => {
    const g = setup({ hand: [frigid], board: [{ cardId: researchers }, { cardId: unit }] }),
      target = g.id("p1", unit, "board");
    empower(g, g.id("p1", researchers, "board"));
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", frigid, "hand"), { repeat: [0], targets: [[target], [target]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("uses an excess Power discount against Deflect", () => {
    const g = setup(
      { hand: [frigid], board: [{ cardId: researchers }] },
      { board: [{ cardId: paws }] },
    );
    empower(g, g.id("p1", researchers, "board"));
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[g.id("p2", paws, "board")]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not discount unit plays", () => {
    const g = setup({ hand: [unit], board: [{ cardId: researchers }] });
    empower(g, g.id("p1", researchers, "board"));
    g.playerOne.energy(2);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", unit, "hand") });
  });
});
describe("Helm of Suppression", () => {
  it.each([false, true])("adds Energy and, while Empowered, any-domain Power (%s)", (active) => {
    const g = setup(
      { hand: [dredge], board: [{ cardId: formula }] },
      { board: [{ cardId: helm }] },
    );
    if (active) empowerEnemyHelms(g);
    g.playerOne.energy(2);
    const action = { type: "play" as const, card: g.id("p1", dredge, "hand") };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(1);
    if (active) {
      g.playerOne.expectFailure(action);
      g.playerOne.power(fury);
    }
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not tax its controller's spells", () => {
    const g = setup({ hand: [dredge], board: [{ cardId: helm }] });
    g.playerOne.energy(4);
    g.playerOne.power(calm);
    g.playerOne.activate(g.id("p1", helm, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", dredge, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("stacks independent empowered copies", () => {
    const g = setup(
      { hand: [dredge], board: [{ cardId: formula }, { cardId: formula }] },
      { board: [{ cardId: helm }, { cardId: helm }] },
    );
    empowerEnemyHelms(g);
    g.playerOne.energy(4);
    g.playerOne.power(fury, 2);
    g.playerOne.play(g.id("p1", dredge, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("applies increases before Researchers discounts", () => {
    const g = setup(
      { hand: [dredge], board: [{ cardId: researchers }, { cardId: formula }] },
      { board: [{ cardId: helm }] },
    );
    empower(g, g.id("p1", researchers, "board"));
    empowerEnemyHelms(g);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", dredge, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
});
