import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction, effectiveMight, might, RiftboundTestEngine } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";

// Spiritforged FAQ, including the non-reflexive Falling Star/Icathian Rain errata.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
const fields = ["ogn-278-298", "ogn-297-298"];
const recruit = "ogn-271-298",
  mech = "ogn-088-298",
  guard = "ogn-219-298";
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function resume(game: RiftboundTestEngine, player: PlayerId, action: Action) {
  const replay = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(JSON.parse(JSON.stringify(replay))).toEqual(
    JSON.parse(JSON.stringify({ ok: true, state: game.state })),
  );
}
function cast(game: RiftboundTestEngine, cardId: string, targets: string[][]) {
  fund(game, cardId);
  game.act("p1", { type: "play", card: game.id("p1", cardId, "hand"), targets });
  game.resolveChain();
}

describe("Spiritforged FAQ: printed Might floors", () => {
  it.each([
    { card: "ogn-095-298", name: "Stupefy", expected: 1 },
    { card: "sfd-066-221", name: "Frigid Touch", expected: -1 },
  ])("$name retains its own printed floor on an undamaged Recruit", ({ card, expected }) => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: [...resources(), { cardId: recruit }] } },
      fields,
    );
    const unit = game.id("p1", recruit, "board");
    cast(game, card, [[unit]]);
    expect(effectiveMight(game.state, game.state.cards[unit])).toBe(expected);
    expect(might(game.state, game.state.cards[unit])).toBe(Math.max(0, expected));
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("Stupefy snapshots minus one at War Camp, so the Recruit has zero Might after leaving", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: recruit, location: "battlefield:0" }],
        },
      },
      ["ogn-294-298", fields[1]],
    );
    const unit = game.id("p1", recruit, "board");
    expect(might(game.state, game.state.cards[unit])).toBe(2);
    cast(game, "ogn-095-298", [[unit]]);
    expect(might(game.state, game.state.cards[unit])).toBe(1);
    resume(game, "p1", { type: "move", cards: [unit], destination: "p1:base" });
    expect(effectiveMight(game.state, game.state.cards[unit])).toBe(0);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 0, location: "p1:base" });
    expect(game.state.events.some((event) => event.type === "death")).toBe(false);
  });
  it("a minus-three Might Recruit survives and requires four additional Might to reach one", () => {
    const frost = "sfd-066-221";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [frost, "ogn-058-298", "ogn-058-298"],
          board: [...resources(), { cardId: recruit }],
        },
      },
      fields,
    );
    const unit = game.id("p1", recruit, "board");
    fund(game, frost);
    game.energy("p1", 2);
    game.act("p1", {
      type: "play",
      card: game.id("p1", frost),
      repeat: [0],
      targets: [[unit], [unit]],
    });
    game.resolveChain();
    expect(effectiveMight(game.state, game.state.cards[unit])).toBe(-3);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 0 });
    cast(game, "ogn-058-298", [[unit]]);
    expect(effectiveMight(game.state, game.state.cards[unit])).toBe(-1);
    expect(might(game.state, game.state.cards[unit])).toBe(0);
    cast(game, "ogn-058-298", [[unit]]);
    expect(effectiveMight(game.state, game.state.cards[unit])).toBe(1);
    expect(game.state.cards[unit].zone).toBe("board");
  });
});

describe("Spiritforged FAQ: all damage targets finalize together", () => {
  for (const { card, name, count, amount } of [
    { card: "ogn-029-298", name: "Falling Star", count: 2, amount: 3 },
    { card: "ogn-248-298", name: "Icathian Rain", count: 6, amount: 2 },
  ]) {
    it(`${name} fixes every target before reactions and resolves surviving instructions without reflexive windows`, () => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [card], board: resources() },
          p2: {
            hand: ["ogn-104-298"],
            board: [...resources(), { cardId: mech }, { cardId: mech }],
          },
        },
        fields,
      );
      const [first, second] = game.ids("p2", mech, "board");
      const spell = game.id("p1", card);
      fund(game, card);
      const targets = Array.from({ length: count }, (_, i) => [i < count / 2 ? first : second]);
      const before = game.state;
      expect(game.attempt("p1", { type: "play", card: spell, targets: targets.slice(1) }).ok).toBe(
        false,
      );
      expect(game.state).toEqual(before);
      resume(game, "p1", { type: "play", card: spell, targets });
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0].targets.map((group) => group.map((ref) => ref.id))).toEqual(
        targets,
      );
      expect(game.state.cards[first].damage).toBe(0);
      expect(game.state.cards[second].damage).toBe(0);
      game.pass();
      fund(game, "ogn-104-298", "p2");
      game.act("p2", { type: "play", card: game.id("p2", "ogn-104-298"), targets: [[first]] });
      game.pass();
      game.pass();
      expect(game.state.cards[first].zone).toBe("hand");
      expect(game.state.cards[second].damage).toBe(0);
      expect(game.state.chain).toHaveLength(1);
      game.resolveChain();
      expect(game.state.cards[second]).toMatchObject({
        zone: "board",
        damage: (count / 2) * amount,
      });
      expect(
        game.state.events
          .filter((event) => event.type === "damage")
          .map((event) => [event.card, event.amount]),
      ).toEqual(Array.from({ length: count / 2 }, () => [second, amount]));
      expect(game.state.chain).toEqual([]);
      expect(game.state.triggers).toEqual([]);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.cards[spell].zone).toBe("trash");
    });
    it(`countering ${name} prevents every damage instruction`, () => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: [card], board: resources() },
          p2: { hand: ["ogn-064-298"], board: [...resources(), { cardId: mech }] },
        },
        fields,
      );
      const unit = game.id("p2", mech, "board"),
        spell = game.id("p1", card);
      fund(game, card);
      game.act("p1", {
        type: "play",
        card: spell,
        targets: Array.from({ length: count }, () => [unit]),
      });
      game.pass();
      fund(game, "ogn-064-298", "p2");
      game.act("p2", { type: "play", card: game.id("p2", "ogn-064-298"), targets: [[spell]] });
      game.resolveChain();
      expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 0 });
      expect(game.state.cards[spell].zone).toBe("trash");
      expect(game.state.events.some((event) => event.type === "damage")).toBe(false);
      expect(game.state.chain).toEqual([]);
      expect(game.state.prompt).toBeUndefined();
    });
  }
});

it("Reinforce leaves an unaffordable selected unit banished after recycling the rest", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-062-298"],
        deck: [mech, guard],
        board: resources(),
      },
    },
    fields,
  );
  const [selected, rest] = game.state.players.p1.deck;
  cast(game, "ogn-062-298", []);
  resume(game, "p1", { type: "chooseCards", cards: [selected] });
  expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
  expect(game.state.players.p1.deck).toEqual([rest]);
  expect(game.attempt("p1", { type: "play", card: selected }).ok).toBe(false);
  resume(game, "p1", { type: "cancelPlay" });
  expect(game.state.cards[selected].zone).toBe("banished");
  expect(game.state.players.p1.deck).toEqual([rest]);
});

it("Void Burrower's failed pending play remains banished and does not refund the legend's exhaustion", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend: "sfd-187-221",
        deck: [mech, guard],
        board: [{ cardId: guard }],
      },
    },
    fields,
  );
  const [selected, rest] = game.state.players.p1.deck;
  const legend = game.id("p1", "sfd-187-221");
  game.act("p1", {
    type: "move",
    cards: [game.id("p1", guard, "board")],
    destination: "battlefield:0",
  });
  game.pass();
  game.pass();
  game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
  game.resolveChain();
  expect(game.state.cards[legend].ready).toBe(false);
  game.act("p1", { type: "chooseCards", cards: [selected] });
  expect(game.state.players.p1.deck).toEqual([rest]);
  expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
  expect(game.attempt("p1", { type: "play", card: selected }).ok).toBe(false);
  resume(game, "p1", { type: "cancelPlay" });
  expect(game.state.cards[selected].zone).toBe("banished");
  expect(game.state.cards[legend].ready).toBe(false);
  expect(game.state.players.p1.deck).toEqual([rest]);
});
