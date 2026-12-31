import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";

const blade = "sfd-095-221",
  soraka = "sfd-173-221",
  orianna = "rad-145-167",
  patron = "ogn-208-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const jayce = "sfd-084-221";
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt || !state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
}
function setup(animate: boolean) {
  const game = new RiftboundTestEngine({
    p1: {
      legend: orianna,
      hand: [jayce, patron],
      board: [
        { cardId: blade },
        { cardId: soraka },
        ...Object.values(runes).flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId }))),
      ],
    },
  });
  game.act("p1", { type: "endTurn" });
  game.act("p2", { type: "endTurn" });
  if (animate) {
    game.energy("p1", 1);
    game.act("p1", { type: "chooseTargets", targets: [[game.id("p1", blade, "board")]] });
    settle(game);
  } else game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
  return game;
}

// The FAQ distinguishes an attempted cost from an "if you do" instruction.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("trigger costs versus conditional instructions", () => {
  it.each([false, true])(
    "Jayce grants permission only when killing the gear succeeds (animated=%s)",
    (animate) => {
      const game = setup(animate),
        target = game.id("p1", blade, "board");
      fund(game, jayce);
      game.act("p1", { type: "play", card: game.id("p1", jayce, "hand") });
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      game.act("p1", { type: "chooseTargets", targets: [[target]] });
      expect(game.state.cards[target].zone).toBe("board");
      expect(game.state.players.p1.playAllowances ?? []).toEqual([]);
      settle(game);
      expect(game.state.cards[target].zone).toBe(animate ? "board" : "trash");
      expect(game.state.players.p1.playAllowances ?? []).toHaveLength(animate ? 0 : 1);
      expect(game.state.events.filter((event) => event.type === "deathReplaced")).toHaveLength(
        animate ? 1 : 0,
      );
    },
  );
  it("Soraka replacing the same animated gear's kill still pays Cruel Patron's cost", () => {
    const game = setup(true),
      target = game.id("p1", blade, "board"),
      version = game.state.cards[target].version,
      card = game.id("p1", patron, "hand");
    fund(game, patron);
    game.act("p1", { type: "play", card, costs: [[target]] });
    expect(game.state.cards[card].zone).toBe("board");
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      version,
      damage: 0,
      ready: false,
      location: "p1:base",
    });
    expect(game.state.events.filter((event) => event.type === "deathReplaced")).toHaveLength(1);
    expect(game.state.players.p1.unitsDiedThisTurn ?? 0).toBe(0);
  });
});
