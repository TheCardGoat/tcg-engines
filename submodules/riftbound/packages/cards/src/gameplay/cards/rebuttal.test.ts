import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const rebuttal = "ven-152-166",
  stupefy = "ogn-095-298",
  four = "ven-146-166",
  five = "ogn-085-298",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
function setup(spell = stupefy) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell],
        board: [
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: [rebuttal],
        board: [
          { cardId: unit, location: "battlefield:0" },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function start(g: RiftboundTestEngine, spell = stupefy) {
  const id = g.id("p1", spell, "hand");
  g.playerOne.energy(getGameplayCard(spell).cost.energy);
  g.playerOne.play(id, { targets: [[g.id("p2", unit, "board")]] });
  if (g.state.priority !== "p2") g.pass();
  g.playerTwo.energy(1);
  g.playerTwo.power(rune);
  return id;
}
function respond(g: RiftboundTestEngine, id: string) {
  const action = { type: "play" as const, card: g.id("p2", rebuttal, "hand"), targets: [[id]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
  g.act("p2", action);
  g.settle();
  expect(g.state.prompt?.type).toBe("effectPayment");
}
describe("Rebuttal", () => {
  it.each([stupefy, four])("counters %s when the optional Power is declined", (spell) => {
    const g = setup(spell),
      id = start(g, spell);
    respond(g, id);
    g.playerTwo.payEffect(false);
    g.settle();
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(g.id("p2", unit, "board")).damage).toBe(0);
    expect(g.might(g.id("p2", unit, "board"))).toBe(4);
  });
  it.each([false, true])("takes control after payment with remake=%s", (remake) => {
    const g = setup(),
      id = start(g),
      deck = g.playerTwo.state.deck.length;
    respond(g, id);
    g.playerTwo.expectFailure({ type: "payEffect", pay: true });
    g.playerTwo.power(rune);
    const payment = { type: "payEffect" as const, pay: true };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", payment).ok).toBe(true);
    g.act("p2", payment);
    expect(g.card(id).controller).toBe("p2");
    expect(g.state.prompt?.type).toBe("spellChoices");
    const target = g.id(remake ? "p1" : "p2", unit, "board");
    g.act("p2", remake ? { type: "remakeChoices", targets: [[target]] } : { type: "keepChoices" });
    g.settle();
    expect(g.might(target)).toBe(3);
    expect(g.playerTwo.state.deck).toHaveLength(deck - 1);
    expect(g.playerOne.state.trash).toContain(id);
    expect(g.playerTwo.state.trash).not.toContain(id);
  });
  it("rejects spells costing more than four Energy", () => {
    const g = setup(five),
      id = start(g, five),
      before = g.state;
    g.playerTwo.expectFailure({
      type: "play",
      card: g.id("p2", rebuttal, "hand"),
      targets: [[id]],
    });
    expect(g.state).toEqual(before);
  });
});
