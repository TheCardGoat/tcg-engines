import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const mel = "ven-069-166",
  unit = "ogn-219-298",
  tiny = "ogn-216-298",
  spell = "ogn-095-298";
const runes = testRunes;
function setup() {
  const resources = () => runeBoard(8);
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, spell, "sfd-145-221", "unl-198-219", mel],
        board: [{ cardId: mel }, { cardId: unit, location: "battlefield:0" }, ...resources()],
      },
      p2: {
        hand: ["ogn-064-298", "sfd-045-221"],
        board: [
          { cardId: unit, location: "battlefield:1" },
          { cardId: tiny },
          { cardId: "ogn-088-298", location: "battlefield:1" },
          ...resources(),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine, id: string, targets: string[][], player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0]], c.power);
  g.asPlayer(player).play(g.id(player, id, "hand"), { targets });
}
function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.activate(g.id("p1", mel, "board"), 0);
  g.settle();
}
describe("Mel, Newly Awakened", () => {
  it("increases chosen reductions while respecting Stupefy's minimum", () => {
    const g = setup();
    empower(g);
    const target = g.id("p2", unit, "board"),
      small = g.id("p2", tiny, "board");
    cast(g, spell, [[target]]);
    g.settle();
    expect(g.might(target)).toBe(2);
    cast(g, spell, [[small]]);
    g.settle();
    expect(g.might(small)).toBe(1);
  });
  it.each([false, true])("protects spells only while empowered (%s)", (active) => {
    const g = setup();
    if (active) empower(g);
    const target = g.id("p2", unit, "board");
    cast(g, spell, [[target]]);
    const id = g.id("p1", spell, "chain");
    g.pass();
    cast(g, "ogn-064-298", [[id]], "p2");
    g.settle();
    expect(g.might(target)).toBe(active ? 2 : 4);
  });
  it("also protects spells from counters targeting the chain item", () => {
    const g = setup();
    empower(g);
    const target = g.id("p2", unit, "board");
    cast(g, spell, [[target]]);
    const link = g.state.chain.at(-1)!.id;
    g.pass();
    cast(g, "sfd-045-221", [[link]], "p2");
    g.settle();
    expect(g.might(target)).toBe(2);
  });
  it("adds the reduction when Moonfall moves its chosen enemy", () => {
    const g = setup();
    empower(g);
    const target = g.id("p2", unit, "board");
    cast(g, "unl-198-219", [["battlefield:0"], [target]]);
    g.settle();
    expect(g.card(target).location).toBe("battlefield:0");
    expect(g.might(target)).toBe(1);
  });
  it("does not increase Moonfall's reduction on an unchosen unit", () => {
    const g = setup();
    empower(g);
    const source = g.id("p1", mel, "board");
    g.playerOne.move([source], "battlefield:1");
    const chosen = g.id("p2", unit, "board"),
      unchosen = g.id("p2", "ogn-088-298", "board");
    cast(g, "unl-198-219", [["battlefield:1"], [chosen]]);
    g.settle();
    expect(g.might(chosen)).toBe(1);
    expect(g.might(unchosen)).toBe(6);
  });
  it("increases only the negative half of Switcheroo", () => {
    const g = setup();
    empower(g);
    const small = g.id("p2", unit, "board"),
      large = g.id("p2", "ogn-088-298", "board");
    cast(g, "sfd-145-221", [[small], [large]]);
    g.settle();
    expect(g.might(small)).toBe(8);
    expect(g.might(large)).toBe(3);
  });
  it("draws a card on play", () => {
    const g = setup();
    cast(g, mel, []);
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(5);
  });
});
