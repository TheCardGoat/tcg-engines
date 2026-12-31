import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, might } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
// Unleashed FAQ: moved mistargets remain chosen; non-board incarnations do not.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
// Core 359.3.e.9 and 359.3.f.2.a also retain the protected unit's own restriction.
const repulse = "unl-106-219",
  alpha = "unl-192-219",
  yi = "unl-059-219";
const mech = "ogn-088-298",
  guard = "ogn-219-298",
  flash = "ogs-011-024",
  retreat = "ogn-104-298";
const feral = "sfd-034-221",
  cannon = "ogn-017-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function start(game: RiftboundTestEngine, id: string, targets: string[][], player: PlayerId) {
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
}
function resolveTop(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function reject(game: RiftboundTestEngine, unit: string, link: string, player: PlayerId = "p2") {
  fund(game, repulse, player);
  const before = game.state;
  expect(
    game.attempt(player, {
      type: "play",
      card: game.id(player, repulse, "hand"),
      targets: [[unit], [link]],
    }).ok,
  ).toBe(false);
  expect(game.state).toEqual(before);
}
function counter(game: RiftboundTestEngine, unit: string, link: string) {
  fund(game, repulse, "p2");
  const action = {
    type: "play" as const,
    card: game.id("p2", repulse, "hand"),
    targets: [[unit], [link]],
  };
  expect(suggestedActions(game.state, "p2")).toContainEqual(expect.objectContaining(action));
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
  game.act("p2", action);
  expect(restored).toEqual({ ok: true, state: game.state });
}
function alphaGame(extra: string[] = []) {
  const game = setup(
    { hand: [alpha], board: [{ cardId: yi }] },
    {
      hand: [repulse, ...extra],
      board: Array.from({ length: 4 }, (_, i) => ({
        cardId: mech,
        location: i === 0 ? ("battlefield:0" as const) : ("battlefield:1" as const),
      })),
    },
  );
  const ids = game.ids("p2", mech, "board");
  start(game, alpha, [[game.id("p1", yi)], ids.slice(0, 3)], "p1");
  return { game, ids, link: game.state.chain.at(-1)!.id };
}
describe("Repulse's chosen-object relationships", () => {
  it("Repeat preserves independent protected-unit referents for two different enemy spells", () => {
    const portal = "sfd-078-221";
    const game = setup(
      {
        hand: [repulse],
        board: [
          { cardId: portal },
          { cardId: cannon },
          { cardId: guard, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
        ],
      },
      { hand: [feral, feral], board: [{ cardId: guard, location: "battlefield:1" }] },
    );
    const own = game.ids("p1", guard, "board");
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal), ability: 0 });
    game.resolveChain();
    game.act("p1", {
      type: "activate",
      card: game.id("p1", cannon),
      ability: 0,
      targets: [[game.id("p2", guard, "board")]],
    });
    start(game, feral, [[own[0]]], "p2");
    const first = game.state.chain.at(-1)!.id;
    start(game, feral, [[own[1]]], "p2");
    const second = game.state.chain.at(-1)!.id;
    fund(game, repulse, "p1");
    game.energy("p1", 1);
    game.power("p1", runes.body);
    const action = {
      type: "play" as const,
      card: game.id("p1", repulse),
      repeat: [0],
      targets: [[own[0]], [first], [own[1]], [second]],
    };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    game.resolveChain();
    expect(own.map((id) => might(game.state, game.state.cards[id]))).toEqual([4, 4]);
    expect(game.state.players.p2.played).toBe(0);
    expect(game.ids("p2", feral, "trash")).toHaveLength(2);
  });
  it("Flash does not make a three-unit Alpha Strike eligible after two targets move to base", () => {
    const { game, ids, link } = alphaGame([flash]);
    start(game, flash, [[ids[1], ids[2]]], "p2");
    resolveTop(game);
    expect(ids.slice(1, 3).every((id) => game.state.cards[id].location === "p2:base")).toBe(true);
    reject(game, ids[0], link);
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 12 });
    game.act("p1", { type: "assignSplitDamage", allocations: { [ids[0]]: 12 } });
    game.resolveChain();
    expect(game.state.cards[ids[0]].zone).toBe("trash");
    for (const id of ids.slice(1))
      expect(game.state.cards[id]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("returning both other targets to hand makes the remaining unit eligible", () => {
    const { game, ids, link } = alphaGame([retreat, retreat]);
    for (const id of ids.slice(1, 3)) {
      start(game, retreat, [[id]], "p2");
      resolveTop(game);
    }
    counter(game, ids[0], link);
    game.resolveChain();
    expect(game.state.cards[game.id("p1", alpha)].zone).toBe("trash");
    expect(game.state.players.p1.played).toBe(0);
    expect(game.state.cards[ids[0]]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("rejects an unchosen friendly unit even when the spell chooses exactly one other friendly unit", () => {
    const game = setup(
      { hand: [feral] },
      {
        hand: [repulse],
        board: [
          { cardId: guard, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
        ],
      },
    );
    const ids = game.ids("p2", guard, "board");
    start(game, feral, [[ids[0]]], "p1");
    reject(game, ids[1], game.state.chain[0].id);
    counter(game, ids[0], game.state.chain[0].id);
    game.resolveChain();
    expect(might(game.state, game.state.cards[ids[0]])).toBe(4);
  });
  it.each([false, true])(
    "counts distinct chosen units across Repeat executions (different=%s)",
    (different) => {
      const game = setup(
        { hand: [feral] },
        {
          hand: [repulse],
          board: [
            { cardId: guard, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:0" },
          ],
        },
      );
      const ids = game.ids("p2", guard, "board");
      game.energy("p1", 4);
      game.act("p1", {
        type: "play",
        card: game.id("p1", feral),
        repeat: [0],
        targets: [[ids[0]], [ids[different ? 1 : 0]]],
      });
      const link = game.state.chain[0].id;
      if (different) reject(game, ids[0], link);
      else counter(game, ids[0], link);
      game.resolveChain();
      expect(might(game.state, game.state.cards[ids[0]])).toBe(different ? 6 : 4);
    },
  );
  it("counters a targeted activated ability without restoring its spent exhaustion", () => {
    const game = setup(
      { board: [{ cardId: cannon }] },
      { hand: [repulse], board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const source = game.id("p1", cannon),
      unit = game.id("p2", guard);
    game.act("p1", { type: "activate", card: source, ability: 0, targets: [[unit]] });
    counter(game, unit, game.state.chain[0].id);
    game.resolveChain();
    expect(game.state.cards[source]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.cards[unit].damage).toBe(0);
  });
  it("rejects a friendly chain item and a protected unit at base", () => {
    const game = setup(
      { hand: [feral, repulse], board: [{ cardId: guard, location: "battlefield:0" }] },
      { hand: [repulse], board: [{ cardId: guard }] },
    );
    const own = game.id("p1", guard);
    start(game, feral, [[own]], "p1");
    reject(game, own, game.state.chain[0].id, "p1");
    game.resolveChain();
    const second = setup({ hand: [feral] }, { hand: [repulse], board: [{ cardId: guard }] });
    start(second, feral, [[second.id("p2", guard)]], "p1");
    reject(second, second.id("p2", guard), second.state.chain[0].id);
  });
  it("moving the protected unit to base in response invalidates Repulse's linked counter instruction", () => {
    const game = setup(
      { hand: [feral] },
      { hand: [repulse, flash], board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const unit = game.id("p2", guard);
    start(game, feral, [[unit]], "p1");
    counter(game, unit, game.state.chain[0].id);
    start(game, flash, [[unit]], "p2");
    game.resolveChain();
    expect(game.state.cards[unit].location).toBe("p2:base");
    expect(might(game.state, game.state.cards[unit])).toBe(6);
    expect(game.state.players.p1.played).toBe(1);
  });
});
