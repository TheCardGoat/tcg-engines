import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const jayce = "ven-068-166",
  gear = "ogn-090-298",
  porobot = "ven-058-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
function setup(onBoard = true) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [jayce, gear, gear, porobot],
        board: [
          ...(onBoard ? [{ cardId: jayce, ready: false }] : []),
          { cardId: unit, ready: false },
          ...Array.from({ length: 15 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function play(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(rune, c.power);
  g.playerOne.play(g.id("p1", id, "hand"));
  g.settle();
}
function decline(g: RiftboundTestEngine) {
  g.playerOne.chooseTargets([], { payCost: false });
  g.settle();
}
describe("Jayce, Brilliant Inventor", () => {
  it("ignores Gold token plays without consuming the first non-token gear trigger", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: ["sfd-004-221", gear],
        board: [
          { cardId: jayce },
          { cardId: unit, ready: false },
          { cardId: "ogn-007-298" },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
    });
    g.playerOne.energy(2);
    g.playerOne.power("ogn-007-298");
    g.playerOne.play(g.id("p1", "sfd-004-221", "hand"));
    g.settle();
    expect(g.ids("p1", "sfd-t03", "board")).toHaveLength(1);
    expect(g.state.prompt).toBeUndefined();
    play(g, gear);
    expect(g.state.prompt?.type).toBe("targets");
  });
  it.each(["unit", "gear", "rune"])("can ready an exhausted %s on his own play", (kind) => {
    const g = setup(false);
    play(g, jayce);
    const target =
      kind === "rune"
        ? g.ids("p1", rune, "board").find((id) => !g.card(id).ready)!
        : g.id("p2", kind === "unit" ? unit : gear, "board");
    expect(g.card(target).ready).toBe(false);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target).ready).toBe(true);
  });
  it("rejects himself and already-ready permanents", () => {
    const g = setup();
    play(g, gear);
    for (const target of [g.id("p1", jayce, "board"), g.id("p1", gear, "board")])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    decline(g);
  });
  it("consumes the first gear occurrence even when declined, then resets next turn", () => {
    const g = setup();
    play(g, gear);
    decline(g);
    play(g, gear);
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    play(g, porobot);
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([[g.id("p1", porobot, "board")]]);
    g.settle();
    expect(g.card(g.id("p1", porobot, "board")).ready).toBe(true);
  });
  it("does not treat a gear played before Jayce entered as a new first gear", () => {
    const g = setup(false);
    play(g, gear);
    play(g, jayce);
    decline(g);
    play(g, porobot);
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p1", porobot, "board")).ready).toBe(false);
  });
});
