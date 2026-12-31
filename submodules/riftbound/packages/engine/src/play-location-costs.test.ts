import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const roost = "ven-157-166",
  breach = "ven-066-166",
  drake = "ogn-131-298",
  elder = "unl-118-219",
  grim = "sfd-015-221",
  rockfall = "sfd-216-221",
  guard = "ogn-219-298",
  help = "sfd-111-221",
  takeover = "sfd-202-221",
  flash = "ogs-011-024",
  wall = "ogn-064-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, fields = ["ogn-297-298", roost]) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 14 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [breach, drake], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt?.type === "targets" && state.prompt.trigger.source.cardId === elder)
      game.act(state.prompt.player, {
        type: "chooseTargets",
        targets: (state.prompt.trigger.ability.targets ?? []).map(() => []),
      });
    else if (state.prompt || !state.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function close(game: RiftboundTestEngine) {
  settle(game);
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    game.pass();
    settle(game);
  }
  expect(game.state.showdown).toBeUndefined();
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1", discount = 0) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, Math.max(0, cost.energy - discount));
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
  settle(game);
}
function blink(game: RiftboundTestEngine, target: string) {
  cast(game, breach, [[target]]);
  expect(game.state.prompt?.type).toBe("finalizePlay");
}
function revive(
  game: RiftboundTestEngine,
  card: string,
  location: Location,
  paid = true,
  player: PlayerId = "p1",
) {
  game.act(player, {
    type: "play",
    card,
    location,
    ...(paid ? { dragonRoost: ["battlefield:1"] as const } : {}),
  });
  settle(game);
}
// Vendetta FAQ #26–27 and #30; Core 355.17, 356.1.b, and 358.3.
// Mandatory positive requirements compete; prohibitions and base ownership remain binding.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Dragon Roost's additional location cost", () => {
  it.each(["p1", "p2"] as const)(
    "%s can pay two Power of any domain to play a Dragon at an uncontrolled Roost",
    (player) => {
      const game = setup({ hand: [drake] }, { hand: [drake] });
      if (player === "p2") game.act("p1", { type: "endTurn" });
      fund(game, drake, player);
      game.power(player, runes.order, 2);
      const card = game.id(player, drake, "hand"),
        action = {
          type: "play" as const,
          card,
          location: "battlefield:1" as const,
          dragonRoost: ["battlefield:1"] as const,
        };
      expect(game.state.battlefields[1].controller).toBeUndefined();
      expect([...suggestedActions(game.state, player)]).toContainEqual(
        expect.objectContaining({ ...action, dragonRoost: "battlefield:1" }),
      );
      game.act(player, action);
      expect(game.state.cards[card]).toMatchObject({
        zone: "board",
        location: "battlefield:1",
        ready: false,
      });
      expect(game.state.players[player]).toMatchObject({ energy: 0, power: { order: 0 } });
    },
  );
  it("choosing the Roost cost requires its battlefield and does not make base another option", () => {
    const game = setup({ hand: [drake] });
    fund(game, drake);
    game.power("p1", runes.order, 2);
    const before = game.state,
      card = game.id("p1", drake, "hand");
    expect(
      game.attempt("p1", {
        type: "play",
        card,
        location: "p1:base",
        dragonRoost: ["battlefield:1"] as const,
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "play", card });
    expect(game.state.cards[card].location).toBe("p1:base");
    expect(game.state.players.p1.power.order).toBe(2);
  });
  it("an unpaid or unaffordable Roost cost cannot grant entry", () => {
    const game = setup({ hand: [drake] });
    fund(game, drake);
    const before = game.state,
      card = game.id("p1", drake, "hand");
    for (const dragonRoost of [undefined, ["battlefield:1"] as const]) {
      expect(
        game.attempt("p1", { type: "play", card, location: "battlefield:1", dragonRoost }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
  });
  it("Roost grants a location without granting Reaction timing on a closed chain", () => {
    const stupefy = "ogn-095-298",
      game = setup({ hand: [drake, stupefy], board: [{ cardId: guard }] }),
      target = game.id("p1", guard, "board");
    fund(game, stupefy);
    game.act("p1", { type: "play", card: game.id("p1", stupefy, "hand"), targets: [[target]] });
    fund(game, drake);
    game.power("p1", runes.order, 2);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", drake, "hand"),
        location: "battlefield:1",
        dragonRoost: ["battlefield:1"] as const,
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it.each(["nonDragon", "duplicate", "unknown"])(
    "rejects %s battlefield-cost selections atomically",
    (invalid) => {
      const game = setup({ hand: [drake, guard] });
      fund(game, drake);
      game.power("p1", runes.order, 4);
      const card = game.id("p1", invalid === "nonDragon" ? guard : drake, "hand"),
        dragonRoost =
          invalid === "duplicate"
            ? (["battlefield:1", "battlefield:1"] as const)
            : invalid === "unknown"
              ? (["battlefield:0"] as const)
              : (["battlefield:1"] as const),
        before = game.state;
      expect(
        game.attempt("p1", { type: "play", card, location: "battlefield:1", dragonRoost }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    },
  );
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "two paid Roosts create competing requirements and allow %s",
    (location) => {
      const game = setup({ hand: [drake] }, {}, [roost, roost]);
      fund(game, drake);
      game.power("p1", runes.order, 4);
      const card = game.id("p1", drake, "hand");
      game.act("p1", {
        type: "play",
        card,
        location,
        dragonRoost: ["battlefield:0", "battlefield:1"],
      });
      expect(game.state.cards[card].location).toBe(location);
      expect(game.state.players.p1.power.order).toBe(0);
    },
  );
  it("Ezreal discounts the optional Power component without discounting the Dragon's base Energy", () => {
    const game = setup({ hand: [drake], board: [{ cardId: "sfd-149-221" }] });
    fund(game, drake);
    game.power("p1", runes.order);
    const action = {
      type: "play" as const,
      card: game.id("p1", drake, "hand"),
      location: "battlefield:1" as const,
      dragonRoost: ["battlefield:1"] as const,
      optionalCostPower: [1],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ ...action, dragonRoost: "battlefield:1" }),
    );
    game.act("p1", action);
    expect(game.state.players.p1).toMatchObject({ energy: 0, power: { order: 0 } });
  });
  it.each([false, true])(
    "the FAQ's Grimwyrm cannot use Roost without conquering it, even after conquering elsewhere=%s",
    (elsewhere) => {
      const game = setup({ hand: [grim], board: [{ cardId: guard }] }),
        source = game.id("p1", guard, "board");
      if (elsewhere) {
        game.act("p1", { type: "move", cards: [source], destination: "battlefield:0" });
        close(game);
      }
      fund(game, grim);
      game.power("p1", runes.order, 2);
      const before = game.state,
        card = game.id("p1", grim, "hand"),
        action = {
          type: "play" as const,
          card,
          location: "battlefield:1" as const,
          dragonRoost: ["battlefield:1"] as const,
        };
      expect(game.attempt("p1", action).ok).toBe(false);
      expect(game.state).toEqual(before);
      expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
        expect.objectContaining({ ...action, dragonRoost: "battlefield:1" }),
      );
      if (elsewhere) {
        game.act("p1", { type: "play", card, location: "battlefield:0" });
        expect(game.state.players.p1.power.order).toBe(2);
      }
    },
  );
  it("conquering only Rockfall Path leaves Grimwyrm with no legal play, including a paid Roost", () => {
    const game = setup({ hand: [grim], board: [{ cardId: guard }] }, {}, [rockfall, roost]);
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", guard, "board")],
      destination: "battlefield:0",
    });
    close(game);
    fund(game, grim);
    game.power("p1", runes.order, 2);
    const card = game.id("p1", grim, "hand"),
      before = game.state;
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const)
      expect(
        game.attempt("p1", {
          type: "play",
          card,
          location,
          dragonRoost: ["battlefield:1"] as const,
        }).ok,
      ).toBe(false);
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p1")].filter(
        (action) => action.type === "play" && action.card === card,
      ),
    ).toEqual([]);
  });
  it("Warden prohibits Roost entry without forcing its optional cost on an ordinary base play", () => {
    const game = setup(
      { hand: [drake] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:0" }] },
    );
    fund(game, drake);
    game.power("p1", runes.order, 2);
    const card = game.id("p1", drake, "hand"),
      before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card,
        location: "battlefield:1",
        dragonRoost: ["battlefield:1"] as const,
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "play", card });
    expect(game.state.cards[card].location).toBe("p1:base");
    expect(game.state.players.p1.power.order).toBe(2);
  });
});
describe("Temporal Breach and mandatory locations", () => {
  it.each(["p1:base", "battlefield:1"] as const)(
    "the FAQ's Elder Dragon can choose %s after paying the Roost cost",
    (location) => {
      const game = setup({ hand: [breach], board: [{ cardId: elder, buff: 1, damage: 2 }] }),
        card = game.id("p1", elder, "board");
      blink(game, card);
      expect(game.state.prompt).toMatchObject({
        pending: { location: "p1:base", ignoreCost: "base" },
      });
      game.power("p1", runes.order, 2);
      const action = {
        type: "play" as const,
        card,
        location,
        dragonRoost: ["battlefield:1"] as const,
      };
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining({ ...action, dragonRoost: "battlefield:1" }),
      );
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      game.act("p1", action);
      expect(restored.ok).toBe(true);
      if (restored.ok)
        expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
      settle(game);
      expect(game.state.cards[card]).toMatchObject({
        zone: "board",
        location,
        ready: false,
        buff: 0,
        damage: 0,
      });
      expect(game.state.players.p1).toMatchObject({ energy: 0, power: { mind: 0, order: 0 } });
    },
  );
  it("without choosing Roost, Breach requires the unit's original location", () => {
    const game = setup({ hand: [breach], board: [{ cardId: elder }] }),
      card = game.id("p1", elder, "board");
    blink(game, card);
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card, location: "battlefield:1" }).ok).toBe(false);
    expect(game.state).toEqual(before);
    revive(game, card, "p1:base", false);
    expect(game.state.cards[card].location).toBe("p1:base");
  });
  it("the FAQ's Hostile Takeover, move to base, and Breach leave the enemy-owned unit banished", () => {
    const game = setup(
        { hand: [takeover, breach] },
        { board: [{ cardId: guard, location: "battlefield:0" }] },
      ),
      card = game.id("p2", guard, "board");
    cast(game, takeover, [[card]]);
    close(game);
    expect(game.state.cards[card]).toMatchObject({ controller: "p1", owner: "p2", ready: true });
    game.act("p1", { type: "move", cards: [card], destination: "p1:base" });
    blink(game, card);
    expect(game.state.prompt).toMatchObject({
      player: "p2",
      pending: { location: "p1:base", original: { zone: "banished" } },
    });
    const before = game.state;
    for (const location of ["p1:base", "p2:base", "battlefield:0"] as const)
      expect(game.attempt("p2", { type: "play", card, location }).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p2")].filter(
        (action) => action.type === "play" && action.card === card,
      ),
    ).toEqual([]);
    const action = { type: "cancelPlay" as const },
      restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
    game.act("p2", action);
    expect(restored.ok).toBe(true);
    if (restored.ok)
      expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.state.cards[card]).toMatchObject({
      zone: "banished",
      controller: "p2",
      owner: "p2",
    });
  });
  it("base-cost waiver retains Cruel Patron's mandatory sacrifice", () => {
    const patron = "ogn-208-298",
      game = setup({ hand: [breach], board: [{ cardId: patron }, { cardId: guard }] }),
      card = game.id("p1", patron, "board"),
      sacrifice = game.id("p1", guard, "board");
    blink(game, card);
    expect(game.attempt("p1", { type: "play", card }).ok).toBe(false);
    game.act("p1", { type: "play", card, costs: [[sacrifice]] });
    settle(game);
    expect(game.state.cards[sacrifice].zone).toBe("trash");
    expect(game.state.cards[card]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("an enemy-owned unit at a battlefield must be replayed by its owner there and cannot be declined", () => {
    const game = setup({
        hand: [breach],
        board: [{ cardId: guard, owner: "p2", location: "battlefield:0" }],
      }),
      card = game.id("p1", guard, "board");
    blink(game, card);
    expect(game.state.prompt).toMatchObject({
      player: "p2",
      pending: { location: "battlefield:0" },
    });
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card, location: "battlefield:0" }).ok).toBe(false);
    expect(game.attempt("p2", { type: "cancelPlay" }).ok).toBe(false);
    expect(game.state).toEqual(before);
    revive(game, card, "battlefield:0", false, "p2");
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      owner: "p2",
      controller: "p2",
      location: "battlefield:0",
      ready: false,
    });
    expect(game.state.players.p2.energy).toBe(0);
  });
  it.each([false, true])(
    "base-cost waiver retains optional Accelerate with accelerate=%s",
    (accelerate) => {
      const rear = "ogn-010-298",
        game = setup({ hand: [breach], board: [{ cardId: rear }] }),
        card = game.id("p1", rear, "board");
      blink(game, card);
      if (accelerate) {
        expect(game.attempt("p1", { type: "play", card, accelerate }).ok).toBe(false);
        game.energy("p1", 1);
        game.power("p1", runes.fury);
      }
      game.act("p1", { type: "play", card, accelerate });
      settle(game);
      expect(game.state.cards[card]).toMatchObject({ zone: "board", ready: accelerate });
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("a token is banished and ceases to exist instead of being replayed", () => {
    const token = "ven-t04",
      game = setup({ hand: [breach], board: [{ cardId: token }] }),
      card = game.id("p1", token, "board");
    cast(game, breach, [[card]]);
    expect(game.state.cards[card].zone).toBe("removed");
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("countering Breach prevents both banishment and the resulting unit play", () => {
    const game = setup({ hand: [breach], board: [{ cardId: guard }] }, { hand: [wall] }),
      card = game.id("p1", guard, "board");
    if (game.state.priority !== "p1") game.pass();
    fund(game, breach);
    game.act("p1", { type: "play", card: game.id("p1", breach, "hand"), targets: [[card]] });
    cast(game, wall, [[game.id("p1", breach, "chain")]], "p2");
    expect(game.state.cards[card].zone).toBe("board");
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("Hidden Breach mistargets a unit moved away from its battlefield in response", () => {
    const game = setup({
        hand: [breach, flash],
        board: [{ cardId: guard, location: "battlefield:0" }],
      }),
      spell = game.id("p1", breach, "hand"),
      card = game.id("p1", guard, "board");
    game.power("p1", runes.order);
    game.act("p1", { type: "hide", card: spell, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    game.act("p1", { type: "play", card: spell, targets: [[card]] });
    cast(game, flash, [[card]]);
    expect(game.state.cards[card]).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
});
describe("compatible and conflicting external play requirements", () => {
  it("Here to Help from hand plus Roost requires the location satisfying both requirements", () => {
    const game = setup({
        hand: [help, drake],
        board: [
          { cardId: guard, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:1" },
        ],
      }),
      card = game.id("p1", drake, "hand");
    cast(game, help);
    game.act("p1", { type: "chooseCards", cards: [card] });
    settle(game);
    fund(game, drake, "p1", 3);
    game.power("p1", runes.order, 2);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card,
        location: "battlefield:0",
        dragonRoost: ["battlefield:1"] as const,
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    revive(game, card, "battlefield:1");
    expect(game.state.cards[card].location).toBe("battlefield:1");
  });
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "Hidden Here to Help plus Roost permits the competing mandatory set at %s",
    (location) => {
      const game = setup({
          hand: [help, drake],
          board: [
            { cardId: guard, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:1" },
          ],
        }),
        spell = game.id("p1", help, "hand"),
        card = game.id("p1", drake, "hand");
      game.power("p1", runes.order);
      game.act("p1", { type: "hide", card: spell, location: "battlefield:0" });
      game.act("p1", { type: "endTurn" });
      game.act("p2", { type: "endTurn" });
      game.act("p1", { type: "play", card: spell });
      settle(game);
      game.act("p1", { type: "chooseCards", cards: [card] });
      settle(game);
      fund(game, drake, "p1", 3);
      game.power("p1", runes.order, 2);
      revive(game, card, location);
      expect(game.state.cards[card].location).toBe(location);
    },
  );
  it("an any-and-all-cost waiver retains the Roost choice without spending Power", () => {
    const skewer = "unl-139-219",
      game = setup({ hand: [skewer] }, { hand: [drake] }),
      card = game.id("p2", drake, "hand");
    cast(game, skewer, [["battlefield:0"] as const]);
    game.act("p1", { type: "chooseCards", cards: [card] });
    settle(game);
    expect(game.state.prompt).toMatchObject({ player: "p2", pending: { ignoreCost: "all" } });
    revive(game, card, "battlefield:1", true, "p2");
    expect(game.state.cards[card]).toMatchObject({ zone: "board", location: "battlefield:1" });
    expect(game.state.players.p2.power).toEqual({});
  });
});
