import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction, keyword, might, RiftboundTestEngine } from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";

// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-spiritforged-patch-notes/
const guard = "ogn-219-298",
  kato = "sfd-112-221",
  takeover = "sfd-202-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function resume(game: RiftboundTestEngine, player: PlayerId, action: Action) {
  const result = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(JSON.parse(JSON.stringify(result))).toEqual(
    JSON.parse(JSON.stringify({ ok: true, state: game.state })),
  );
}

it("Kato's finalized ability keeps its controller and friendly target after Hidden Takeover steals Kato", () => {
  const game = setup(
    { board: [{ cardId: kato }, { cardId: guard }] },
    {
      hand: [takeover],
      board: [{ cardId: guard, location: "battlefield:0" }],
    },
  );
  const source = game.id("p1", kato),
    target = game.id("p1", guard, "board"),
    hidden = game.id("p2", takeover);
  game.act("p1", { type: "endTurn" });
  game.power("p2", runes.mind);
  game.act("p2", { type: "hide", card: hidden, location: "battlefield:0" });
  game.act("p2", { type: "endTurn" });
  game.act("p1", { type: "move", cards: [source], destination: "battlefield:0" });
  game.act("p1", { type: "chooseTargets", targets: [[target]] });
  expect(game.state.chain[0].controller).toBe("p1");
  game.pass();
  game.power("p2", runes.order); // Kato's Deflect still applies to the free Hidden play.
  game.act("p2", { type: "play", card: hidden, targets: [[source]] });
  game.pass();
  resume(game, "p1", { type: "pass" });
  expect(game.state.cards[source].controller).toBe("p2");
  expect(game.state.chain).toHaveLength(1);
  expect(game.state.chain[0]).toMatchObject({ controller: "p1", source: { id: source } });
  expect(might(game.state, game.state.cards[target])).toBe(4);
  game.resolveChain();
  expect(might(game.state, game.state.cards[target])).toBe(7);
  expect(keyword(game.state, game.state.cards[target], "deflect")).toBe(1);
  expect(game.state.cards[target].controller).toBe("p1");
});

it("focus without priority permits neither a Reaction nor a rune action on a closed chain", () => {
  const spell = "ogn-058-298";
  const game = setup(
    { hand: [spell, spell], board: [{ cardId: guard }] },
    {
      hand: [spell],
      board: [{ cardId: guard, location: "battlefield:0" }],
    },
  );
  const attacker = game.id("p1", guard, "board"),
    defender = game.id("p2", guard, "board");
  game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
  fund(game, spell);
  fund(game, spell); // Both plays are affordable; only priority blocks the second.
  game.act("p1", { type: "play", card: game.id("p1", spell, "hand"), targets: [[attacker]] });
  game.pass();
  expect(game.state).toMatchObject({ priority: "p2", showdown: { focus: "p1" } });
  const before = game.state;
  expect(
    game.attempt("p1", { type: "play", card: game.id("p1", spell, "hand"), targets: [[attacker]] })
      .ok,
  ).toBe(false);
  expect(
    game.attempt("p1", { type: "rune", mode: "energy", card: game.id("p1", runes.chaos, "board") })
      .ok,
  ).toBe(false);
  expect(game.state).toEqual(before);
  fund(game, spell, "p2");
  game.act("p2", { type: "play", card: game.id("p2", spell, "hand"), targets: [[defender]] });
  expect(game.state).toMatchObject({ priority: "p2", showdown: { focus: "p1" } });
  game.pass();
  resume(game, "p1", { type: "play", card: game.id("p1", spell, "hand"), targets: [[attacker]] });
  game.resolveChain();
  expect(game.state).toMatchObject({ priority: "p2", showdown: { focus: "p2" } });
  expect(might(game.state, game.state.cards[attacker])).toBe(8);
  expect(might(game.state, game.state.cards[defender])).toBe(6);
});

it("Quick-Draw does not let an unattached Equipment activate Equip as a Reaction", () => {
  const sword = "sfd-022-221",
    spell = "ogn-058-298";
  const game = setup({ hand: [spell], board: [{ cardId: sword }, { cardId: guard }] });
  const gear = game.id("p1", sword),
    unit = game.id("p1", guard, "board");
  game.power("p1", runes.fury);
  fund(game, spell);
  game.act("p1", { type: "play", card: game.id("p1", spell), targets: [[unit]] });
  const equip: Action = { type: "activate", card: gear, ability: 0, targets: [[unit]] };
  const before = game.state;
  expect(game.attempt("p1", equip).ok).toBe(false);
  expect(game.state).toEqual(before);
  game.resolveChain();
  resume(game, "p1", equip);
  game.resolveChain();
  expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
});

describe("default unit play locations", () => {
  it.each(["p1:base", "battlefield:0", "battlefield:1", "p2:base"] as const)(
    "a normal unit may play to %s only when it is its own base or a controlled battlefield",
    (location) => {
      const game = setup({ hand: [guard], board: [{ cardId: guard, location: "battlefield:0" }] });
      const card = game.id("p1", guard, "hand");
      fund(game, guard);
      const action: Action = { type: "play", card, location };
      if (location === "p1:base" || location === "battlefield:0") {
        resume(game, "p1", action);
        expect(game.state.cards[card]).toMatchObject({ location, zone: "board", ready: false });
      } else {
        const before = game.state;
        expect(game.attempt("p1", action).ok).toBe(false);
        expect(game.state).toEqual(before);
      }
    },
  );
  it("a normal unit cannot play directly to an opponent-controlled battlefield", () => {
    const game = setup(
      { hand: [guard] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    fund(game, guard);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", guard, "hand"),
        location: "battlefield:0",
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
});

it("Repeat executes twice but Ravenbloom Student observes only one spell play", () => {
  const spell = "sfd-034-221",
    student = "ogn-103-298";
  const game = setup({ hand: [spell], board: [{ cardId: student }, { cardId: guard }] });
  const observer = game.id("p1", student),
    unit = game.id("p1", guard, "board");
  fund(game, spell);
  game.energy("p1", 2);
  game.act("p1", {
    type: "play",
    card: game.id("p1", spell),
    repeat: [0],
    targets: [[unit], [unit]],
  });
  expect(might(game.state, game.state.cards[observer])).toBe(2);
  game.pass();
  game.pass();
  expect(might(game.state, game.state.cards[unit])).toBe(8);
  expect(game.state.chain).toHaveLength(1);
  expect(game.state.chain[0].source.id).toBe(observer);
  game.resolveChain();
  expect(might(game.state, game.state.cards[observer])).toBe(3);
  expect(game.state.players.p1.played).toBe(1);
});
