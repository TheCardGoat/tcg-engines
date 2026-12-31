import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const curse = "ven-010-166",
  unit = "ogn-088-298",
  rune = "ogn-007-298";
function setup(count = 0, bonus = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [curse, curse],
        trash: Array(count).fill(curse),
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          ...(bonus ? [{ cardId: "ogs-001-024" }] : []),
        ],
      },
      p2: {
        trash: [curse, curse],
        board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-219-298" }],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  const action = {
    type: "play" as const,
    card: g.id("p1", curse, "hand"),
    targets: [[g.id("p2", unit, "board")]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
}
describe("Consuming Curse", () => {
  it.each([0, 1, 3])("adds one Bonus Damage per own-trash copy (%i)", (count) => {
    const g = setup(count);
    play(g);
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(2 + count);
    expect(g.playerOne.state.trash).toHaveLength(count + 1);
  });
  it("stacks its bonus with other spell damage bonuses", () => {
    const g = setup(2, true);
    play(g);
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(5);
  });
  it("counts an earlier resolved copy for the next spell", () => {
    const g = setup();
    play(g);
    play(g);
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(5);
  });
  it("rejects units at base", () => {
    const g = setup();
    g.playerOne.energy(2);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", curse, "hand"),
      targets: [[g.id("p2", "ogn-219-298", "board")]],
    });
  });
});
