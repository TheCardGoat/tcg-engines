import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const akali = "ven-021-166",
  guard = "ogn-219-298",
  blade = "ogn-213-298",
  flash = "ogs-011-024",
  retreat = "ogn-104-298",
  sanction = "ven-035-166",
  strike = "ven-034-166";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [flash, retreat, sanction, strike],
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: akali }])],
      },
      p2: {
        hand: [blade],
        ...p2,
        board: [...resources(), ...(p2.board ?? [{ cardId: guard, location: "battlefield:0" }])],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function empower(game: RiftboundTestEngine, id: string) {
  game.energy("p1", 2);
  game.power("p1", runes.fury);
  game.act("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") });
  game.resolveChain();
}
function move(game: RiftboundTestEngine, id = game.id("p1", akali, "board")) {
  game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
}
function choose(game: RiftboundTestEngine, id?: string) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.act("p1", { type: "chooseTargets", targets: id ? [[id]] : [], payCost: !!id });
}
function castSanction(game: RiftboundTestEngine, id: string, mode: number) {
  game.energy("p1", 3);
  game.power("p1", runes.calm);
  game.act("p1", {
    type: "play",
    card: game.id("p1", sanction, "hand"),
    modes: [mode],
    targets: [[id]],
  });
  game.pass();
  game.pass();
}
function betweenFields() {
  const game = setup(
      {
        hand: [strike, strike, flash, retreat],
        board: [
          { cardId: akali, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:1" },
        ],
      },
      { board: [{ cardId: guard }] },
    ),
    source = game.id("p1", akali, "board"),
    [origin, destination] = game.ids("p1", guard, "board");
  start(game, strike, [["battlefield:1"], [source]]);
  game.resolveChain();
  expect(game.state.prompt?.type).toBe("targets");
  return { game, source, origin, destination };
}
// Vendetta FAQ #23 / Core 359.3.f.3: the move's endpoint battlefields are
// event information. Empowered status is a separate live-source check.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Akali, Deadly Weapon's remembered move battlefields", () => {
  it.each([akali, "ven-021a-166"])(
    "the FAQ's Hidden Blade response cannot erase %s's remembered destination",
    (cardId) => {
      const game = setup({ board: [{ cardId }] }),
        source = game.id("p1", cardId, "board"),
        target = game.id("p2", guard, "board"),
        hidden = game.id("p2", blade, "hand");
      game.act("p1", { type: "endTurn" });
      game.power("p2", runes.order);
      game.act("p2", { type: "hide", card: hidden, location: "battlefield:0" });
      game.act("p2", { type: "endTurn" });
      move(game, source);
      choose(game, target);
      expect(game.state.chain[0].source.movement?.destination).toBe("battlefield:0");
      const hand = game.state.players.p1.hand.length;
      game.pass();
      game.act("p2", { type: "play", card: hidden, targets: [[source]] });
      game.resolveChain();
      expect(game.state.cards[source].zone).toBe("trash");
      expect(game.state.cards[target]).toMatchObject({ zone: "board", damage: 1 });
      expect(game.state.players.p1.hand).toHaveLength(hand + 2);
      expect(game.state.events.find((e) => e.type === "damage" && e.card === target)).toMatchObject(
        { amount: 1 },
      );
      expect(game.state.cards[target].damageBy).toMatchObject({ p1: 1 });
    },
  );
  it("Empower pays two Energy and Fury, grants +1 Might only after resolution, and is persistent", () => {
    const game = setup(),
      source = game.id("p1", akali, "board");
    game.energy("p1", 2);
    game.power("p1", runes.order);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "activate",
        card: source,
        ability: game.abilityId(source, "empower"),
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.fury);
    game.act("p1", { type: "activate", card: source, ability: game.abilityId(source, "empower") });
    expect(might(game.state, game.state.cards[source])).toBe(3);
    expect(game.state.players.p1).toMatchObject({ energy: 0, power: { fury: 0, order: 1 } });
    game.resolveChain();
    expect(might(game.state, game.state.cards[source])).toBe(4);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[source])).toBe(4);
  });
  it.each([false, true])(
    "a live source deals the correct damage after moving, empowered=%s",
    (powered) => {
      const game = setup(),
        source = game.id("p1", akali, "board"),
        target = game.id("p2", guard, "board");
      if (powered) empower(game, source);
      move(game);
      choose(game, target);
      game.resolveChain();
      expect(game.state.cards[target].damage).toBe(powered ? 2 : 1);
    },
  );
  it("becoming empowered after finalization changes the damage to two on resolution", () => {
    const game = setup(),
      source = game.id("p1", akali, "board"),
      target = game.id("p2", guard, "board");
    move(game);
    choose(game, target);
    castSanction(game, source, 0);
    game.resolveChain();
    expect(game.state.cards[target].damage).toBe(2);
  });
  it("being disempowered in response changes the damage back to one", () => {
    const game = setup(),
      source = game.id("p1", akali, "board"),
      target = game.id("p2", guard, "board");
    empower(game, source);
    move(game);
    choose(game, target);
    castSanction(game, source, 1);
    game.resolveChain();
    expect(game.state.cards[target].damage).toBe(1);
  });
  it("a returned empowered source still deals the base one damage using the saved battlefield", () => {
    const game = setup(),
      source = game.id("p1", akali, "board"),
      target = game.id("p2", guard, "board");
    empower(game, source);
    move(game);
    choose(game, target);
    start(game, retreat, [[source]]);
    game.resolveChain();
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.cards[target].damage).toBe(1);
  });
  it.each(["origin", "destination"])(
    "moving between two battlefields permits the %s without choosing a base unit",
    (endpoint) => {
      const { game, origin, destination } = betweenFields(),
        target = endpoint === "origin" ? origin : destination,
        excluded = game.id("p2", guard, "board");
      const before = game.state;
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[excluded]] }).ok).toBe(false);
      expect(game.state).toEqual(before);
      expect(game.state.prompt).toMatchObject({
        candidates: [expect.arrayContaining([origin, destination])],
      });
      choose(game, target);
      game.resolveChain();
      expect(game.state.cards[target].damage).toBe(1);
    },
  );
  it("a later move of Akali does not change the original ability's eligible battlefields", () => {
    const { game, source, origin } = betweenFields();
    choose(game, origin);
    start(game, flash, [[source]]);
    game.pass();
    game.pass();
    expect(game.state.cards[source].location).toBe("p1:base");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { movement: { origin: "battlefield:1" } } },
    });
    choose(game);
    game.resolveChain();
    expect(game.state.cards[origin].damage).toBe(1);
  });
  it("a chosen unit can move between the two remembered battlefields and remain a legal target", () => {
    const { game, origin } = betweenFields();
    choose(game, origin);
    start(game, strike, [["battlefield:1"], [origin]]);
    game.resolveChain();
    expect(game.state.cards[origin]).toMatchObject({ location: "battlefield:1", damage: 1 });
  });
  it("a chosen unit moved to base mistargets instead of following it out of the remembered battlefields", () => {
    const { game, origin } = betweenFields();
    choose(game, origin);
    start(game, flash, [[origin]]);
    game.resolveChain();
    expect(game.state.cards[origin]).toMatchObject({ location: "p1:base", damage: 0 });
  });
  it("moving from a battlefield to base remembers only the origin battlefield", () => {
    const game = setup(
        {
          board: [
            { cardId: akali, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:0" },
          ],
        },
        { board: [] },
      ),
      source = game.id("p1", akali, "board"),
      target = game.id("p1", guard, "board");
    game.act("p1", { type: "move", cards: [source], destination: "p1:base" });
    expect(game.state.prompt).toMatchObject({
      trigger: { source: { movement: { origin: "battlefield:0" } } },
    });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[source]] }).ok).toBe(false);
    choose(game, target);
    game.resolveChain();
    expect(game.state.cards[target].damage).toBe(1);
  });
  it("can choose herself or decline the optional trigger", () => {
    const game = setup(),
      source = game.id("p1", akali, "board");
    move(game);
    choose(game, source);
    game.resolveChain();
    expect(game.state.cards[source].damage).toBe(1);
    const other = setup();
    move(other);
    const before = other.state;
    choose(other);
    expect(other.state.chain).toEqual([]);
    expect(other.state.cards[other.id("p2", guard, "board")].damage).toBe(0);
    expect(other.state.players.p1.power).toEqual(before.players.p1.power);
  });
  it("Deflect is paid for the damage target before finalization with atomic rejection", () => {
    const irelia = "sfd-057-221",
      game = setup({}, { board: [{ cardId: irelia, location: "battlefield:0" }] }),
      target = game.id("p2", irelia, "board");
    move(game);
    const before = game.state;
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[target]] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    choose(game, target);
    game.resolveChain();
    expect(game.state.players.p1.power.order).toBe(0);
    expect(game.state.cards[target].damage).toBe(1);
  });
  it("playing Akali to base is not movement and does not create a damage trigger", () => {
    const game = setup({ hand: [akali], board: [] });
    start(game, akali);
    game.resolveChain();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(might(game.state, game.state.cards[game.id("p1", akali, "board")])).toBe(3);
  });
  it("a grouped move gives each Akali one independent optional damage ability", () => {
    const game = setup({ board: [{ cardId: akali }, { cardId: akali }] }),
      sources = game.ids("p1", akali, "board"),
      target = game.id("p2", guard, "board");
    game.act("p1", { type: "move", cards: sources, destination: "battlefield:0" });
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("orderTriggers");
    if (prompt?.type !== "orderTriggers")
      throw new Error("Expected simultaneous movement triggers");
    game.act("p1", { type: "orderTriggers", ids: [...prompt.ids].reverse() });
    choose(game, target);
    choose(game, target);
    expect(game.state.chain.map((item) => item.source.id).sort()).toEqual([...sources].sort());
    expect(
      game.state.chain.every((item) => item.source.movement?.destination === "battlefield:0"),
    ).toBe(true);
    game.resolveChain();
    expect(game.state.cards[target].damage).toBe(2);
  });
  it("countering a finalized damage ability does not refund its Deflect payment", () => {
    const counter = "sfd-045-221",
      irelia = "sfd-057-221",
      game = setup({}, { hand: [counter], board: [{ cardId: irelia, location: "battlefield:0" }] }),
      target = game.id("p2", irelia, "board");
    move(game);
    game.power("p1", runes.order);
    choose(game, target);
    const ability = game.state.chain[0].id;
    start(game, counter, [[ability]], "p2");
    game.resolveChain();
    expect(game.state.cards[target].damage).toBe(0);
    expect(game.state.players.p1.power.order).toBe(0);
  });
  it("a replayed and newly empowered Akali cannot supply status to her old movement ability", () => {
    const help = "sfd-111-221",
      game = setup(
        {
          hand: [help, sanction, retreat],
          board: [
            { cardId: akali, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:1" },
          ],
        },
        { board: [] },
      ),
      source = game.id("p1", akali, "board"),
      target = game.ids("p1", guard, "board")[0],
      hidden = game.id("p1", help, "hand");
    game.power("p1", runes.order);
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:1" });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    game.act("p1", { type: "move", cards: [source], destination: "p1:base" });
    choose(game, target);
    const version = game.state.chain[0].source.version;
    start(game, retreat, [[source]]);
    game.pass();
    game.pass();
    expect(game.state.cards[source].zone).toBe("hand");
    game.act("p1", { type: "play", card: hidden });
    game.pass();
    game.pass();
    expect(game.state.prompt?.type).toBe("selectCards");
    game.act("p1", { type: "chooseCards", cards: [source] });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card: source, location: "battlefield:1" });
    expect(game.state.cards[source].version).toBeGreaterThan(version);
    castSanction(game, source, 0);
    expect(game.state.cards[source].empowermentCount).toBe(1);
    expect(game.state.chain).toHaveLength(1);
    for (let i = 0; i < 2; i++) {
      const state = game.state,
        resumed = applyAction(JSON.parse(JSON.stringify(state)), state.priority, { type: "pass" });
      game.pass();
      expect(resumed.ok).toBe(true);
      if (resumed.ok)
        expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
    }
    expect(game.state.cards[target].damage).toBe(1);
    expect(game.state.cards[source].empowermentCount).toBe(1);
  });
  it("suggests and serializes the frozen origin/destination choices", () => {
    const { game, origin } = betweenFields(),
      action = { type: "chooseTargets" as const, targets: [[origin]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok).toBe(true);
    if (restored.ok)
      expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.resolveChain();
    expect(game.state.cards[origin].damage).toBe(1);
  });
});
