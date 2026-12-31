import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const gravity = "rad-062-167",
  angler = "rad-113-167",
  hunker = "rad-034-167",
  charm = "ogn-043-298",
  flash = "ogs-011-024",
  unit = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  location?: Location,
  destinations?: Location[],
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, {
    type: "play",
    card: game.id(player, cardId, "hand"),
    targets,
    location,
    destinations,
  });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  location?: Location,
  destinations?: Location[],
) {
  start(game, cardId, targets, player, location, destinations);
  settle(game);
}
function pull(game: RiftboundTestEngine) {
  game.act("p1", {
    type: "activate",
    card: game.id("p1", angler, "board"),
    ability: 0,
    targets: [["p2"]],
  });
  settle(game);
}
function payMove(game: RiftboundTestEngine, player: PlayerId, amount = 1) {
  game.energy(player, amount);
  game.power(player, runes.order, amount);
  game.act(player, { type: "payEffect", pay: true });
  settle(game);
}

// Core 204.4, 830; latest FAQ overrides older responsibility numbering.
// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Deploy and Gravity Field", () => {
  it.each(["open", "friendly", "enemy"] as const)(
    "Deploy permits the %s battlefield without contesting it",
    (occupancy) => {
      const game = setup(
        {
          hand: [gravity],
          board: occupancy === "friendly" ? [{ cardId: unit, location: "battlefield:0" }] : [],
        },
        { board: occupancy === "enemy" ? [{ cardId: unit, location: "battlefield:0" }] : [] },
      );
      cast(game, gravity, [], "p1", "battlefield:0");
      expect(game.state.cards[game.id("p1", gravity)]).toMatchObject({
        zone: "board",
        location: "battlefield:0",
        ready: true,
      });
      expect(game.state.battlefields[0].controller).toBe(
        occupancy === "open" ? undefined : occupancy === "friendly" ? "p1" : "p2",
      );
      expect(game.state.battlefields[0].contested).toBeUndefined();
      expect(game.state.showdown).toBeUndefined();
      expect(game.state.players.p1.points).toBe(0);
    },
  );
  it("Deploy rejects base and is offered at either battlefield by legal-action suggestions", () => {
    const game = setup({ hand: [gravity] });
    game.energy("p1", 5);
    game.power("p1", runes.mind);
    const before = game.state,
      id = game.id("p1", gravity);
    expect(game.attempt("p1", { type: "play", card: id, location: "p1:base" }).ok).toBe(false);
    expect(game.state).toEqual(before);
    const plays = [...suggestedActions(before, "p1")].filter(
      (a) => a.type === "play" && a.card === id,
    );
    expect(plays).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ location: "battlefield:0" }),
        expect.objectContaining({ location: "battlefield:1" }),
      ]),
    );
    expect(plays.some((a) => a.type === "play" && a.location === "p1:base")).toBe(false);
  });
  it("an opponent holding here triggers Deploy's kill, then Gravity Field draws through Deathknell", () => {
    const game = setup(
        { board: [{ cardId: gravity, location: "battlefield:0" }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      gear = game.id("p1", gravity, "board");
    game.act("p1", { type: "endTurn" });
    expect(game.state.cards[gear].zone).toBe("board");
    expect(game.state.chain.some((link) => link.source.id === gear)).toBe(true);
    settle(game);
    expect(game.state.cards[gear].zone).toBe("trash");
    expect(game.state.players.p1.deck).toHaveLength(19);
    expect(game.state.players.p2.points).toBe(1);
  });
  it("an opponent holding elsewhere and a friendly hold do not destroy Deploy gear", () => {
    const game = setup(
        {
          board: [
            { cardId: gravity, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      ),
      gear = game.id("p1", gravity, "board");
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(game.state.players.p1.points).toBe(1);
  });
});

describe("Applied movement costs", () => {
  it("Gravity Field in base has no battlefield to tax", () => {
    const game = setup(
        { hand: [charm] },
        { board: [{ cardId: gravity }, { cardId: unit, location: "battlefield:0" }] },
      ),
      enemy = game.id("p2", unit, "board");
    cast(game, charm, [[enemy]], "p1", undefined, ["p2:base"]);
    expect(game.state.cards[enemy].location).toBe("p2:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((e) => e.type === "movementCostPaid")).toBe(false);
  });
  it.each([1, 2, 3])(
    "Mageseeker Investigator charges only for units after the first in a %s-unit move",
    (count) => {
      const game = setup(
          { board: Array.from({ length: count }, () => ({ cardId: unit })) },
          { board: [{ cardId: "unl-163-219", location: "battlefield:0" }] },
        ),
        ids = game.ids("p1", unit, "board");
      if (count > 1) {
        const before = game.state;
        expect(
          game.attempt("p1", { type: "move", cards: ids, destination: "battlefield:0" }).ok,
        ).toBe(false);
        expect(game.state).toEqual(before);
        game.power("p1", runes.order, count - 1);
      }
      game.act("p1", { type: "move", cards: ids, destination: "battlefield:0" });
      expect(game.state.players.p1.power.order ?? 0).toBe(0);
      for (const id of ids) expect(game.state.cards[id].location).toBe("battlefield:0");
    },
  );
  it("Mageseeker and Gravity Field combine without charging per-unit Gravity costs", () => {
    const game = setup(
        { board: [{ cardId: unit }, { cardId: unit }, { cardId: unit }] },
        {
          board: [
            { cardId: "unl-163-219", location: "battlefield:0" },
            { cardId: gravity, location: "battlefield:0" },
          ],
        },
      ),
      ids = game.ids("p1", unit, "board");
    game.energy("p1", 1);
    game.power("p1", runes.order, 3);
    game.act("p1", { type: "move", cards: ids, destination: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.order ?? 0).toBe(0);
    settle(game);
    for (const id of ids) expect(game.state.cards[id].location).toBe("battlefield:0");
  });
  it.each([false, true])(
    "an Add ability funds an atomic Standard Move only after its own payment resolves: pay=%s",
    (pay) => {
      const game = setup(
          { board: [{ cardId: unit }, { cardId: "sfd-117-221" }] },
          { board: [{ cardId: gravity, location: "battlefield:0" }] },
        ),
        id = game.id("p1", unit, "board");
      game.energy("p1", 2);
      game.act("p1", { type: "activate", card: game.id("p1", "sfd-117-221", "board"), ability: 0 });
      expect(game.state.prompt?.type).toBe("payEnergy");
      game.act("p1", { type: "payEnergy", amount: pay ? 1 : 0 });
      settle(game);
      const before = game.state;
      const action = { type: "move" as const, cards: [id], destination: "battlefield:0" as const };
      expect(applyAction(JSON.parse(JSON.stringify(before)), "p1", action)).toEqual(
        applyAction(before, "p1", action),
      );
      expect(game.attempt("p1", action).ok).toBe(pay);
      if (!pay) expect(game.state).toEqual(before);
      else {
        game.act("p1", action);
        expect(game.state.cards[id].location).toBe("battlefield:0");
        expect(game.state.players.p1.energy).toBe(0);
        expect(game.state.players.p1.power.universal).toBe(0);
      }
    },
  );
  it("playing a unit at Gravity Field's battlefield is not movement and incurs no applied cost", () => {
    const game = setup(
        { hand: [unit], board: [{ cardId: unit, location: "battlefield:0" }] },
        { board: [{ cardId: gravity, location: "battlefield:0" }] },
      ),
      id = game.id("p1", unit, "hand");
    cast(game, unit, [], "p1", "battlefield:0");
    expect(game.state.cards[id].location).toBe("battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((e) => e.type === "movementCostPaid")).toBe(false);
  });
  it("Standard Move pays once for multiple units, without using the chain", () => {
    const game = setup(
        { board: [{ cardId: unit }, { cardId: unit }] },
        { board: [{ cardId: gravity, location: "battlefield:0" }] },
      ),
      ids = game.ids("p1", unit, "board");
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", { type: "move", cards: ids, destination: "battlefield:0" });
    expect(game.state.chain).toHaveLength(0);
    for (const id of ids)
      expect(game.state.cards[id]).toMatchObject({
        location: "battlefield:0",
        ready: false,
        movesThisTurn: 1,
      });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.order ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "movementCostPaid")).toHaveLength(1);
  });
  it("an unfunded Standard Move preserves exhaustion, resources, events, and serialized decisions", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: gravity, location: "battlefield:0" }] },
    );
    game.energy("p1", 1);
    const before = game.state;
    const action = {
      type: "move" as const,
      cards: [game.id("p1", unit)],
      destination: "battlefield:0" as const,
    };
    expect(applyAction(JSON.parse(JSON.stringify(before)), "p1", action)).toEqual(
      applyAction(before, "p1", action),
    );
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("an unaffordable Standard Move cannot start and is not suggested", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: unit }] },
      p2: { board: [{ cardId: gravity, location: "battlefield:0" }] },
    });
    const before = game.state;
    const action = {
      type: "move" as const,
      cards: [game.id("p1", unit)],
      destination: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(action);
    expect(game.state).toEqual(before);
  });
  it("multiple Gravity Fields add their costs for a single movement", () => {
    const game = setup(
        { board: [{ cardId: unit }] },
        {
          board: [
            { cardId: gravity, location: "battlefield:0" },
            { cardId: gravity, location: "battlefield:0" },
          ],
        },
      ),
      id = game.id("p1", unit, "board");
    game.energy("p1", 2);
    game.power("p1", runes.order, 2);
    game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.order ?? 0).toBe(0);
    expect(game.state.cards[id].location).toBe("battlefield:0");
  });
  it("Charm moving an enemy through your own Gravity Field has no payment", () => {
    const game = setup(
        { hand: [charm], board: [{ cardId: gravity, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      enemy = game.id("p2", unit, "board");
    cast(game, charm, [[enemy]], "p1", undefined, ["battlefield:0"]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    expect(game.state.events.find((e) => e.type === "moved" && e.card === enemy)?.actor).toBe("p1");
  });
  it.each([false, true])(
    "Charm moving an enemy through their Gravity Field charges the spell controller: pay=%s",
    (pay) => {
      const game = setup(
          { hand: [charm] },
          { board: [{ cardId: gravity, location: "battlefield:0" }, { cardId: unit }] },
        ),
        enemy = game.id("p2", unit, "board"),
        spell = game.id("p1", charm);
      cast(game, charm, [[enemy]], "p1", undefined, ["battlefield:0"]);
      expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p1" });
      const action = { type: "payEffect" as const, pay };
      expect(game.attempt("p2", action).ok).toBe(false);
      if (pay) payMove(game, "p1");
      else {
        game.act("p1", action);
        settle(game);
      }
      expect(game.state.cards[enemy].location).toBe(pay ? "battlefield:0" : "p2:base");
      expect(game.state.cards[spell].zone).toBe("trash");
      expect(game.state.players.p2.energy).toBe(0);
    },
  );
});

describe("Angler Wyrm and Hunker Down", () => {
  it("Angler chooses an opponent; that opponent selects an exhausted unit without Deflect", () => {
    const game = setup(
        { board: [{ cardId: angler, location: "battlefield:0" }] },
        { board: [{ cardId: angler, ready: false }] },
      ),
      enemy = game.id("p2", angler, "board"),
      source = game.id("p1", angler, "board");
    expect(
      game.attempt("p1", { type: "activate", card: source, ability: 0, targets: [["p1"]] }).ok,
    ).toBe(false);
    game.act("p1", { type: "activate", card: source, ability: 0, targets: [["p2"]] });
    expect(game.state.chain.at(-1)?.targets).toEqual([[{ id: "p2", version: 0 }]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [enemy],
      min: 1,
      max: 1,
    });
    expect(game.attempt("p2", { type: "chooseCards", cards: [] }).ok).toBe(false);
    game.act("p2", { type: "chooseCards", cards: [enemy] });
    settle(game);
    expect(game.state.cards[enemy]).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.events.find((e) => e.type === "moved" && e.card === enemy)?.actor).toBe("p2");
  });
  it("Angler's opponent cannot select a Hunker Down unit while another unit can move", () => {
    const game = setup(
        { board: [{ cardId: angler, location: "battlefield:0" }] },
        { hand: [hunker], board: [{ cardId: unit }, { cardId: unit }] },
      ),
      [blocked, allowed] = game.ids("p2", unit, "board");
    game.act("p1", {
      type: "activate",
      card: game.id("p1", angler, "board"),
      ability: 0,
      targets: [["p2"]],
    });
    cast(game, hunker, [[blocked]], "p2");
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [allowed],
    });
    expect(game.attempt("p2", { type: "chooseCards", cards: [blocked] }).ok).toBe(false);
    game.act("p2", { type: "chooseCards", cards: [allowed] });
    settle(game);
    expect(game.state.cards[allowed].location).toBe("battlefield:0");
    expect(game.state.cards[blocked].location).toBe("p2:base");
    expect(game.state.players.p2.deck).toHaveLength(19);
  });
  it("Angler's movement instruction is negated when every unit is prohibited from moving", () => {
    const game = setup(
        { board: [{ cardId: angler, location: "battlefield:0" }] },
        { hand: [hunker], board: [{ cardId: unit }] },
      ),
      blocked = game.id("p2", unit, "board");
    game.act("p1", {
      type: "activate",
      card: game.id("p1", angler, "board"),
      ability: 0,
      targets: [["p2"]],
    });
    cast(game, hunker, [[blocked]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[blocked].location).toBe("p2:base");
    expect(game.state.chain).toHaveLength(0);
  });
  it.each([false, true])(
    "Angler makes its opponent pay Gravity Field after selecting a movable unit: pay=%s",
    (pay) => {
      const game = setup(
          {
            board: [
              { cardId: angler, location: "battlefield:0" },
              { cardId: gravity, location: "battlefield:0" },
            ],
          },
          { board: [{ cardId: unit }] },
        ),
        enemy = game.id("p2", unit, "board");
      pull(game);
      game.act("p2", { type: "chooseCards", cards: [enemy] });
      settle(game);
      expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p2" });
      if (pay) payMove(game, "p2");
      else {
        game.act("p2", { type: "payEffect", pay: false });
        settle(game);
      }
      expect(game.state.cards[enemy].location).toBe(pay ? "battlefield:0" : "p2:base");
      expect(game.state.cards[enemy].ready).toBe(true);
    },
  );
  it("Angler does nothing from base", () => {
    const game = setup({ board: [{ cardId: angler }] }, { board: [{ cardId: unit }] });
    pull(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("p2:base");
  });
  it("Angler checks its current battlefield; moving it to base in response prevents the pull", () => {
    const game = setup(
        { hand: [flash], board: [{ cardId: angler, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      source = game.id("p1", angler, "board");
    game.act("p1", { type: "activate", card: source, ability: 0, targets: [["p2"]] });
    cast(game, flash, [[source]]);
    expect(game.state.cards[source].location).toBe("p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("p2:base");
  });
  it("Hunker Down readies, draws, blocks Standard Move and Flash, and expires at turn end", () => {
    const game = setup({
        hand: [hunker, flash],
        board: [{ cardId: unit, ready: false, location: "battlefield:0" }],
      }),
      id = game.id("p1", unit, "board");
    cast(game, hunker, [[id]]);
    expect(game.state.cards[id]).toMatchObject({
      ready: true,
      cannotMoveBy: expect.arrayContaining(["p1", "p2"]),
    });
    expect(game.state.players.p1.deck).toHaveLength(19);
    expect(game.attempt("p1", { type: "move", cards: [id], destination: "p1:base" }).ok).toBe(
      false,
    );
    cast(game, flash, [[id]]);
    expect(game.state.cards[id].location).toBe("battlefield:0");
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].cannotMoveBy).toEqual([]);
    game.act("p2", { type: "endTurn" });
    settle(game);
    game.act("p1", { type: "move", cards: [id], destination: "p1:base" });
    expect(game.state.cards[id].location).toBe("p1:base");
  });
});
