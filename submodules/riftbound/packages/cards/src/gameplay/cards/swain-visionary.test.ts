import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
const swain = "ven-065-166",
  porobot = "ven-058-166",
  unit = "ogn-044-298",
  gear = "ogn-090-298",
  spell = "ogn-095-298",
  mind = "ogn-089-298",
  fury = "ogn-007-298";
function setup(hand: string[]) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        board: [
          { cardId: swain },
          ...Array.from({ length: 15 }, () => ({ cardId: mind })),
          { cardId: fury },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(g: RiftboundTestEngine, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  g.playerOne.energy(cost.energy);
  if (cost.power) g.playerOne.power(cost.domains[0] === "fury" ? fury : mind, cost.power);
  g.act("p1", {
    type: "play",
    card: g.id("p1", cardId, "hand"),
    ...(cardId === spell ? { targets: [[g.id("p1", swain, "board")]] } : {}),
  });
  g.settle({ triggerOrder: "listed" });
}
function conquer(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", swain, "board")], "battlefield:0");
  for (let i = 0; i < 30 && (g.state.showdown || g.state.chain.length); i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else {
      expect(applyAction(JSON.parse(JSON.stringify(s)), s.priority, { type: "pass" }).ok).toBe(
        true,
      );
      g.pass();
    }
  }
}
describe("Swain, Visionary", () => {
  it.each([
    [unit, gear, spell],
    [porobot, spell],
  ])("scores a bonus for all three types played: %j", (...cards) => {
    const g = setup(cards);
    for (const card of cards) play(g, card);
    conquer(g);
    expect(g.playerOne.state.points).toBe(2);
  });
  it.each([
    [unit, gear],
    [unit, spell],
    [gear, spell],
  ])("does not score with a missing played type: %j", (...cards) => {
    const g = setup(cards);
    for (const card of cards) play(g, card);
    conquer(g);
    expect(g.playerOne.state.points).toBe(1);
  });
  it("does not count Gold token plays as non-token gear", () => {
    const g = setup([unit, "sfd-004-221"]);
    play(g, unit);
    play(g, "sfd-004-221");
    expect(
      Object.values(g.state.cards).some((c) => c.zone === "board" && c.cardId === "sfd-t03"),
    ).toBe(true);
    conquer(g);
    expect(g.playerOne.state.points).toBe(1);
  });
  it("forgets the previous turn's plays", () => {
    const g = setup([porobot, spell]);
    play(g, porobot);
    play(g, spell);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    conquer(g);
    expect(g.playerOne.state.points).toBe(1);
  });
  it("offers Vision after Swain enters", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [swain], board: Array.from({ length: 7 }, () => ({ cardId: mind })) },
    });
    const top = g.playerOne.state.deck[0];
    play(g, swain);
    expect(g.state.prompt).toMatchObject({ type: "cards", options: [top] });
    g.playerOne.chooseCards([top]);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.deck.at(-1)).toBe(top);
  });
});
