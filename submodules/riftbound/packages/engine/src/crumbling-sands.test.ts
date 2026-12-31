import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const sands = "ven-039-166",
  discipline = "ogn-058-298",
  guard = "ogn-219-298",
  wall = "ogn-064-298",
  flurry = "ogn-133-298",
  abandon = "unl-131-219",
  rebuttal = "ven-152-166";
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
      p1: { ...p1, board: [...resources(), { cardId: guard }, ...(p1.board ?? [])] },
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
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function start(game: RiftboundTestEngine, player: PlayerId, id: string, targets: string[][] = []) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  const card = game.id(player, id, "hand");
  game.act(player, { type: "play", card, targets });
  return card;
}
function resolveTop(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
// Vendetta FAQ #13 and Core 419.4.b: "played" here means finalized, not resolved.
describe("Crumbling Sands and finalized spell history", () => {
  it("counters the first of two opposing spells while both are still unresolved", () => {
    const game = setup({ hand: [discipline, discipline] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]),
      second = start(game, "p1", discipline, [[target]]);
    expect(game.state.players.p1.played).toBe(0);
    start(game, "p2", sands, [[first]]);
    resolveTop(game);
    expect(game.state.chain.map((c) => c.spell)).toEqual([second]);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(might(game.state, game.state.cards[target])).toBe(4);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
  it("can be played against the only opposing spell but fails to counter without another finalized spell", () => {
    const game = setup({ hand: [discipline] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]);
    const counter = start(game, "p2", sands, [[first]]);
    resolveTop(game);
    expect(game.state.chain.map((c) => c.spell)).toEqual([first]);
    expect(game.state.cards[counter].zone).toBe("trash");
    expect(game.state.players.p2.power.calm ?? 0).toBe(0);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
  it("counts a second spell that was finalized and then countered before Sands resolves", () => {
    const game = setup({ hand: [discipline, flurry] }, { hand: [wall, sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]),
      second = start(game, "p1", flurry);
    start(game, "p2", wall, [[second]]);
    resolveTop(game);
    expect(game.state.cards[second].zone).toBe("trash");
    expect(game.state.players.p1.played).toBe(0);
    start(game, "p2", sands, [[first]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("counts an earlier resolved opposing spell", () => {
    const game = setup({ hand: [flurry, discipline] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", flurry);
    settle(game);
    const spell = start(game, "p1", discipline, [[target]]);
    start(game, "p2", sands, [[spell]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("does not count a spell finalized by the counter's own controller", () => {
    const game = setup({ hand: [discipline] }, { hand: [discipline, sands] });
    const target = game.id("p1", guard, "board");
    const spell = start(game, "p1", discipline, [[target]]);
    start(game, "p2", discipline, [[target]]);
    start(game, "p2", sands, [[spell]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(8);
  });
  it("unit and gear plays do not satisfy another-spell history", () => {
    const gear = "ogn-060-298";
    const game = setup({ hand: [guard, gear, discipline] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", guard);
    settle(game);
    start(game, "p1", gear);
    settle(game);
    const spell = start(game, "p1", discipline, [[target]]);
    start(game, "p2", sands, [[spell]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
    expect(game.state.players.p1.finalizedSpells).toHaveLength(1);
  });
  it("an opponent can satisfy the condition by finalizing another spell in response to Sands", () => {
    const game = setup({ hand: [discipline, flurry] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]);
    start(game, "p2", sands, [[first]]);
    start(game, "p1", flurry);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("failed finalization does not add a spell to the opponent's history", () => {
    const game = setup({ hand: [discipline, flurry] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]),
      before = game.state;
    expect(game.attempt("p1", { type: "play", card: game.id("p1", flurry, "hand") })).toMatchObject(
      { ok: false, state: before },
    );
    expect(game.state.players.p1.finalizedSpells).toHaveLength(1);
    start(game, "p2", sands, [[first]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
  it("clears both players' finalized-spell history when the turn changes", () => {
    const game = setup({ hand: [discipline, discipline] }, { hand: [discipline, sands] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", discipline, [[target]]);
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.players.p1.finalizedSpells).toEqual([]);
    expect(game.state.players.p2.finalizedSpells).toEqual([]);
    start(game, "p2", discipline, [[target]]);
    const first = start(game, "p1", discipline, [[target]]);
    start(game, "p2", sands, [[first]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(8);
  });
  it("treats an earlier play of the same physical spell as another incarnation", () => {
    const game = setup({ hand: [discipline] }, { hand: [abandon, sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]),
      version = game.state.cards[first].version;
    start(game, "p2", abandon, [[first]]);
    settle(game);
    expect(game.state.prompt?.type).toBe("cards");
    game.act("p2", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.cards[first].zone).toBe("hand");
    const replay = start(game, "p1", discipline, [[target]]);
    expect(replay).toBe(first);
    expect(game.state.cards[replay].version).not.toBe(version);
    start(game, "p2", sands, [[replay]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    expect(game.state.players.p1.finalizedSpells?.map((r) => r.id)).toEqual([first, first]);
  });
  it("does not require the chosen spell to be controlled by the opponent who played another spell", () => {
    const game = setup({ hand: [flurry] }, { hand: [discipline, sands] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", flurry);
    const own = start(game, "p2", discipline, [[target]]);
    start(game, "p2", sands, [[own]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("Repeat executes twice but finalizes only one spell", () => {
    const feral = "sfd-034-221";
    const game = setup({ hand: [feral] }, { hand: [sands] });
    const target = game.id("p1", guard, "board"),
      spell = game.id("p1", feral, "hand");
    game.energy("p1", 4);
    game.act("p1", { type: "play", card: spell, repeat: [0], targets: [[target], [target]] });
    start(game, "p2", sands, [[spell]]);
    resolveTop(game);
    expect(game.state.cards[spell].zone).toBe("chain");
    expect(game.state.players.p1.finalizedSpells).toHaveLength(1);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(8);
  });
  it("stealing the other spell does not transfer its finalization history", () => {
    const game = setup({ hand: [discipline, flurry] }, { hand: [rebuttal, sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]),
      second = start(game, "p1", flurry);
    start(game, "p2", rebuttal, [[second]]);
    resolveTop(game);
    expect(game.state.prompt?.type).toBe("effectPayment");
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: true });
    if (game.state.prompt?.type === "spellChoices") game.act("p2", { type: "keepChoices" });
    expect(game.state.cards[second].controller).toBe("p2");
    expect(game.state.players.p1.finalizedSpells?.map((r) => r.id)).toEqual([first, second]);
    start(game, "p2", sands, [[first]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("a stolen Sands evaluates opponents relative to its new controller", () => {
    const game = setup({ hand: [discipline, rebuttal] }, { hand: [sands] });
    const target = game.id("p1", guard, "board"),
      first = start(game, "p1", discipline, [[target]]);
    const counter = start(game, "p2", sands, [[first]]);
    start(game, "p1", rebuttal, [[counter]]);
    resolveTop(game);
    expect(game.state.prompt?.type).toBe("effectPayment");
    game.power("p1", runes.order);
    game.act("p1", { type: "payEffect", pay: true });
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.act("p1", { type: "keepChoices" });
    expect(game.state.cards[counter].controller).toBe("p1");
    expect(game.state.players.p2.finalizedSpells?.map((r) => r.id)).toEqual([counter]);
    resolveTop(game);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(might(game.state, game.state.cards[target])).toBe(4);
    settle(game);
  });
  it("meeting the history condition does not bypass Mel's uncounterable protection", () => {
    const mel = "ven-069-166";
    const game = setup({ hand: [discipline, flurry], board: [{ cardId: mel }] }, { hand: [sands] });
    game.energy("p1", 3);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", mel, "board"),
      ability: game.abilityId(game.id("p1", mel, "board"), "empower"),
    });
    settle(game);
    const target = game.id("p1", guard, "board"),
      first = start(game, "p1", discipline, [[target]]);
    start(game, "p1", flurry);
    start(game, "p2", sands, [[first]]);
    resolveTop(game);
    expect(game.state.cards[first].zone).toBe("chain");
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
  it("preserves exact spell history and the unresolved counter across JSON", () => {
    const game = setup({ hand: [discipline, flurry] }, { hand: [sands] });
    const target = game.id("p1", guard, "board");
    const first = start(game, "p1", discipline, [[target]]);
    start(game, "p1", flurry);
    start(game, "p2", sands, [[first]]);
    expect(projectGame(game.state, "p2").players.p1.finalizedSpells).toHaveLength(2);
    for (let i = 0; i < 2; i++) {
      const before = game.state,
        action = { type: "pass" as const };
      const restored = applyAction(JSON.parse(JSON.stringify(before)), before.priority!, action);
      game.pass();
      expect(JSON.parse(JSON.stringify(restored))).toEqual(
        JSON.parse(JSON.stringify({ ok: true, state: game.state })),
      );
    }
    expect(game.state.cards[first].zone).toBe("trash");
    settle(game);
  });
});
