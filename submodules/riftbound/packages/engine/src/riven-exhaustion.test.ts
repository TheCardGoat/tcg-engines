import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";
const riven = "rad-043-167",
  oracle = "rad-053-167",
  herder = "sfd-048-221",
  unit = "ogn-219-298";
const readySpell = "rad-010-167",
  glory = "ogn-207-298",
  retreat = "ogn-104-298",
  meditate = "ogn-048-298",
  wipe = "ogn-123-298",
  gravity = "rad-062-167";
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
        ...p1,
        board: [...resources(), { cardId: unit, location: "battlefield:0" }, ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), { cardId: unit }, ...(p2.board ?? [])] },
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
function fund(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  costs?: string[][],
) {
  if (game.state.priority !== player) game.pass();
  fund(game, card, player);
  game.act(player, { type: "play", card: game.id(player, card, "hand"), targets, costs });
}
function cast(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  costs?: string[][],
) {
  start(game, card, targets, player, costs);
  settle(game);
}
function move(game: RiftboundTestEngine, ids = [game.id("p1", riven, "board")]) {
  game.act("p1", { type: "move", cards: ids, destination: "battlefield:0" });
}
function choose(game: RiftboundTestEngine, mode: number, targets: string[][] = []) {
  game.act("p1", { type: "chooseTargets", modes: [mode], targets });
}
function payBuff(game: RiftboundTestEngine) {
  expect(game.state.prompt).toMatchObject({
    type: "cards",
    reason: "spendBuff",
    min: 1,
    max: 1,
    options: [game.id("p1", riven, "board")],
  });
  game.act("p1", { type: "chooseCards", cards: [game.id("p1", riven, "board")] });
  settle(game);
}
// Radiance FAQ: the buff is spent on resolution, and Standard Move's exhaust triggers precede move triggers.
// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
// Core 383.3.b, 383.3.d, 415: costs within instructions, simultaneous triggers, and exhaustion transitions.
describe("Riven, Broken Blade and exhaustion", () => {
  it.each([riven, oracle])("%s entering exhausted does not trigger becoming exhausted", (card) => {
    const game = setup({ hand: [card] });
    cast(game, card);
    expect(game.state.cards[game.id("p1", card)].ready).toBe(false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p1", card)].buff).toBe(0);
  });
  it("Standard Move triggers Riven after exhaustion and lets her buff at the destination", () => {
    const game = setup({ board: [{ cardId: riven }] });
    const id = game.id("p1", riven);
    move(game);
    expect(game.state.cards[id]).toMatchObject({
      ready: false,
      location: "battlefield:0",
      buff: 0,
    });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id }, ability: { event: "exhaust" } },
    });
    choose(game, 0);
    expect(game.state.cards[id].buff).toBe(0);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
  it.each([1, 2])("mode %s spends Riven's own buff on resolution, not finalization", (mode) => {
    const game = setup({
      board: [
        { cardId: riven, buff: 1 },
        { cardId: oracle, buff: 1 },
      ],
    });
    const id = game.id("p1", riven),
      enemy = game.id("p2", unit);
    move(game);
    choose(game, mode, mode === 1 ? [[enemy]] : []);
    expect(game.state.cards[id]).toMatchObject({ buff: 1, ready: false });
    expect(game.state.cards[enemy].stunned).toBeFalsy();
    settle(game);
    expect(game.attempt("p1", { type: "chooseCards", cards: [] }).ok).toBe(false);
    expect(game.attempt("p1", { type: "chooseCards", cards: [game.id("p1", oracle)] }).ok).toBe(
      false,
    );
    payBuff(game);
    expect(game.state.cards[id].buff).toBe(0);
    expect(game.state.cards[id].ready).toBe(mode === 2);
    expect(!!game.state.cards[enemy].stunned).toBe(mode === 1);
  });
  it("a mode can be finalized without a buff, but another unit's buff cannot pay it", () => {
    const game = setup({ board: [{ cardId: riven }, { cardId: oracle, buff: 1 }] });
    const enemy = game.id("p2", unit);
    move(game);
    choose(game, 1, [[enemy]]);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.cards[enemy].stunned).toBeFalsy();
    expect(game.state.cards[game.id("p1", oracle)].buff).toBe(1);
    expect(game.state.prompt).toBeUndefined();
  });
  it("spending the buff for Call to Glory in response prevents the linked stun", () => {
    const game = setup({ hand: [glory], board: [{ cardId: riven, buff: 1 }] });
    const id = game.id("p1", riven),
      enemy = game.id("p2", unit);
    move(game);
    choose(game, 1, [[enemy]]);
    cast(game, glory, [[id]], "p1", [[id]]);
    expect(game.state.cards[id].buff).toBe(0);
    expect(game.state.cards[enemy].stunned).toBeFalsy();
    expect(game.state.events.filter((e) => e.type === "buffSpent" && e.card === id)).toHaveLength(
      1,
    );
  });
  it("returning Riven in response cannot spend her old buff or stun the target", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: riven, buff: 1 }] });
    const id = game.id("p1", riven),
      enemy = game.id("p2", unit);
    move(game);
    choose(game, 1, [[enemy]]);
    cast(game, retreat, [[id]]);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.cards[enemy].stunned).toBeFalsy();
    expect(game.state.events.some((e) => e.type === "buffSpent")).toBe(false);
  });
  it("a mistargeted stun ignores its linked buff payment", () => {
    const game = setup({ board: [{ cardId: riven, buff: 1 }] }, { hand: [retreat] });
    const id = game.id("p1", riven),
      enemy = game.id("p2", unit);
    move(game);
    choose(game, 1, [[enemy]]);
    cast(game, retreat, [[enemy]], "p2");
    expect(game.state.cards[id].buff).toBe(1);
    expect(game.state.events.some((e) => e.type === "buffSpent")).toBe(false);
  });
  it("a chosen mode is consumed even when its resolution cost cannot be paid", () => {
    const game = setup({ hand: [readySpell], board: [{ cardId: riven }] });
    const id = game.id("p1", riven),
      enemy = game.id("p2", unit);
    move(game);
    choose(game, 1, [[enemy]]);
    settle(game);
    cast(game, readySpell, [[id]]);
    game.act("p1", { type: "move", cards: [id], destination: "p1:base" });
    expect(game.attempt("p1", { type: "chooseTargets", modes: [1], targets: [[enemy]] }).ok).toBe(
      false,
    );
    choose(game, 0);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
  it("exhausting an already exhausted Riven has no new trigger", () => {
    const game = setup({ hand: [wipe], board: [{ cardId: riven, ready: false }] });
    cast(game, wipe);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", riven)]).toMatchObject({
      ready: false,
      buff: 0,
      zone: "board",
    });
  });
  it("an effect that exhausts Riven triggers the same modes", () => {
    const game = setup({ hand: [wipe], board: [{ cardId: riven }] });
    cast(game, wipe);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, 0);
    settle(game);
    expect(game.state.cards[game.id("p1", riven)].buff).toBe(1);
  });
  it("exhausting Riven to pay a spell cost puts her trigger above the spell", () => {
    const game = setup({ hand: [meditate], board: [{ cardId: riven }] });
    const id = game.id("p1", riven),
      spell = game.id("p1", meditate);
    start(game, meditate, [], "p1", [[id]]);
    expect(game.state.cards[id].ready).toBe(false);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, 0);
    expect(game.state.chain.map((c) => c.source.id)).toEqual([spell, id]);
    expect(game.state.players.p1.hand).toHaveLength(0);
    game.pass();
    game.pass();
    expect(game.state.cards[id].buff).toBe(1);
    expect(game.state.players.p1.hand).toHaveLength(0);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
  it("Riven's exhaust trigger precedes Herder's move trigger without an ordering choice", () => {
    const game = setup({ board: [{ cardId: riven }, { cardId: herder }] });
    const id = game.id("p1", riven),
      h = game.id("p1", herder);
    move(game, [h, id]);
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id } } });
    expect(
      game.attempt("p1", {
        type: "orderTriggers",
        ids: game.state.triggers.map((t) => t.id).reverse(),
      }).ok,
    ).toBe(false);
    choose(game, 0);
    expect(game.state.chain.map((c) => c.source.id)).toEqual([id, h]);
    game.pass();
    game.pass();
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.cards[id].buff).toBe(0);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
  it("simultaneous exhaustion triggers can be ordered, before any movement triggers", () => {
    const game = setup({ board: [{ cardId: riven }, { cardId: oracle }, { cardId: herder }] });
    const id = game.id("p1", riven),
      o = game.id("p1", oracle),
      h = game.id("p1", herder);
    move(game, [h, o, id]);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("orderTriggers");
    if (prompt?.type !== "orderTriggers") throw new Error("Expected simultaneous exhaustion");
    const selected = prompt.ids.map((id) => game.state.triggers.find((t) => t.id === id)!);
    expect(new Set(selected.map((t) => t.source.id))).toEqual(new Set([id, o]));
    const order = selected
      .sort((a, b) => Number(a.source.id !== id) - Number(b.source.id !== id))
      .map((t) => t.id);
    game.act("p1", { type: "orderTriggers", ids: order });
    choose(game, 0);
    expect(game.state.chain.map((c) => c.source.id)).toEqual([id, o, h]);
    game.pass();
    game.pass();
    expect(game.state.players.p1.hand).toHaveLength(1);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.act("p1", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
  it("an unfunded Standard Move preserves exhaustion, triggers, and mode choices", () => {
    const game = setup(
      { board: [{ cardId: riven }] },
      { board: [{ cardId: gravity, location: "battlefield:0" }] },
    );
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "move",
        cards: [game.id("p1", riven)],
        destination: "battlefield:0",
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("each Riven chooses her modes independently", () => {
    const game = setup({ board: [{ cardId: riven }, { cardId: riven }] });
    const ids = game.ids("p1", riven, "board");
    for (const id of ids) {
      move(game, [id]);
      choose(game, 0);
      settle(game);
      expect(game.state.cards[id].buff).toBe(1);
    }
  });
  it("a chosen mode becomes available again on the next turn", () => {
    const game = setup({ board: [{ cardId: riven, buff: 1 }] });
    const id = game.id("p1", riven),
      enemy = game.id("p2", unit);
    move(game);
    choose(game, 1, [[enemy]]);
    settle(game);
    payBuff(game);
    expect(game.state.cards[enemy].stunned).toBe(true);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.state.cards[id].ready).toBe(true);
    game.act("p1", { type: "move", cards: [id], destination: "p1:base" });
    choose(game, 1, [[enemy]]);
    settle(game);
    // The old mode is legal again, but its payment cannot use the old, spent buff.
    expect(game.state.cards[enemy].stunned).toBeFalsy();
    expect(game.state.cards[id].buff).toBe(0);
  });
  it("Hourglass saving a ready Oracle triggers exhaustion at the saved unit's controller", () => {
    const hourglass = "ogn-077-298",
      vengeance = "ogn-229-298";
    const game = setup(
      { hand: [vengeance] },
      {
        board: [{ cardId: oracle, location: "battlefield:1" }, { cardId: hourglass }],
      },
    );
    const id = game.id("p2", oracle);
    cast(game, vengeance, [[id]]);
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      ready: false,
      damage: 0,
      location: "p2:base",
    });
    expect(game.state.cards[game.id("p2", hourglass)].zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p2" });
    expect(game.attempt("p1", { type: "chooseCards", cards: [] }).ok).toBe(false);
    game.act("p2", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("simultaneous return triggers share an ordering choice, then use APNAP", () => {
    const cyclone = "sfd-147-221",
      trove = "ogn-186-298";
    const game = setup(
      { hand: [cyclone], board: [{ cardId: trove }, { cardId: trove }] },
      {
        board: [{ cardId: trove }],
      },
    );
    const own = game.ids("p1", trove, "board"),
      enemy = game.id("p2", trove);
    start(game, cyclone);
    game.pass();
    game.pass();
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("orderTriggers");
    if (prompt?.type !== "orderTriggers") throw new Error("Expected simultaneous returns");
    expect(prompt.player).toBe("p1");
    const ordered = prompt.ids
      .map((id) => game.state.triggers.find((t) => t.id === id)!)
      .sort((a, b) => own.indexOf(b.source.id) - own.indexOf(a.source.id));
    game.act("p1", { type: "orderTriggers", ids: ordered.map((t) => t.id) });
    expect(game.state.chain.map((c) => c.source.id)).toEqual([...own].reverse().concat(enemy));
    expect(game.state.chain.map((c) => c.controller)).toEqual(["p1", "p1", "p2"]);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(5); // two Troves, the returned unit, two draws
    expect(game.state.players.p2.hand).toHaveLength(3); // Trove, the returned unit, one draw
  });
  it("pending exhaustion and mode choices survive JSON continuation", () => {
    const game = setup({ board: [{ cardId: riven, buff: 1 }, { cardId: herder }] });
    move(game, [game.id("p1", riven), game.id("p1", herder)]);
    const action: Action = { type: "chooseTargets", modes: [2], targets: [] };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    game.act("p1", action);
    expect(game.state).toEqual(result.state);
    settle(game);
    payBuff(game);
    expect(game.state.cards[game.id("p1", riven)]).toMatchObject({ buff: 0, ready: true });
  });
});
