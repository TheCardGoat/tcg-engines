import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}

describe("Disintegrate", () => {
  it("Disintegrate draws from a separate chain item after its target actually dies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0", damage: 1 }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    const spell = game.id("p1", "ogn-005-298");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    game.pass();
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.events.find((e) => e.type === "killed" && e.card === victim)).toMatchObject({
      actor: "p1",
      source: spell,
      spell: true,
    });
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("a later spell's kill does not give a nonlethal Disintegrate a draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298", "ogn-229-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-049-298");
    play(game, "ogn-005-298", [[victim]]);
    settle(game);
    expect(game.state.cards[victim]).toMatchObject({ zone: "board", damage: 3 });
    play(game, "ogn-229-298", [[victim]]);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(0);
  });
  it("a replacement death prevents both Disintegrate's draw and Phoenix's trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298"], trash: ["ogn-037-298"], board: resources() },
        p2: {
          hand: ["ogs-020-024"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 }],
        },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    play(game, "ogs-020-024", [[victim]], "p2");
    settle(game);
    expect(game.state.cards[victim]).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "killed")).toHaveLength(0);
  });
  it("a unit returned in reaction produces no Disintegrate draw or kill trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-005-298"], trash: ["ogn-037-298"], board: resources() },
        p2: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 }],
        },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-005-298", [[victim]]);
    game.pass();
    play(game, "ogn-104-298", [[victim]], "p2");
    settle(game);
    expect(game.state.cards[victim].zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(0);
  });
});
