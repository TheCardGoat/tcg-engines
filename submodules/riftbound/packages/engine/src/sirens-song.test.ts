import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const song = "rad-098-167",
  guard = "ogn-219-298",
  mech = "ogn-088-298",
  flash = "ogs-011-024",
  consult = "ogn-083-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(atField = false) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [flash, consult, retreat],
        board: [
          ...resources(),
          { cardId: guard, location: atField ? "battlefield:0" : "p1:base" },
          { cardId: guard },
        ],
      },
      p2: {
        hand: [song],
        board: [
          ...resources(),
          { cardId: mech, location: atField ? "battlefield:1" : "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function attack(game: RiftboundTestEngine) {
  const target = game.ids("p1", guard, "board")[0];
  game.act("p1", { type: "move", cards: [target], destination: "battlefield:0" });
  return target;
}
describe("Siren's Song movement history", () => {
  it("requires a moved enemy unit and recalls it without changing its exhaustion", () => {
    const game = setup(),
      target = attack(game);
    fund(game, song, "p2");
    const before = game.state;
    for (const id of [
      game.ids("p1", guard, "board")[1],
      game.id("p2", mech),
      game.id("p1", runes.order, "board"),
      "battlefield:0",
    ])
      expect(
        game.attempt("p2", {
          type: "play",
          card: game.id("p2", song),
          targets: [[id]],
          destinations: ["p1:base"],
        }).ok,
      ).toBe(false);
    expect(game.state).toEqual(before);
    const action = {
      type: "play" as const,
      card: game.id("p2", song),
      targets: [[target]],
      destinations: ["p1:base" as const],
    };
    expect([...suggestedActions(game.state, "p2")]).toContainEqual(expect.objectContaining(action));
    game.act("p2", action);
    game.resolveChain();
    expect(game.state.cards[target]).toMatchObject({
      location: "p1:base",
      ready: false,
      movesThisTurn: 2,
    });
    expect(game.state.cards[game.id("p2", song)].zone).toBe("trash");
  });
  it("movement on a previous turn does not qualify", () => {
    const game = setup(true),
      target = game.ids("p1", guard, "board")[0];
    game.act("p1", { type: "move", cards: [target], destination: "p1:base" });
    expect(game.state.cards[target].movesThisTurn).toBe(1);
    game.act("p1", { type: "endTurn" });
    fund(game, song, "p2");
    expect(
      game.attempt("p2", {
        type: "play",
        card: game.id("p2", song),
        targets: [[target]],
        destinations: ["battlefield:0"],
      }).ok,
    ).toBe(false);
  });
  it("effect movement to base qualifies even though the target is no longer at a battlefield", () => {
    const game = setup(true),
      target = game.ids("p1", guard, "board")[0];
    fund(game, consult, "p1");
    game.act("p1", { type: "play", card: game.id("p1", consult) });
    fund(game, flash, "p1");
    game.act("p1", { type: "play", card: game.id("p1", flash), targets: [[target]] });
    game.pass();
    game.pass();
    expect(game.state.cards[target]).toMatchObject({ location: "p1:base", movesThisTurn: 1 });
    fund(game, song, "p2");
    game.act("p2", {
      type: "play",
      card: game.id("p2", song),
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.state.cards[target]).toMatchObject({
      location: "battlefield:0",
      ready: true,
      movesThisTurn: 2,
    });
  });
  it("a selected unit returned to hand in response is not moved", () => {
    const game = setup(),
      target = attack(game);
    fund(game, song, "p2");
    game.act("p2", {
      type: "play",
      card: game.id("p2", song),
      targets: [[target]],
      destinations: ["battlefield:1"],
    });
    fund(game, retreat, "p1");
    game.act("p1", { type: "play", card: game.id("p1", retreat), targets: [[target]] });
    game.resolveChain();
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === target)).toHaveLength(
      1,
    );
  });
});
