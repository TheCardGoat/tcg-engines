import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  definition,
  keyword,
  might,
  suggestedActions,
} from "./index.ts";
import type { Action, Location, PlayerFixture, PlayerId } from "./index.ts";
const deceiver = "unl-199-219",
  zilean = "unl-086-219",
  reflection = "unl-t06";
const guard = "ogn-219-298",
  mirror = "unl-200-219",
  keeper = "unl-081-219",
  guards = "sfd-154-221",
  soldier = "token:sand-soldier",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [guard, guards, mirror],
        legend: deceiver,
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: zilean }])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 150; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && (!s.showdown || s.showdown.combat))) return;
    else game.pass();
  }
  throw new Error("Chain did not settle");
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
}
function replayAction(game: RiftboundTestEngine, action: Action, player: PlayerId = "p1") {
  const result = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(result).toEqual({ ok: true, state: game.state });
}
function replace(game: RiftboundTestEngine, use = true, source?: string) {
  const prompt = game.state.prompt;
  expect(prompt?.type).toBe("cards");
  if (prompt?.type !== "cards") throw new Error("No replacement choice");
  const option = source ? prompt.options.find((o) => o === source) : prompt.options[0];
  const action = {
    type: "chooseCards" as const,
    cards: use ? [option!] : [],
  };
  expect(suggestedActions(game.state, prompt.player)).toContainEqual(action);
  replayAction(game, action, prompt.player);
}
function finishTokens(game: RiftboundTestEngine, location?: Location) {
  for (let i = 0; i < 20; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type !== "finalizePlay") return;
    replayAction(
      game,
      { type: "play", card: prompt.pending.card, location: prompt.pending.location ?? location },
      prompt.player,
    );
  }
  throw new Error("Too many pending tokens");
}
function tokens(game: RiftboundTestEngine, cardId = reflection) {
  return Object.values(game.state.cards).filter((c) => c.cardId === cardId && c.zone === "board");
}
function conquer(
  game: RiftboundTestEngine,
  card = game.id("p1", zilean),
  field: Location = "battlefield:0",
) {
  game.act("p1", { type: "move", cards: [card], destination: field });
  settle(game);
  expect(game.state.prompt).toMatchObject({
    type: "targets",
    trigger: { source: { cardId: deceiver } },
  });
}
function payLegend(game: RiftboundTestEngine, discard = game.id("p1", guard, "hand")) {
  replayAction(game, { type: "chooseTargets", targets: [], payCost: true, costs: [[discard]] });
  settle(game);
}
function chooseCopy(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt?.type).toBe("targets");
  replayAction(game, { type: "chooseTargets", targets: [[id]] });
  settle(game);
}
// Official Unleashed FAQ: Deceiver/Zilean; Core 371–375, 388 and 446.3.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("Deceiver and Zilean token replacement", () => {
  it("pays the legend on conquest, plays exactly two ready Reflections, then copies Zilean without recursion", () => {
    const game = setup(),
      source = game.id("p1", zilean),
      legend = game.id("p1", deceiver),
      discarded = game.id("p1", guard, "hand");
    conquer(game);
    expect(game.state.cards[legend].ready).toBe(true);
    expect(game.attempt("p1", { type: "chooseTargets", targets: [], payCost: true }).ok).toBe(
      false,
    );
    payLegend(game, discarded);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.prompt?.type).toBe("cards");
    expect(game.attempt("p2", { type: "chooseCards", cards: [] }).ok).toBe(false);
    expect(game.attempt("p1", { type: "chooseCards", cards: ["missing"] }).ok).toBe(false);
    replace(game);
    // Tokens without optional play costs enter during the resolving instruction.
    expect(tokens(game)).toHaveLength(2);
    finishTokens(game);
    expect(tokens(game)).toHaveLength(2);
    for (const token of tokens(game)) {
      expect(token).toMatchObject({ ready: true, location: "battlefield:0" });
      expect(might(game.state, token)).toBe(0);
      expect(token.copiedCard).toBeUndefined();
    }
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      candidates: [expect.arrayContaining([source])],
    });
    chooseCopy(game, source);
    expect(tokens(game)).toHaveLength(2);
    expect(game.state.pendingPlays ?? []).toHaveLength(0);
    for (const token of tokens(game)) {
      expect(definition(token).name).toBe("Zilean, Time Mage");
      expect(might(game.state, token)).toBe(5);
      expect(keyword(game.state, token, "temporary")).toBe(1);
      expect(token.ready).toBe(true);
      expect(token.usedAbilities ?? []).toEqual([]);
    }
    expect(game.state.cards[source].usedAbilities).toHaveLength(1);
  });
  it("lets Deceiver decline without discarding, exhausting, or creating a token", () => {
    const game = setup();
    conquer(game);
    const hand = game.state.players.p1.hand,
      legend = game.id("p1", deceiver);
    replayAction(game, { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(game.state.players.p1.hand).toEqual(hand);
    expect(game.state.cards[legend].ready).toBe(true);
    expect(tokens(game)).toEqual([]);
  });
  it("requires a card to discard and a ready Deceiver on a second conquest in the same turn", () => {
    const game = setup({ board: [{ cardId: guard }, { cardId: guard }] });
    const units = game.ids("p1", guard, "board");
    conquer(game, units[0]);
    payLegend(game);
    chooseCopy(game, units[0]);
    conquer(game, units[1], "battlefield:1");
    expect(
      game.attempt("p1", {
        type: "chooseTargets",
        targets: [],
        payCost: true,
        costs: [[game.id("p1", guards, "hand")]],
      }).ok,
    ).toBe(false);
    replayAction(game, { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(tokens(game)).toHaveLength(1);
  });
  it("triggers on holding and fixes the Reflections to the held battlefield", () => {
    const game = setup({ board: [{ cardId: guard, location: "battlefield:1" }] });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { eventLocation: "battlefield:1" },
    });
    payLegend(game);
    chooseCopy(game, game.id("p1", guard, "board"));
    expect(tokens(game)).toHaveLength(1);
    expect(tokens(game)[0]).toMatchObject({ location: "battlefield:1", ready: true });
    expect(might(game.state, tokens(game)[0])).toBe(4);
  });
  it("does not trigger Deceiver for an opponent's conquest", () => {
    const game = setup({}, { board: [{ cardId: guard }] });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", {
      type: "move",
      cards: [game.id("p2", guard, "board")],
      destination: "battlefield:1",
    });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", deceiver)].ready).toBe(true);
    expect(tokens(game)).toEqual([]);
  });
  it("does not allow the copy target to be a new Reflection or a unit at another location", () => {
    const game = setup({ board: [{ cardId: guard }, { cardId: guard }] });
    const [first, second] = game.ids("p1", guard, "board");
    conquer(game, first);
    payLegend(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[first]] });
    for (const id of [second, tokens(game)[0].id])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[id]] }).ok).toBe(false);
    chooseCopy(game, first);
    expect(might(game.state, tokens(game)[0])).toBe(4);
  });
  it.each([retreat, flash])(
    "grants Temporary when %s removes the chosen donor from the battlefield before copying",
    (response) => {
      const game = setup({ hand: [guard, response], board: [{ cardId: guard }] });
      const donor = game.id("p1", guard, "board");
      conquer(game, donor);
      payLegend(game);
      replayAction(game, { type: "chooseTargets", targets: [[donor]] });
      start(game, response, [[donor]]);
      settle(game);
      const [token] = tokens(game);
      expect(might(game.state, token)).toBe(0);
      expect(keyword(game.state, token, "temporary")).toBe(1);
    },
  );
  it("lets Zilean decline now and apply to a later token in the same turn", () => {
    const game = setup({
      legend: undefined,
      hand: [mirror, mirror],
      board: [{ cardId: zilean, location: "battlefield:0" }],
    });
    const source = game.id("p1", zilean);
    start(game, mirror, [[source]]);
    settle(game);
    replace(game, false);
    finishTokens(game);
    settle(game);
    expect(tokens(game)).toHaveLength(1);
    expect(game.state.cards[source].usedAbilities ?? []).toEqual([]);
    start(game, mirror, [[source]]);
    settle(game);
    replace(game);
    finishTokens(game);
    settle(game);
    expect(tokens(game)).toHaveLength(3);
    expect(game.state.cards[source].usedAbilities).toHaveLength(1);
  });
  it("does not reuse Zilean's replacement for a later token during the same turn", () => {
    const game = setup({
      legend: undefined,
      hand: [mirror, mirror],
      board: [{ cardId: zilean, location: "battlefield:0" }],
    });
    const source = game.id("p1", zilean);
    start(game, mirror, [[source]]);
    settle(game);
    replace(game);
    finishTokens(game);
    settle(game);
    start(game, mirror, [[source]]);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(tokens(game)).toHaveLength(3);
  });
  it("does not apply Zilean in base or to an opponent's token", () => {
    const game = setup(
      { legend: undefined, hand: [mirror], board: [{ cardId: zilean }] },
      { hand: [mirror], board: [{ cardId: guard }] },
    );
    start(game, mirror, [[game.id("p1", zilean)]]);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(tokens(game)).toHaveLength(1);
    game.act("p1", { type: "move", cards: [game.id("p1", zilean)], destination: "battlefield:0" });
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    start(game, mirror, [[game.id("p2", guard, "board")]], "p2");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(tokens(game)).toHaveLength(2);
    expect(game.state.cards[game.id("p1", zilean)].usedAbilities ?? []).toEqual([]);
  });
  it("multiple Zileans apply independently and each adds one token", () => {
    const game = setup({
      legend: undefined,
      hand: [mirror],
      board: [
        { cardId: zilean, location: "battlefield:0" },
        { cardId: zilean, location: "battlefield:1" },
      ],
    });
    const [a, b] = game.ids("p1", zilean);
    start(game, mirror, [[a]]);
    settle(game);
    replace(game, true, b);
    expect(game.state.prompt).toMatchObject({ type: "cards", options: [a] });
    replace(game, true, a);
    finishTokens(game);
    settle(game);
    expect(tokens(game)).toHaveLength(3);
    expect(game.state.cards[a].usedAbilities).toHaveLength(1);
    expect(game.state.cards[b].usedAbilities).toHaveLength(1);
  });
  it("offers the replacement on each original Keeper token if the first one is declined", () => {
    const game = setup({
      legend: undefined,
      hand: [keeper],
      board: [{ cardId: zilean, location: "battlefield:0" }],
    });
    start(game, keeper);
    settle(game);
    replace(game, false);
    replace(game);
    finishTokens(game);
    settle(game);
    expect(tokens(game)).toHaveLength(3);
    for (const token of tokens(game)) {
      expect(definition(token).name).toBe("Keeper of Masks");
      expect(token.ready).toBe(false);
      expect(keyword(game.state, token, "temporary")).toBe(1);
    }
  });
  it("Guards readies both the original Sand Soldier and Zilean's extra copy for one payment", () => {
    const game = setup({
      legend: undefined,
      hand: [guards],
      board: [{ cardId: zilean, location: "battlefield:0" }],
    });
    start(game, guards);
    settle(game);
    game.act("p1", { type: "chooseLocation", location: "battlefield:0" });
    replace(game);
    finishTokens(game, "battlefield:0");
    expect(tokens(game, soldier)).toHaveLength(2);
    for (const token of tokens(game, soldier)) expect(token.ready).toBe(false);
    game.power("p1", runes.order);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    for (const token of tokens(game, soldier)) expect(token.ready).toBe(true);
    expect(game.state.players.p1.power.order).toBe(0);
  });
  it("copied Zileans can replace a subsequent token play, but never their own completed play", () => {
    const game = setup({ hand: [guard, guards] });
    const source = game.id("p1", zilean);
    conquer(game);
    payLegend(game);
    replace(game);
    finishTokens(game);
    chooseCopy(game, source);
    const copies = tokens(game);
    start(game, guards);
    settle(game);
    game.act("p1", { type: "chooseLocation", location: "battlefield:0" });
    expect(game.state.prompt).toMatchObject({ type: "cards" });
    const prompt = game.state.prompt;
    if (prompt?.type !== "cards") throw new Error("No token replacement");
    expect([...prompt.options].sort()).toEqual(copies.map((c) => c.id).sort());
    replace(game, true, copies[0].id);
    // Each resulting token is a separate event for the remaining Zilean.
    replace(game, false);
    replace(game, false);
    finishTokens(game, "battlefield:0");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(tokens(game, soldier)).toHaveLength(2);
    expect(tokens(game)).toHaveLength(2);
  });
  it("cannot pay Deceiver's discard cost from an empty hand", () => {
    const game = setup({ hand: [], board: [{ cardId: guard }] });
    conquer(game, game.id("p1", guard, "board"));
    expect(
      game.attempt("p1", { type: "chooseTargets", targets: [], payCost: true, costs: [[]] }).ok,
    ).toBe(false);
    expect(game.state.cards[game.id("p1", deceiver)].ready).toBe(true);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(tokens(game)).toEqual([]);
  });
  it("retains the conquest battlefield when the last donor moves away before the token is played", () => {
    const game = setup({ hand: [guard, flash], board: [{ cardId: guard }] });
    const donor = game.id("p1", guard, "board");
    conquer(game, donor);
    game.act("p1", {
      type: "chooseTargets",
      targets: [],
      payCost: true,
      costs: [[game.id("p1", guard, "hand")]],
    });
    start(game, flash, [[donor]]);
    settle(game);
    expect(game.state.cards[donor].location).toBe("p1:base");
    expect(tokens(game)).toHaveLength(1);
    expect(tokens(game)[0]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(might(game.state, tokens(game)[0])).toBe(0);
    // With no other unit there, the mandatory targeted follow-up cannot finalize.
    expect(keyword(game.state, tokens(game)[0], "temporary")).toBe(0);
    expect(game.state.chain).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not apply Zilean to a Gold gear token", () => {
    const hunter = "sfd-130-221",
      game = setup({
        legend: undefined,
        board: [{ cardId: zilean, location: "battlefield:0" }, { cardId: hunter }],
      });
    game.act("p1", { type: "move", cards: [game.id("p1", hunter)], destination: "battlefield:0" });
    settle(game);
    expect(tokens(game, "sfd-t03")).toHaveLength(1);
    expect(tokens(game, "sfd-t03")[0].ready).toBe(false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", zilean)].usedAbilities ?? []).toEqual([]);
  });
  it("resets Zilean for a Hidden token spell on the opponent's next turn", () => {
    const game = setup(
      {
        legend: undefined,
        hand: [mirror, guards],
        board: [{ cardId: zilean, location: "battlefield:0" }],
      },
      { hand: ["ogn-058-298"] },
    );
    const source = game.id("p1", zilean),
      hidden = game.id("p1", guards);
    game.power("p1", runes.order);
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:0" });
    start(game, mirror, [[source]]);
    settle(game);
    replace(game);
    finishTokens(game);
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[source].usedAbilities ?? []).toEqual([]);
    start(game, "ogn-058-298", [[source]], "p2");
    game.pass();
    game.act("p1", { type: "play", card: hidden });
    settle(game);
    replace(game);
    finishTokens(game);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(tokens(game, soldier)).toHaveLength(2);
    for (const token of tokens(game, soldier)) expect(token.location).toBe("battlefield:0");
    expect(game.state.cards[source].usedAbilities).toHaveLength(1);
  });
  it("a returned and replayed Zilean has a new replacement instance", () => {
    const game = setup({
      legend: undefined,
      hand: [mirror, mirror, retreat],
      board: [
        { cardId: zilean, location: "battlefield:0" },
        { cardId: guard, location: "battlefield:0" },
      ],
    });
    const source = game.id("p1", zilean),
      donor = game.id("p1", guard, "board");
    start(game, mirror, [[donor]]);
    settle(game);
    replace(game);
    finishTokens(game);
    settle(game);
    const version = game.state.cards[source].version;
    start(game, retreat, [[source]]);
    settle(game);
    game.energy("p1", 5);
    game.power("p1", runes.mind);
    game.act("p1", { type: "play", card: source, location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[source].version).toBeGreaterThan(version);
    expect(game.state.cards[source].usedAbilities ?? []).toEqual([]);
    start(game, mirror, [[donor]]);
    settle(game);
    replace(game);
    finishTokens(game);
    settle(game);
    expect(tokens(game)).toHaveLength(4);
  });
  it("newly created copies use the token's native traits and gain independent play finalization choices", () => {
    const breacher = "sfd-029-221",
      game = setup({
        legend: undefined,
        hand: [keeper],
        board: [{ cardId: zilean, location: "battlefield:0" }, { cardId: breacher }],
      });
    start(game, keeper);
    settle(game);
    replace(game);
    expect(game.state.pendingPlays).toHaveLength(3);
    const first = game.state.prompt;
    if (first?.type !== "finalizePlay") throw new Error("No pending token");
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card: first.pending.card, accelerate: true });
    expect(game.state.cards[first.pending.card].copiedCard).toBeUndefined();
    expect(game.state.cards[first.pending.card].ready).toBe(true);
    finishTokens(game);
    settle(game);
    expect(tokens(game).map((t) => t.ready)).toEqual([true, false, false]);
    for (const token of tokens(game)) expect(definition(token).name).toBe("Keeper of Masks");
    expect(game.state.players.p1.power.order).toBe(0);
  });
  it("does not consume Zilean when Warden forbids playing the Reflection to the conquered battlefield", () => {
    const game = setup({}, { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] });
    const source = game.id("p1", zilean);
    conquer(game);
    payLegend(game);
    expect(game.state.prompt?.type).toBe("targets");
    chooseCopy(game, source);
    expect(tokens(game)).toEqual([]);
    expect(game.state.cards[source].usedAbilities ?? []).toEqual([]);
    start(game, mirror, [[source]]);
    settle(game);
    expect(game.state.prompt?.type).toBe("cards");
    replace(game);
    finishTokens(game);
    settle(game);
    expect(tokens(game)).toHaveLength(2);
    for (const token of tokens(game)) expect(token.location).toBe("p1:base");
  });
});
