import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const blade = "ogn-213-298",
  guard = "ogn-219-298",
  academy = "unl-216-219",
  flash = "ogs-011-024",
  crossed = "unl-128-219";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-297-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [blade], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: {
        ...p2,
        board: [...resources(), ...(p2.board ?? [{ cardId: guard, location: "battlefield:1" }])],
      },
    },
    [field, "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1", times = 1) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy * times);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power * times);
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    if (game.state.prompt || !game.state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function holdAcademy(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.act("p1", { type: "endTurn" });
  if (player === "p1") game.act("p2", { type: "endTurn" });
  expect(game.state.chain).toHaveLength(1);
  expect(game.state.chain[0]).toMatchObject({ controller: player, source: { cardId: academy } });
  expect(game.state.players[player].nextSpellRepeat ?? 0).toBe(0);
  settle(game);
  expect(game.state.players[player].nextSpellRepeat).toBe(1);
}

// Vendetta FAQ #34 and Core 359.3.e.6, 359.3.e.12–14:
// mistargeting ignores linked instructions; a replaced/prevented action does not.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Vendetta's ignored and negated linked instructions", () => {
  it.each([flash, crossed])(
    "%s in reaction makes Hidden Blade ignore both the kill and linked draw",
    (reaction) => {
      const game = setup(
          { board: [{ cardId: guard, location: "battlefield:0" }] },
          { hand: [reaction] },
        ),
        victim = game.id("p2", guard, "board"),
        ally = game.id("p1", guard, "board");
      fund(game, blade);
      game.act("p1", { type: "play", card: game.id("p1", blade, "hand"), targets: [[victim]] });
      game.pass();
      fund(game, reaction, "p2");
      game.act("p2", {
        type: "play",
        card: game.id("p2", reaction, "hand"),
        targets: reaction === flash ? [[victim]] : [[victim], [ally]],
      });
      settle(game);
      expect(game.state.cards[victim]).toMatchObject(
        reaction === flash ? { zone: "board", location: "p2:base" } : { zone: "hand" },
      );
      expect(game.state.players.p2.deck).toHaveLength(20);
      expect(game.state.players.p2.hand).toHaveLength(reaction === flash ? 0 : 1);
      expect(game.state.events.filter((event) => event.type === "killed")).toEqual([]);
      if (reaction === crossed) expect(game.state.cards[ally].zone).toBe("hand");
    },
  );

  it.each([false, true])(
    "Academy's repeated Hidden Blade draws only for legal executions (distinct=%s)",
    (distinct) => {
      const game = setup(
          { board: [{ cardId: guard, location: "battlefield:0" }] },
          {
            board: [
              { cardId: guard, location: "battlefield:1" },
              { cardId: guard, location: "battlefield:1" },
            ],
          },
          academy,
        ),
        victims = game.ids("p2", guard, "board"),
        card = game.id("p1", blade, "hand");
      holdAcademy(game);
      const deckBefore = game.state.players.p2.deck.length,
        handBefore = game.state.players.p2.hand.length;
      expect(keyword(game.state, game.state.cards[card], "repeat")).toBe(1);
      fund(game, blade, "p1", 2);
      const action = {
        type: "play" as const,
        card,
        repeat: [0],
        targets: [[victims[0]], [victims[distinct ? 1 : 0]]],
      };
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      game.act("p1", action);
      expect(restored).toEqual({ ok: true, state: game.state });
      expect(game.state.players.p1.nextSpellRepeat).toBe(0);
      expect(game.state.players.p1).toMatchObject({ energy: 0, power: { order: 0 } });
      settle(game);
      expect(game.state.cards[victims[0]].zone).toBe("trash");
      expect(game.state.cards[victims[1]].zone).toBe(distinct ? "trash" : "board");
      expect(game.state.players.p2.deck).toHaveLength(deckBefore - (distinct ? 4 : 2));
      expect(game.state.players.p2.hand).toHaveLength(handBefore + (distinct ? 4 : 2));
    },
  );

  it.each(["p1", "p2"] as const)(
    "Academy grants %s's hold controller Repeat without requiring payment",
    (player) => {
      const holder: PlayerFixture = {
          hand: [blade],
          board: [{ cardId: guard, location: "battlefield:0" }],
        },
        other: PlayerFixture = { board: [{ cardId: guard, location: "battlefield:1" }] },
        game = player === "p1" ? setup(holder, other, academy) : setup(other, holder, academy),
        opponent = player === "p1" ? "p2" : "p1";
      holdAcademy(game, player);
      const deckBefore = game.state.players[opponent].deck.length;
      fund(game, blade, player);
      game.act(player, {
        type: "play",
        card: game.id(player, blade, "hand"),
        targets: [[game.id(opponent, guard, "board")]],
      });
      settle(game);
      expect(game.state.players[player].nextSpellRepeat).toBe(0);
      expect(game.state.players[opponent].deck).toHaveLength(deckBefore - 2);
    },
  );

  it("playing a unit preserves Academy's next-spell grant and an unused grant expires at turn end", () => {
    const game = setup(
      { hand: [guard, blade], board: [{ cardId: guard, location: "battlefield:0" }] },
      {},
      academy,
    );
    holdAcademy(game);
    fund(game, guard);
    game.act("p1", { type: "play", card: game.id("p1", guard, "hand") });
    expect(game.state.players.p1.nextSpellRepeat).toBe(1);
    game.act("p1", { type: "endTurn" });
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
  });
});
