import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId, Action } from "./index.ts";
// Vendetta FAQ / current Core 359.3.f.3.b: inherit the held battlefield, not the source's live location.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
const iascylla = "unl-050-219",
  mech = "ogn-088-298";
const flash = "ogs-011-024",
  retreat = "ogn-104-298",
  song = "rad-098-167";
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
      p1: {
        hand: [flash, retreat],
        runeDeck: [runes.body, runes.body, runes.body, runes.body],
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: iascylla, location: "battlefield:0" }])],
      },
      p2: {
        hand: [retreat, song],
        ...p2,
        board: [...resources(), ...(p2.board ?? [{ cardId: mech }])],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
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
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Extract<Action, { type: "play" }>["destinations"],
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets, destinations });
}
function hold(game: RiftboundTestEngine) {
  game.act("p1", { type: "endTurn" });
  settle(game);
  game.act("p2", { type: "endTurn" });
  expect(game.state.phase).toBe("start");
}
function choose(game: RiftboundTestEngine, unit?: string) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  const action = { type: "chooseTargets" as const, targets: unit ? [[unit]] : [], payCost: !!unit };
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
  game.act("p1", action);
  expect(restored).toEqual({ ok: true, state: game.state });
}
describe("Iascylla's linked held battlefield", () => {
  it("defers its optional enemy choice until after channel, draw, and Main Phase pool clearing", () => {
    const game = setup();
    const target = game.id("p2", mech),
      source = game.id("p1", iascylla);
    hold(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0]).toMatchObject({
      source: { id: source },
      eventLocation: "battlefield:0",
      targets: [],
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.points).toBe(1);
    const deck = game.state.players.p1.deck.length,
      runeDeck = game.state.players.p1.runeDeck.length;
    game.energy("p1", 2);
    game.power("p1", runes.order);
    settle(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.players.p1.deck).toHaveLength(deck - 1);
    expect(game.state.players.p1.runeDeck).toHaveLength(runeDeck + 1 - 2); // The Power payment recycled one rune.
    expect(game.state.players.p1).toMatchObject({ energy: 0, power: {} });
    expect(game.state.cards[target].location).toBe("p2:base");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { eventLocation: "battlefield:0", ability: { optional: true } },
    });
    expect(
      game.attempt("p2", { type: "chooseTargets", targets: [[target]], payCost: true }).ok,
    ).toBe(false);
    expect(
      game.attempt("p1", { type: "chooseTargets", targets: [[source]], payCost: true }).ok,
    ).toBe(false);
    choose(game, target);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({
      location: "battlefield:0",
      ready: true,
      movesThisTurn: 1,
    });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p2",
      defender: "p1",
    });
    expect(game.state.delayedTriggers).toEqual([]);
  });
  it.each([flash, retreat])(
    "remembers the hold location when the source leaves via %s before creating the delay",
    (response) => {
      const game = setup();
      hold(game);
      const source = game.id("p1", iascylla),
        target = game.id("p2", mech);
      start(game, response, [[source]]);
      settle(game);
      expect(game.state.cards[source].location).not.toBe("battlefield:0");
      expect(game.state.prompt).toMatchObject({ trigger: { eventLocation: "battlefield:0" } });
      choose(game, target);
      settle(game);
      expect(game.state.cards[target].location).toBe("battlefield:0");
    },
  );
  it("retains the held battlefield when two reactions move Iascylla to a different battlefield", () => {
    const game = setup();
    hold(game);
    const source = game.id("p1", iascylla),
      target = game.id("p2", mech);
    start(game, flash, [[source]]);
    game.pass();
    game.pass();
    expect(game.state.cards[source].location).toBe("p1:base");
    expect(game.state.chain).toHaveLength(1);
    start(game, song, [[source]], "p2", ["battlefield:1"]);
    settle(game);
    expect(game.state.cards[source].location).toBe("battlefield:1");
    expect(game.state.showdown).toMatchObject({ location: "battlefield:1", combat: false });
    game.pass();
    game.pass();
    settle(game);
    choose(game, target);
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
  it("the delayed ability survives its source returning to its owner's hand after finalization", () => {
    const game = setup({ board: [{ cardId: iascylla, owner: "p2", location: "battlefield:0" }] });
    hold(game);
    settle(game);
    const source = game.id("p1", iascylla),
      target = game.id("p2", mech);
    choose(game, target);
    start(game, retreat, [[source]]);
    settle(game);
    expect(game.state.cards[source]).toMatchObject({ zone: "hand", owner: "p2" });
    expect(game.state.players.p2.hand).toContain(source);
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
  it("declining consumes the delay and does not ask again on a later Main Phase", () => {
    const game = setup();
    hold(game);
    settle(game);
    choose(game);
    settle(game);
    expect(game.state.delayedTriggers).toEqual([]);
    start(game, retreat, [[game.id("p1", iascylla)]]);
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p2", mech)].location).toBe("p2:base");
  });
  it("ignores an enemy target that leaves the board in response to the delayed ability", () => {
    const game = setup();
    hold(game);
    settle(game);
    const target = game.id("p2", mech);
    choose(game, target);
    start(game, retreat, [[target]], "p2");
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.events.some((event) => event.type === "moved" && event.card === target)).toBe(
      false,
    );
    expect(game.state.delayedTriggers).toEqual([]);
  });
  it("each simultaneous hold remembers its own battlefield and creates an independent choice", () => {
    const game = setup(
      {
        board: [
          { cardId: iascylla, location: "battlefield:0" },
          { cardId: iascylla, location: "battlefield:1" },
        ],
      },
      { board: [{ cardId: mech }, { cardId: mech }] },
    );
    const targets = game.ids("p2", mech, "board");
    hold(game);
    settle(game);
    const destinations = new Set<string>();
    for (let i = 0; i < 2; i++) {
      const prompt = game.state.prompt;
      if (prompt?.type !== "targets") throw new Error("Expected delayed target choice");
      const destination = prompt.trigger.eventLocation!;
      destinations.add(destination);
      choose(game, targets[i]);
      // Both simultaneous abilities finalize before either resolves.
      settle(game);
    }
    expect(destinations).toEqual(new Set(["battlefield:0", "battlefield:1"]));
    expect(new Set(targets.map((id) => game.state.cards[id].location))).toEqual(destinations);
    expect(game.state.delayedTriggers).toEqual([]);
  });
  it("requires the delayed target's Deflect payment after the old rune pool has emptied", () => {
    const targetCard = "ogn-013-298";
    const game = setup({}, { board: [{ cardId: targetCard }] });
    hold(game);
    game.power("p1", runes.order);
    settle(game);
    const target = game.id("p2", targetCard),
      before = game.state;
    expect(
      game.attempt("p1", { type: "chooseTargets", targets: [[target]], payCost: true }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    choose(game, target);
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:0");
    expect(game.state.players.p1.power.order ?? 0).toBe(0);
  });
  it("does not trigger on a conquer and does not compel a choice without an enemy unit", () => {
    const game = setup({ board: [{ cardId: iascylla }] }, { board: [] });
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", iascylla)],
      destination: "battlefield:0",
    });
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.delayedTriggers ?? []).toEqual([]);
    hold(game);
    settle(game);
    if (game.state.prompt) choose(game);
    expect(game.state.chain).toEqual([]);
    expect(game.state.delayedTriggers).toEqual([]);
  });
});
