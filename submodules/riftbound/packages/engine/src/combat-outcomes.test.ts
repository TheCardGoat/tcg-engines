import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, findSuggestedAction } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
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

const trynd = "ogn-034-298",
  symbol = "ogn-227-298";
function attack(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  game.pass();
  game.pass();
}
function damage(game: RiftboundTestEngine) {
  for (let i = 0; i < 2; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
  }
}
describe("Tryndamere combat excess", () => {
  it.each([
    ["ogn-274-298", 0, 5, 2],
    ["ogn-219-298", 0, 4, 1],
    ["ogn-219-298", 1, 5, 2],
  ] as const)(
    "uses current lethal requirement for %s with %i marked damage",
    (cardId, marked, excess, points) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: trynd }] },
          p2: { board: [{ cardId, damage: marked, location: "battlefield:0" }] },
        },
        fields,
      );
      const attacker = game.id("p1", trynd),
        defender = game.id("p2", cardId);
      attack(game, [attacker]);
      const snapshot = game.state;
      const action = { type: "assignDamage" as const, order: [defender] };
      game.playerOne.expectFailure({ type: "assignDamage", order: [] });
      game.act("p1", action);
      expect(
        JSON.parse(JSON.stringify(applyAction(JSON.parse(JSON.stringify(snapshot)), "p1", action))),
      ).toEqual(JSON.parse(JSON.stringify({ ok: true, state: game.state })));
      expect(game.state.showdown?.excessDamage?.p1).toBe(excess);
      damage(game);
      const hits = game.state.events.filter((event) => event.type === "combatDamage");
      expect(hits.length).toBeGreaterThan(1);
      expect(hits[0]!.damageBatch).toBeGreaterThan(0);
      expect(new Set(hits.map((event) => event.damageBatch)).size).toBe(1);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.points).toBe(points);
      expect(game.card(defender).zone).toBe(cardId === "ogn-274-298" ? "removed" : "trash");
      expect(game.card(attacker).damage).toBe(0);
      expect(game.state.showdown).toBeUndefined();
    },
  );
  it("sums all attacking units but only excess beyond the entire defending army counts", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: trynd }, { cardId: "ogn-219-298" }] },
        p2: {
          board: [
            { cardId: "ogn-274-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    attack(game, [game.id("p1", trynd), game.id("p1", "ogn-219-298")]);
    const defenders = game.state.prompt;
    if (defenders?.type !== "damage") throw new Error("Expected damage");
    game.playerOne.assignDamage(defenders.targets);
    expect(game.state.showdown?.excessDamage?.p1).toBe(5);
    game.playerTwo.assignDamage([game.id("p1", "ogn-219-298"), game.id("p1", trynd)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(2);
  });
  it("does not trigger for an empty battlefield or a defending Tryndamere", () => {
    const empty = new RiftboundTestEngine({ p1: { board: [{ cardId: trynd }] } }, fields);
    attack(empty, [empty.id("p1", trynd)]);
    expect(empty.playerOne.state.points).toBe(1);
    expect(empty.state.chain).toHaveLength(0);
    const defense = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-274-298" }] },
        p2: { board: [{ cardId: trynd, location: "battlefield:0" }] },
      },
      fields,
    );
    attack(defense, [defense.id("p1", "ogn-274-298")]);
    damage(defense);
    defense.settle({ triggerOrder: "listed" });
    expect(defense.playerTwo.state.points).toBe(0);
  });
  it("does not award points when Tryndamere dies while allies conquer", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: trynd }, { cardId: "ogn-088-298" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const id = game.id("p1", trynd);
    attack(game, [id, game.id("p1", "ogn-088-298")]);
    damage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
    expect(game.playerOne.state.points).toBe(1);
  });
  it("awards a separate point for each surviving Tryndamere", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: trynd }, { cardId: trynd }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    attack(game, game.ids("p1", trynd));
    damage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(3);
  });
  it("can gain the final point after the battlefield conquer substitutes a draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { points: 7, board: [{ cardId: trynd }] },
        p2: { board: [{ cardId: "ogn-274-298", location: "battlefield:0" }] },
      },
      fields,
    );
    attack(game, [game.id("p1", trynd)]);
    damage(game);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerOne.state.points).toBe(7);
    expect(game.state.winner).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });
  it("keeps the earned trigger after its source returns to hand", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-104-298"], board: [...runeBoard(12), { cardId: trynd }] },
        p2: { board: [{ cardId: "ogn-274-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const id = game.id("p1", trynd);
    attack(game, [id]);
    damage(game);
    expect(game.state.chain).toHaveLength(1);
    play(game, "ogn-104-298", [[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.points).toBe(2);
  });
});
describe("Symbol of the Solari combat recall", () => {
  function tied(symbolOwner: PlayerId = "p1", extraSymbol = false, battlefield = fields[0]) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-022-298"],
          board: [
            ...runeBoard(12),
            ...(symbolOwner === "p1"
              ? [{ cardId: symbol }, ...(extraSymbol ? [{ cardId: symbol }] : [])]
              : []),
            { cardId: "ogn-044-298", owner: "p2", buff: 1 },
            { cardId: "ogn-219-298", location: "battlefield:1", damage: 1 },
          ],
        },
        p2: {
          board: [
            ...(symbolOwner === "p2" ? [{ cardId: symbol }] : []),
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      [battlefield, fields[1]],
    );
    play(game, "ogn-050-298", [[game.id("p2", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    return game;
  }
  it("recalls both sides only at the tied battlefield, preserves statuses, and heals all units", () => {
    const game = tied(),
      attacker = game.id("p1", "ogn-044-298"),
      defender = game.id("p2", "ogn-049-298");
    const version = game.card(attacker).version;
    attack(game, [attacker]);
    damage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker)).toMatchObject({
      location: "p1:base",
      owner: "p2",
      ready: false,
      buff: 1,
      version,
      movesThisTurn: 1,
    });
    expect(game.card(defender)).toMatchObject({
      location: "p2:base",
      stunned: true,
      ready: true,
      damage: 0,
    });
    expect(game.card(game.id("p1", "ogn-219-298", "board"))).toMatchObject({
      location: "battlefield:1",
      damage: 0,
    });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.playerOne.state.points).toBe(0);
    expect(
      game.state.events
        .filter((e) => e.type === "recalled")
        .map((e) => e.card)
        .sort(),
    ).toEqual([attacker, defender].sort());
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(1);
  });
  it("a defending Symbol does not change the normal attacker-only recall", () => {
    const game = tied("p2"),
      attacker = game.id("p1", "ogn-044-298"),
      defender = game.id("p2", "ogn-049-298");
    attack(game, [attacker]);
    damage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker).location).toBe("p1:base");
    expect(game.card(defender).location).toBe("battlefield:0");
    expect(game.state.battlefields[0].controller).toBe("p2");
  });
  it("checks that Symbol is still on the board when the tie occurs", () => {
    const game = tied(),
      attacker = game.id("p1", "ogn-044-298"),
      defender = game.id("p2", "ogn-049-298");
    play(game, "ogn-022-298");
    game.settle({ triggerOrder: "listed" });
    attack(game, [attacker]);
    damage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", symbol, "trash")).zone).toBe("trash");
    expect(game.card(defender).location).toBe("battlefield:0");
  });
  it.each([false, true])(
    "does not recall surviving defenders when attackers die (mutual deaths: %s)",
    (mutual) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: symbol }, { cardId: mutual ? "ogn-219-298" : "ogn-044-298" }] },
          p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
        },
        fields,
      );
      attack(game, [game.id("p1", mutual ? "ogn-219-298" : "ogn-044-298")]);
      damage(game);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.events.filter((e) => e.type === "recalled")).toHaveLength(0);
      expect(game.card(game.id("p2", "ogn-219-298")).zone).toBe(mutual ? "trash" : "board");
    },
  );
  it("multiple Symbols recall once and bypass Vilemaw's movement restriction", () => {
    const game = tied("p1", true, "ogn-295-298"),
      attacker = game.id("p1", "ogn-044-298");
    attack(game, [attacker]);
    damage(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((e) => e.type === "recalled")).toHaveLength(2);
    expect(game.card(attacker).location).toBe("p1:base");
  });
  it("resumes the tie from a serialized defender assignment with a legal suggestion", () => {
    const game = tied();
    attack(game, [game.id("p1", "ogn-044-298")]);
    const first = game.state.prompt;
    if (first?.type !== "damage") throw new Error("Expected damage");
    game.playerOne.assignDamage(first.targets);
    const snapshot = game.state,
      action = findSuggestedAction(snapshot, "p2", (a) => a.type === "assignDamage");
    if (!action) throw new Error("Expected assignment suggestion");
    game.act("p2", action);
    expect(
      JSON.parse(JSON.stringify(applyAction(JSON.parse(JSON.stringify(snapshot)), "p2", action))),
    ).toEqual(JSON.parse(JSON.stringify({ ok: true, state: game.state })));
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
});
