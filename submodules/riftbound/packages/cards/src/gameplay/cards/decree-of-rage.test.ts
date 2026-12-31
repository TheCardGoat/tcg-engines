import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const decree = "ven-015-166",
  calm = "ogn-042-298",
  fury = "ogn-007-298",
  unit = "ogn-049-298",
  wind = "ogn-064-298",
  abandon = "unl-131-219";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [decree],
        board: [{ cardId: unit }, ...Array.from({ length: 4 }, () => ({ cardId: fury }))],
      },
      p2: {
        hand: [wind, abandon, "sfd-045-221"],
        board: [
          { cardId: unit },
          { cardId: "ogn-219-298" },
          ...Array.from({ length: 8 }, () => ({ cardId: calm })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(g: RiftboundTestEngine) {
  g.playerOne.energy(1);
  g.playerOne.power(fury);
  const id = g.id("p1", decree, "hand");
  g.playerOne.play(id, { targets: [[g.id("p2", unit, "board")]] });
  return id;
}
describe("Decree of Rage", () => {
  it("deals four damage to an enemy Calm unit at base", () => {
    const g = setup();
    cast(g);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(4);
  });
  it("rejects friendly and non-Calm units", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.power(fury);
    for (const id of [g.id("p1", unit, "board"), g.id("p2", "ogn-219-298", "board")])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", decree, "hand"),
        targets: [[id]],
      });
  });
  it("can be chosen by Wind Wall but still resolves", () => {
    const g = setup(),
      id = cast(g);
    g.pass();
    g.playerTwo.energy(3);
    g.playerTwo.power(calm, 2);
    const action = { type: "play" as const, card: g.id("p2", wind, "hand"), targets: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(4);
  });
  it("also resists counters that choose a chain item", () => {
    const g = setup(),
      id = cast(g),
      link = g.state.chain.find((x) => x.spell === id)!;
    g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.power(calm);
    g.playerTwo.play(g.id("p2", "sfd-045-221", "hand"), { targets: [[link.id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(4);
  });
  it("prevents Abandon's return but still allows Predict before Decree resolves", () => {
    const g = setup(),
      id = cast(g);
    g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", abandon, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p2" });
    expect(g.card(id).zone).toBe("chain");
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(0);
    g.playerTwo.chooseCards([]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(4);
  });
});
