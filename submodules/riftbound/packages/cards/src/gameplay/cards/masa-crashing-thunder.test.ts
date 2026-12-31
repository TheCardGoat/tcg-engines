import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const masa = "ven-120-166",
  unit = "ogn-219-298",
  order = "ogn-214-298",
  fury = "ogn-007-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [masa],
        board: [
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 6 }, () => ({ cardId: order })),
          { cardId: fury },
        ],
      },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function start(g: RiftboundTestEngine, paid: boolean) {
  g.playerOne.energy(4);
  if (paid) g.playerOne.power(order);
  g.playerOne.play(g.id("p1", masa, "hand"), { payAdditional: paid });
  g.settle();
}
describe("Masa, Crashing Thunder", () => {
  it("does not offer the stun when the optional cost was declined", () => {
    const g = setup();
    start(g, false);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(Object.values(g.state.cards).some((c) => c.stunned)).toBe(false);
  });
  it("requires Order Power rather than arbitrary Power for the extra cost", () => {
    const g = setup();
    g.playerOne.energy(4);
    g.playerOne.power(fury);
    const action = { type: "play" as const, card: g.id("p1", masa, "hand"), payAdditional: true },
      before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.playerOne.power(order);
    g.act("p1", action);
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
  });
  it("stuns only an enemy at a battlefield and clears stun at turn end", () => {
    const g = setup();
    start(g, true);
    const valid = Object.values(g.state.cards).find(
      (c) => c.cardId === unit && c.location === "battlefield:0",
    )!;
    const invalid = Object.values(g.state.cards).filter(
      (c) => c.cardId === unit && c.zone === "board" && c.id !== valid.id,
    );
    for (const c of invalid) {
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[c.id]] });
      expect(g.state).toEqual(before);
    }
    const action = { type: "chooseTargets" as const, targets: [[valid.id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(valid.id).stunned).toBe(true);
    g.playerOne.endTurn();
    g.settle();
    expect(g.card(valid.id).stunned).toBe(false);
  });
});
