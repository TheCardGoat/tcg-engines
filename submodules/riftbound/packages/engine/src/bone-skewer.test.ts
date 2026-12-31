import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Action } from "./index.ts";
const skewer = "unl-139-219",
  guard = "ogn-219-298",
  mech = "ogn-088-298",
  keeper = "ogn-044-298";
const retreat = "ogn-104-298",
  flash = "ogs-011-024",
  wall = "ogn-064-298",
  gear = "sfd-095-221";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [skewer], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { hand: [mech], ...p2, board: [...resources(), ...(p2.board ?? [])] },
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
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
}
function cast(game: RiftboundTestEngine, field = "battlefield:0") {
  start(game, skewer, [[field]]);
  settle(game);
}
function select(game: RiftboundTestEngine, id?: string) {
  expect(game.state.prompt).toMatchObject({
    type: "selectCards",
    player: "p1",
    min: 0,
    max: 1,
    public: true,
  });
  const action = { type: "chooseCards" as const, cards: id ? [id] : [] };
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
  game.act("p1", action);
  expect(restored).toEqual({ ok: true, state: game.state });
  settle(game);
}
function finalize(
  game: RiftboundTestEngine,
  id: string,
  options: Partial<Extract<Action, { type: "play" }>> = {},
) {
  expect(game.state.prompt).toMatchObject({
    type: "finalizePlay",
    player: "p2",
    pending: { ignoreCost: "all" },
  });
  const action = { type: "play" as const, card: id, ...options };
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
  game.act("p2", action);
  expect(restored).toEqual({ ok: true, state: game.state });
}
// Unleashed errata; Core 356.5.a, 388–389, 420.3.b.2.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/
describe("Bone Skewer's forced play and separate stun", () => {
  it("reveals the hand, lets the spell controller select a unit, then lets its owner finalize for no resources", () => {
    const game = setup(
      { board: [{ cardId: guard, location: "battlefield:0" }] },
      { hand: [mech, keeper, wall, gear] },
    );
    const chosen = game.id("p2", mech),
      other = game.id("p2", keeper),
      spell = game.id("p1", skewer);
    const hand = [...game.state.players.p2.hand],
      resources = game.ids("p2", runes.fury);
    cast(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", options: [chosen, other] });
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(hand);
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual([chosen, other]);
    for (const cards of [[game.id("p2", wall)], [game.id("p2", gear)], [chosen, other]])
      expect(game.attempt("p1", { type: "chooseCards", cards }).ok).toBe(false);
    expect(game.attempt("p2", { type: "chooseCards", cards: [chosen] }).ok).toBe(false);
    select(game, chosen);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.cards[chosen].zone).toBe("chain");
    expect(game.state.players.p2).toMatchObject({ energy: 0, power: {}, finalized: 0, played: 0 });
    expect(game.attempt("p1", { type: "play", card: chosen }).ok).toBe(false);
    for (const location of ["p2:base", "battlefield:1"] as const)
      expect(game.attempt("p2", { type: "play", card: chosen, location }).ok).toBe(false);
    expect(game.attempt("p2", { type: "cancelPlay" }).ok).toBe(false);
    expect(suggestedActions(game.state, "p2")).toContainEqual(
      expect.objectContaining({ type: "play", card: chosen, location: "battlefield:0" }),
    );
    finalize(game, chosen);
    expect(game.state.cards[chosen]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      controller: "p2",
      ready: false,
      stunned: false,
    });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0]).toMatchObject({
      controller: "p1",
      subject: { id: chosen },
      targets: [],
    });
    expect(game.state.players.p2).toMatchObject({ energy: 0, power: {}, finalized: 1, played: 1 });
    expect(game.ids("p2", runes.fury)).toEqual(resources);
    settle(game);
    expect(game.state.cards[chosen].stunned).toBe(true);
    expect(game.state.cards[other].zone).toBe("hand");
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p2",
      defender: "p1",
    });
    const defender = game.id("p1", guard);
    game.pass();
    game.pass();
    game.act("p2", { type: "assignDamage", order: [defender] });
    expect(game.state.showdown?.assignments.p2).toEqual({ [defender]: 0 });
    game.act("p1", { type: "assignDamage", order: [chosen] });
    expect(game.state.cards[defender]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.cards[chosen]).toMatchObject({ location: "p2:base", stunned: true });
    expect(game.state.battlefields[0].controller).toBe("p1");
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[chosen].stunned).toBe(false);
  });
  it("may decline even when the revealed hand contains a unit", () => {
    const game = setup();
    cast(game);
    select(game);
    expect(game.state.cards[game.id("p2", mech)].zone).toBe("hand");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.chain).toEqual([]);
  });
  it.each([{ hand: [] }, { hand: [wall, gear] }])(
    "finishes without a play or stun when the hand has no units ($hand)",
    ({ hand }) => {
      const game = setup({}, { hand });
      cast(game);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.pendingPlays ?? []).toEqual([]);
      expect(game.state.chain).toEqual([]);
    },
  );
  it("a countered spell neither reveals the hand nor forces a play", () => {
    const game = setup({}, { hand: [mech, wall] });
    start(game, skewer, [["battlefield:0"]]);
    start(game, wall, [[game.id("p1", skewer)]], "p2");
    settle(game);
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    expect(game.state.cards[game.id("p2", mech)].zone).toBe("hand");
    expect(game.state.chain).toEqual([]);
  });
  it.each([flash, retreat])(
    "permits %s in response to the stun, preserving only the same board incarnation",
    (response) => {
      const game = setup({}, { hand: [mech, response] });
      const id = game.id("p2", mech);
      cast(game);
      select(game, id);
      finalize(game, id);
      start(game, response, [[id]], "p2");
      settle(game);
      expect(game.state.cards[id]).toMatchObject(
        response === flash
          ? { zone: "board", location: "p2:base", stunned: true }
          : { zone: "hand", stunned: false },
      );
    },
  );
  it.each(["ogn-208-298", "sfd-044-221", "unl-166-219"])(
    "ignores %s's mandatory non-resource cost without a payable object",
    (cardId) => {
      const game = setup({}, { hand: [cardId] });
      const id = game.id("p2", cardId);
      cast(game);
      select(game, id);
      expect(suggestedActions(game.state, "p2")).toContainEqual(
        expect.objectContaining({ type: "play", card: id, location: "battlefield:0" }),
      );
      expect(game.attempt("p2", { type: "cancelPlay" }).ok).toBe(false);
      finalize(game, id);
      settle(game);
      expect(game.state.cards[id]).toMatchObject({
        zone: "board",
        location: "battlefield:0",
        stunned: true,
      });
      expect(game.state.players.p2).toMatchObject({ energy: 0, power: {} });
      expect(game.state.events.some((e) => e.type === "killed" || e.type === "discarded")).toBe(
        false,
      );
    },
  );
  it.each([false, true])("the opponent chooses Accelerate for free (chosen=%s)", (accelerate) => {
    const rear = "ogn-001-298",
      game = setup({}, { hand: [rear] }),
      id = game.id("p2", rear);
    cast(game);
    select(game, id);
    finalize(game, id, { accelerate });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ ready: accelerate, stunned: true });
    expect(game.state.players.p2).toMatchObject({ energy: 0, power: {} });
  });
  it.each([false, true])(
    "an optional Power cost still counts as paid when chosen for free (%s)",
    (payAdditional) => {
      const game = setup({}, { hand: [keeper] }),
        id = game.id("p2", keeper);
      const deck = game.state.players.p2.deck.length;
      cast(game);
      select(game, id);
      finalize(game, id, { payAdditional });
      settle(game);
      expect(game.state.players.p2.deck).toHaveLength(deck - Number(payAdditional));
      expect(game.state.players.p2).toMatchObject({ energy: 0, power: {} });
      expect(game.state.cards[id].stunned).toBe(true);
    },
  );
  it.each([false, true])(
    "an optional sacrifice can be chosen or declined without sacrificing a gear (%s)",
    (chosenCost) => {
      const tinkerer = "sfd-160-221",
        game = setup({ board: [{ cardId: gear }] }, { hand: [tinkerer] }),
        id = game.id("p2", tinkerer),
        target = game.id("p1", gear);
      cast(game);
      select(game, id);
      for (const waivedCosts of [[1], [0, 0], [-1]])
        expect(game.attempt("p2", { type: "play", card: id, waivedCosts }).ok).toBe(false);
      expect(suggestedActions(game.state, "p2")).toContainEqual(
        expect.objectContaining({ type: "play", card: id, waivedCosts: [0] }),
      );
      finalize(game, id, { waivedCosts: chosenCost ? [0] : [] });
      if (chosenCost) {
        expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
        game.act("p2", { type: "chooseTargets", targets: [[target]] });
      }
      settle(game);
      expect(game.state.cards[target].zone).toBe(chosenCost ? "trash" : "board");
      expect(game.state.cards[id].stunned).toBe(true);
      expect(game.state.players.p2).toMatchObject({ energy: 0, power: {} });
    },
  );
  it("an optional XP cost is free, but sacrifices instructed by the play effect remain real", () => {
    const inspector = "unl-164-219",
      game = setup({ board: [{ cardId: guard }] }, { hand: [inspector] }),
      id = game.id("p2", inspector),
      victim = game.id("p1", guard);
    cast(game);
    select(game, id);
    finalize(game, id, { payAdditional: true });
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [victim],
      min: 1,
    });
    game.act("p1", { type: "chooseCards", cards: [victim] });
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[id]).toMatchObject({ zone: "board", stunned: true });
    expect(game.state.players.p2.xp ?? 0).toBe(0);
  });
  it("Warden can prevent the forced play, which produces no stun ability", () => {
    const game = setup({ board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] });
    const id = game.id("p2", mech);
    cast(game);
    select(game, id);
    expect(game.attempt("p2", { type: "play", card: id }).ok).toBe(false);
    game.act("p2", { type: "cancelPlay" });
    settle(game);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.some((e) => e.type === "stunned")).toBe(false);
  });
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "Hidden permits choosing %s and the opponent must use that chosen battlefield",
    (field) => {
      const game = setup({ board: [{ cardId: guard, location: "battlefield:0" }] });
      const spell = game.id("p1", skewer),
        id = game.id("p2", mech);
      game.power("p1", runes.calm);
      game.act("p1", { type: "hide", card: spell, location: "battlefield:0" });
      game.act("p1", { type: "endTurn" });
      settle(game);
      game.act("p2", { type: "endTurn" });
      settle(game);
      // A battlefield target is not located at a battlefield; 811.1.d.2's exception applies.
      // The unit is played by the opponent, so 811.1.d.5 does not impose our Hidden location.
      game.act("p1", { type: "play", card: spell, targets: [[field]] });
      settle(game);
      select(game, id);
      for (const location of [
        "p2:base",
        field === "battlefield:0" ? "battlefield:1" : "battlefield:0",
      ] as const)
        expect(game.attempt("p2", { type: "play", card: id, location }).ok).toBe(false);
      finalize(game, id);
      settle(game);
      expect(game.state.cards[id]).toMatchObject({ location: field, stunned: true });
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("stuns an untargetable Baron even when its entry replacement sends it to a newly created Pit", () => {
    const baron = "unl-147-219",
      discipline = "ogn-058-298";
    const game = setup({ hand: [skewer, discipline] }, { hand: [baron] }),
      id = game.id("p2", baron);
    cast(game);
    select(game, id);
    finalize(game, id);
    const pit = game.state.battlefields.find((f) => f.cardId === "unl-t01")!;
    expect(pit).toBeDefined();
    expect(game.state.cards[id]).toMatchObject({ location: pit.id, stunned: false });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].targets).toEqual([]);
    if (game.state.priority !== "p1") game.pass();
    game.energy("p1", 2);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", discipline), targets: [[id]] }).ok,
    ).toBe(false);
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ location: pit.id, stunned: true });
    expect(game.state.events.some((e) => e.type === "targeted" && e.card === id)).toBe(false);
  });
  it("Deflect on a target of the forced unit's later play effect is not waived", () => {
    const stunUnit = "ogn-051-298",
      deflectUnit = "ogn-013-298";
    const game = setup({ board: [{ cardId: deflectUnit }] }, { hand: [stunUnit] }),
      id = game.id("p2", stunUnit),
      target = game.id("p1", deflectUnit);
    cast(game);
    select(game, id);
    finalize(game, id);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    const action = { type: "chooseTargets" as const, targets: [[target]] },
      before = game.state;
    expect(game.attempt("p2", action)).toMatchObject({ ok: false, state: before });
    game.power("p2", runes.order);
    game.act("p2", action);
    settle(game);
    expect(game.state.cards[target].stunned).toBe(true);
    expect(game.state.cards[id].stunned).toBe(true);
    expect(game.state.players.p2.power.order).toBe(0);
  });
  it("cannot force an opponent forbidden from playing cards to play or generate a stun", () => {
    const lock = "ogn-026-298",
      game = setup({ hand: [skewer, lock] }),
      id = game.id("p2", mech);
    start(game, lock, []);
    settle(game);
    expect(game.state.players.p2.cannotPlay).toBe(true);
    cast(game);
    select(game, id);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.chain).toEqual([]);
  });
  it("Repeat keeps each revealed selection, forced destination, and stun subject independent", () => {
    const portal = "sfd-078-221",
      game = setup({ board: [{ cardId: portal }] }, { hand: [mech, guard] });
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal), ability: 0 });
    settle(game);
    game.energy("p1", 4);
    game.power("p1", runes.chaos, 2);
    game.act("p1", {
      type: "play",
      card: game.id("p1", skewer),
      repeat: [0],
      targets: [["battlefield:0"], ["battlefield:1"]],
    });
    settle(game);
    const first = game.id("p2", mech),
      second = game.id("p2", guard);
    select(game, first);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", options: [second] });
    select(game, second);
    for (const id of [first, second]) finalize(game, id);
    settle(game);
    expect(game.state.cards[first]).toMatchObject({ location: "battlefield:0", stunned: true });
    expect(game.state.cards[second]).toMatchObject({ location: "battlefield:1", stunned: true });
    expect(game.state.players.p2).toMatchObject({ finalized: 2, played: 2, energy: 0, power: {} });
  });
  it("does not allow the ignored-cost choice API on an ordinary paid unit play", () => {
    const tinkerer = "sfd-160-221",
      game = setup({ hand: [tinkerer] });
    const cost = getGameplayCard(tinkerer).cost;
    game.energy("p1", cost.energy);
    game.power("p1", runes.order, cost.power);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", tinkerer), waivedCosts: [0] }),
    ).toMatchObject({ ok: false, state: game.state });
  });
});
