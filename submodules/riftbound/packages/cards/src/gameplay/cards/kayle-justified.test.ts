import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, keyword, applyAction } from "../../../../engine/src/index.ts";
const kayle = "ven-134-166",
  rune = "ogn-214-298",
  remove = "ven-127-166";
function setup() {
  return new RiftboundTestEngine({
    p1: {
      hand: [remove, remove, remove, "ven-052-166"],
      board: [
        { cardId: kayle },
        ...Array.from({ length: 30 }, () => ({ cardId: rune })),
        { cardId: "ogn-089-298" },
      ],
    },
  });
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.activate(g.id("p1", kayle, "board"), 0);
  g.settle();
}
function stats(g: RiftboundTestEngine, count: number) {
  const c = g.card(g.id("p1", kayle, "board"));
  expect(c.empowermentCount ?? 0).toBe(count);
  expect(might(g.state, c)).toBe(getGameplayCard(kayle).might! + 2 * count);
  expect(keyword(g.state, c, "deflect")).toBe(count === 3 ? 3 : 0);
  expect(keyword(g.state, c, "ganking")).toBe(count === 3 ? 1 : 0);
}
describe("Kayle, Justified", () => {
  it("can move between battlefields only after the third Empower", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: kayle, location: "battlefield:0" },
            ...Array.from({ length: 9 }, () => ({ cardId: rune })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", kayle, "board");
    const move = { type: "move" as const, cards: [id], destination: "battlefield:1" as const };
    empower(g);
    empower(g);
    g.playerOne.expectFailure(move);
    empower(g);
    g.act("p1", move);
    expect(g.state.cards[id].location).toBe("battlefield:1");
  });
  it("requires three extra Power when an opponent targets her after the third Empower", () => {
    const calm = "ogn-042-298";
    const spell = "ogn-058-298";
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: kayle }, ...Array.from({ length: 9 }, () => ({ cardId: rune }))] },
      p2: { hand: [spell], board: Array.from({ length: 5 }, () => ({ cardId: calm })) },
    });
    for (let i = 0; i < 3; i++) empower(g);
    const id = g.id("p1", kayle, "board");
    const before = might(g.state, g.state.cards[id]);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.energy("p2", 2);
    const cast = { type: "play" as const, card: g.id("p2", spell, "hand"), targets: [[id]] };
    g.power("p2", calm, 2);
    g.playerTwo.expectFailure(cast);
    g.power("p2", calm);
    g.act("p2", cast);
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[id])).toBe(before + 2);
  });
  it("gains Might per status and keywords only at three, while permitting paid activations at the cap", () => {
    const g = setup();
    stats(g, 0);
    for (let i = 1; i <= 3; i++) {
      empower(g);
      stats(g, i);
    }
    const energy = g.playerOne.state.energy;
    empower(g);
    stats(g, 3);
    expect(g.playerOne.state.energy).toBe(energy);
  });
  it("Disempower removes exactly one status and permits re-empowering", () => {
    const g = setup();
    for (let i = 0; i < 3; i++) empower(g);
    g.playerOne.energy(getGameplayCard(remove).cost.energy);
    g.playerOne.power(rune, getGameplayCard(remove).cost.power);
    const a = {
      type: "play" as const,
      card: g.id("p1", remove, "hand"),
      targets: [[g.id("p1", kayle, "board")]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle();
    stats(g, 2);
    expect(g.card(g.id("p1", kayle, "board")).empowered).toBe(true);
    empower(g);
    stats(g, 3);
  });
  it("updates Might after each Disempower before the spell checks its kill threshold", () => {
    const g = setup();
    for (let i = 0; i < 3; i++) empower(g);
    const id = g.id("p1", kayle, "board");
    for (let remaining = 2; remaining >= 0; remaining--) {
      g.playerOne.energy(getGameplayCard(remove).cost.energy);
      g.playerOne.power(rune, getGameplayCard(remove).cost.power);
      g.playerOne.play(g.id("p1", remove, "hand"), { targets: [[id]] });
      g.settle();
      if (remaining) stats(g, remaining);
      else expect(g.card(id).zone).toBe("trash");
    }
  });
  it("clears all statuses when leaving the board", () => {
    const g = setup();
    empower(g);
    empower(g);
    const id = g.id("p1", kayle, "board");
    g.energy("p1", 1);
    g.power("p1", "ogn-089-298");
    g.playerOne.play(g.id("p1", "ven-052-166", "hand"), { modes: [0], targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[id].zone).toBe("hand");
    expect(g.state.cards[id].empowermentCount).toBe(0);
    expect(g.state.cards[id].empowered).toBeUndefined();
  });
});
