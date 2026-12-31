import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  findSuggestedAction,
} from "../../../../engine/src/index.ts";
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
const blitz = "ogn-067-298";
function enterBlitz(
  game: RiftboundTestEngine,
  location: "battlefield:0" | "p1:base" = "battlefield:0",
) {
  fund(game, blitz);
  const id = game.id("p1", blitz, "hand");
  game.playerOne.play(id, { location });
  return id;
}
function basic(hand: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [blitz, ...hand],
        board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
      },
      p2: {
        board: [
          { cardId: "ogn-049-298", location: "battlefield:1", ready: false, damage: 2, buff: 1 },
        ],
      },
    },
    fields,
  );
}
function choose(game: RiftboundTestEngine, id: string) {
  game.playerOne.chooseTargets([[id]]);
}
describe("Blitzcrank Impassive", () => {
  it("must be assigned combat damage before a non-Tank ally", () => {
    const attacker = "ogn-088-298";
    const ally = "ogn-044-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: attacker }] },
        p2: {
          board: [
            { cardId: blitz, location: "battlefield:0" },
            { cardId: ally, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.move([game.id("p1", attacker, "board")], "battlefield:0");
    for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    const tank = game.id("p2", blitz, "board");
    const other = game.id("p2", ally, "board");
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    game.playerOne.assignDamage([tank, other]);
    expect(game.state.showdown?.assignments.p1?.[tank]).toBeGreaterThan(0);
  });
  it("moves the chosen enemy to its current battlefield without requiring Ganking or readiness", () => {
    const game = basic(),
      enemy = game.id("p2", "ogn-049-298"),
      version = game.state.cards[enemy].version;
    const source = enterBlitz(game);
    expect(game.state.cards[source].ready).toBe(false);
    expect(keyword(game.state, game.state.cards[source], "tank")).toBe(1);
    expect(game.state.cards[enemy].location).toBe("battlefield:1");
    choose(game, enemy);
    expect(game.state.cards[enemy].location).toBe("battlefield:1");
    settle(game);
    expect(game.state.cards[enemy]).toMatchObject({
      location: "battlefield:0",
      version,
      ready: false,
      damage: 2,
      buff: 1,
      movesThisTurn: 1,
    });
    expect(game.state.events.filter((e) => e.type === "moved")).toEqual([
      expect.objectContaining({
        card: enemy,
        player: "p2",
        actor: "p1",
        origin: "battlefield:1",
        location: "battlefield:0",
      }),
    ]);
    expect(game.state.showdown).toMatchObject({
      attacker: "p2",
      location: "battlefield:0",
      combat: true,
    });
  });
  it("can pull an enemy out of base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [blitz],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-049-298" }] },
      },
      fields,
    );
    enterBlitz(game);
    choose(game, game.id("p2", "ogn-049-298"));
    settle(game);
    expect(game.state.cards[game.id("p2", "ogn-049-298")]).toMatchObject({
      location: "battlefield:0",
      ready: true,
    });
  });
  it("only triggers for battlefield entry and does not grant extra play locations", () => {
    const game = basic();
    fund(game, blitz);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", blitz, "hand"),
      location: "battlefield:1",
    });
    enterBlitz(game, "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p2", "ogn-049-298")].location).toBe("battlefield:1");
  });
  it("allows declining the trigger and rejects friendly and non-unit targets", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [blitz],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: {
          board: [{ cardId: "ogn-049-298" }, { cardId: "ogn-081-298" }, { cardId: runeIds.mind }],
        },
      },
      fields,
    );
    const source = enterBlitz(game);
    for (const id of [source, game.id("p2", "ogn-081-298"), game.id("p2", runeIds.mind)])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
  });
  it("does not create a chain when no enemy units can be chosen", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [blitz],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    enterBlitz(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("charges Deflect when the play trigger is finalized", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [blitz],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    enterBlitz(game);
    const enemy = game.id("p2", "ogn-013-298");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    game.power("p1", runeIds.order, 1);
    choose(game, enemy);
    settle(game);
    expect(game.state.players.p1.power.order).toBe(0);
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
  });
  it.each(["source", "target"])(
    "does nothing if the %s leaves the board before resolution",
    (which) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [blitz, "ogn-104-298"],
            board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
          },
          p2: {
            hand: ["ogn-104-298"],
            board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:1" }],
          },
        },
        fields,
      );
      const source = enterBlitz(game),
        enemy = game.id("p2", "ogn-049-298");
      choose(game, enemy);
      if (which === "target") game.pass();
      play(
        game,
        "ogn-104-298",
        [[which === "source" ? source : enemy]],
        which === "source" ? "p1" : "p2",
      );
      settle(game);
      expect(game.state.cards[which === "source" ? source : enemy].zone).toBe("hand");
      expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
    },
  );
  it("recalls the enemy if Blitzcrank moves to a base it cannot enter", () => {
    const game = basic(["ogs-011-024"]),
      enemy = game.id("p2", "ogn-049-298");
    const before = game.state.cards[enemy],
      source = enterBlitz(game);
    choose(game, enemy);
    play(game, "ogs-011-024", [[source]]);
    settle(game);
    expect(game.state.cards[source].location).toBe("p1:base");
    expect(game.state.cards[enemy]).toMatchObject({
      location: "p2:base",
      version: before.version,
      ready: before.ready,
      damage: before.damage,
      buff: before.buff,
      movesThisTurn: 0,
    });
    expect(game.state.events.filter((e) => e.type === "recalled")).toEqual([
      expect.objectContaining({ card: enemy, location: "p2:base" }),
    ]);
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      source,
    ]);
  });
  it("uses the new battlefield when Hidden Tideturner moves Blitzcrank in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [blitz, "ogn-199-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const tide = game.id("p1", "ogn-199-298", "hand");
    game.power("p1", runeIds.chaos, 1);
    game.playerOne.hide(tide, "battlefield:1");
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    const source = enterBlitz(game),
      enemy = game.id("p2", "ogn-088-298");
    choose(game, enemy);
    game.playerOne.play(tide);
    choose(game, source);
    settle(game);
    expect(game.state.cards[source].location).toBe("battlefield:1");
    expect(game.state.cards[enemy].location).toBe("battlefield:1");
    expect(game.state.cards[tide].location).toBe("battlefield:0");
  });
  it.each(["p1", "p2"] as const)(
    "returns to owner %s after holding, without losing the earned point",
    (owner) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: blitz, owner, location: "battlefield:0", buff: 1 }] } },
        fields,
      );
      const source = game.id("p1", blitz);
      game.playerOne.endTurn();
      settle(game);
      game.playerTwo.endTurn();
      expect(game.state.players.p1.points).toBe(1);
      expect(game.state.cards[source].zone).toBe("board");
      settle(game);
      expect(game.state.cards[source]).toMatchObject({
        zone: "hand",
        owner,
        controller: owner,
        buff: 0,
      });
      expect(game.state.players[owner].hand).toContain(source);
      expect(game.state.battlefields[0].controller).toBeUndefined();
    },
  );
  it("offers valid target suggestions and resumes a serialized play trigger", () => {
    const game = basic(),
      enemy = game.id("p2", "ogn-049-298");
    enterBlitz(game);
    const action = findSuggestedAction(
      game.state,
      "p1",
      (a) => a.type === "chooseTargets" && a.targets[0]?.includes(enemy),
    );
    if (!action) throw new Error("Expected target suggestion");
    const snapshot = JSON.parse(JSON.stringify(game.state));
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(applyAction(snapshot, "p1", action)))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    settle(game);
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
  });
});
