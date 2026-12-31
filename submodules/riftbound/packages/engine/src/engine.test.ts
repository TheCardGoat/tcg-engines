import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  createTestGame,
  deckIssues,
  RiftboundTestEngine,
} from "./index.ts";
import type { DeckList, FixtureCard } from "./index.ts";
const rune = "ogn-126-298";
const runes = (count: number, cardId = rune): FixtureCard[] =>
  Array.from({ length: count }, () => ({ cardId }));
const baseUnit = "ogn-219-298";
const fields = ["ogn-280-298", "ogn-297-298"];
const deck: DeckList = {
  legend: "ogs-023-024",
  champion: "ogs-007-024",
  main: Array<string>(16).fill(baseUnit),
  runes: Array<string>(12).fill(rune),
  battlefields: ["ogn-294-298", "ogn-295-298", "ogn-297-298"],
};

describe("setup and resources", () => {
  it("shuffles reproducibly, draws four, mulligans before recycling, and gives second player three runes", () => {
    const config = { players: [deck, deck] as const, seed: 7, firstPlayer: "p1" as const };
    const initial = createTestGame(config);
    expect(createTestGame(config)).toEqual(initial);
    expect(initial.players.p1.hand).toHaveLength(4);
    const selected = initial.players.p1.hand.slice(0, 2);
    const result = applyAction(initial, "p1", { type: "mulligan", cards: selected });
    expect(result.ok).toBe(true);
    expect(result.state.events.filter((event) => event.type === "handReplaced")).toEqual([
      { sequence: expect.any(Number), type: "handReplaced", player: "p1", amount: 2 },
    ]);
    expect(result.state.players.p1.hand.some((id) => selected.includes(id))).toBe(false);
    expect(result.state.players.p1.deck.slice(-2).sort()).toEqual([...selected].sort());
    const started = applyAction(result.state, "p2", { type: "mulligan", cards: [] }).state;
    expect(started.players.p1.hand).toHaveLength(5);
    expect(started.players.p1.runeDeck).toHaveLength(10);
    const second = applyAction(started, "p1", { type: "endTurn" }).state;
    expect(second.turnPlayer).toBe("p2");
    expect(second.players.p2.runeDeck).toHaveLength(9);
    expect(second.players.p2.hand).toHaveLength(5);
  });
  it("when the second seat starts, only that player may first mulligan up to two distinct cards from their own hand", () => {
    const initial = createTestGame({ players: [deck, deck], seed: 7, firstPlayer: "p2" });
    const hand = initial.players.p2.hand;
    for (const [player, cards] of [
      ["p1", []],
      ["p2", hand.slice(0, 3)],
      ["p2", [hand[0], hand[0]]],
      ["p2", [initial.players.p1.hand[0]]],
    ] as const) {
      const rejected = applyAction(initial, player, { type: "mulligan", cards: [...cards] });
      expect(rejected.ok).toBe(false);
      expect(rejected.state).toEqual(initial);
    }
    const first = applyAction(initial, "p2", { type: "mulligan", cards: [hand[0]] });
    expect(first.ok).toBe(true);
    expect(first.state.players.p2.hand).toEqual([...hand.slice(1), initial.players.p2.deck[0]]);
    expect(first.state.players.p2.deck.at(-1)).toBe(hand[0]);
    expect(first.state.priority).toBe("p1");
    expect(applyAction(first.state, "p2", { type: "mulligan", cards: [] }).ok).toBe(false);
    const start = applyAction(first.state, "p1", { type: "mulligan", cards: [] });
    expect(start.ok).toBe(true);
    expect(start.state).toMatchObject({ phase: "main", turnPlayer: "p2" });
    expect(start.state.players.p2.runeDeck).toHaveLength(10);
    expect(start.state.players.p2.hand).toHaveLength(5);
    expect(start.state.players.p1.hand).toEqual(initial.players.p1.hand);
    const next = applyAction(start.state, "p2", { type: "endTurn" });
    expect(next.ok).toBe(true);
    expect(next.state.turnPlayer).toBe("p1");
    expect(next.state.players.p1.runeDeck).toHaveLength(9);
    expect(next.state.players.p1.hand).toHaveLength(5);
  });
  it("rejects unknown cards and illegal constructed decks", () => {
    expect(deckIssues(deck)).toContain(
      "Main deck including chosen champion requires at least 40 cards",
    );
    expect(() => createGame({ players: [deck, deck], seed: 1 })).toThrow();
    expect(deckIssues({ ...deck, legend: "missing-card" })).toContain("Unknown card: missing-card");
    expect(deckIssues({ ...deck, main: ["missing-card"] }, false)).toContain(
      "Unknown card: missing-card",
    );
  });
  it("exhausts for energy then recycles the same exhausted rune for power", () => {
    const game = new RiftboundTestEngine({ p1: { board: runes(1) } });
    const id = game.id("p1", rune);
    game.playerOne.rune(id, "energy");
    game.playerOne.rune(id, "power");
    expect(game.playerOne.state).toMatchObject({ energy: 1, power: { body: 1 }, runeDeck: [id] });
    const before = game.state;
    const invalid = game.attempt("p1", { type: "rune", card: id, mode: "power" });
    expect(invalid.ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("a single Calm Rune funds Defy on the opponent's turn and the counter prevents damage", () => {
    const calm = "ogn-042-298";
    const defy = "ogn-045-298";
    const damageSpell = "ogs-003-024";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [damageSpell], board: runes(2) },
        p2: {
          hand: [defy],
          runeDeck: [rune],
          board: [{ cardId: calm }, { cardId: baseUnit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const original = game.id("p1", damageSpell);
    const target = game.id("p2", baseUnit);
    const response = game.id("p2", defy);
    const payment = game.id("p2", calm, "board");
    const originalRuneDeck = game.playerTwo.state.runeDeck;
    game.playerOne.energy(2).play(original, { targets: [[target]] });
    game.pass();
    game.playerTwo.rune(payment, "energy");
    const attempt = game.attempt("p2", { type: "play", card: response, targets: [[original]] });
    expect(attempt.ok).toBe(false);
    expect(game.card(response).zone).toBe("hand");
    expect(game.playerTwo.state.energy).toBe(1);
    game.playerTwo.rune(payment, "power");
    expect(game.state.priority).toBe("p2");
    expect(game.playerTwo.state.runeDeck).toEqual([...originalRuneDeck, payment]);
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([damageSpell]);
    game.playerTwo.play(response, { targets: [[original]] });
    expect(game.playerTwo.state).toMatchObject({ energy: 0, power: { calm: 0 } });
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([damageSpell, defy]);
    game.resolveChain();
    expect(game.card(target)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.card(original).zone).toBe("trash");
    expect(game.card(response).zone).toBe("trash");
  });
  it("Seal of Strength can be played for Body Power with zero Energy in the pool", () => {
    const seal = "ogn-163-298";
    const game = new RiftboundTestEngine({ p1: { hand: [seal], board: runes(1) } });
    const card = game.id("p1", seal);
    game.playerOne.rune(game.id("p1", rune, "board"), "power");
    expect(game.playerOne.state).toMatchObject({ energy: 0, power: { body: 1 } });
    game.playerOne.play(card);
    expect(game.card(card)).toMatchObject({ zone: "board", location: "p1:base", ready: true });
    expect(game.playerOne.state).toMatchObject({ energy: 0, power: { body: 0 } });
  });
  it("rejects wrong-domain power without consuming resources or moving the card", () => {
    const game = new RiftboundTestEngine({
      p1: { board: runes(6), hand: ["ogn-229-298"] },
      p2: { board: [{ cardId: baseUnit }] },
    });
    game.playerOne.energy(4);
    game.playerOne.power(rune, 2);
    const before = game.state;
    const result = game.attempt("p1", {
      type: "play",
      card: game.id("p1", "ogn-229-298"),
      targets: [[game.id("p2", baseUnit, "board")]],
    });
    expect(result.ok).toBe(false);
    expect(result.state).toEqual(before);
  });
  it("clears resource pools at the end of the turn", () => {
    const game = new RiftboundTestEngine({ p1: { board: runes(1) } });
    game.playerOne.energy(1);
    game.playerOne.power(rune);
    game.playerOne.endTurn();
    expect(game.playerOne.state).toMatchObject({ energy: 0, power: {} });
  });
});

describe("playing cards and response chains", () => {
  it("plays units exhausted at base or a controlled battlefield and resolves entry triggers separately", () => {
    const game = new RiftboundTestEngine({ p1: { hand: ["ogn-087-298"], board: runes(3) } });
    game.playerOne.energy(3);
    const id = game.id("p1", "ogn-087-298");
    game.playerOne.play(id);
    expect(game.card(id)).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("ordinary gear stays ready at base while a spell targets a unit, resolves and goes to trash", () => {
    const seal = "ogn-163-298";
    const stupefy = "ogn-095-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [seal, stupefy], board: runes(2), deck: [baseUnit] },
        p2: { board: [{ cardId: baseUnit }] },
      },
      fields,
    );
    const gear = game.id("p1", seal);
    const spell = game.id("p1", stupefy);
    const target = game.id("p2", baseUnit);
    game.playerOne.energy(1).power(rune).play(gear);
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base", ready: true });
    game.playerOne.expectFailure({ type: "move", cards: [gear], destination: "battlefield:0" });
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[gear]] });
    game.playerOne.play(spell, { targets: [[target]] });
    expect(game.card(spell).zone).toBe("chain");
    expect(game.might(target)).toBe(4);
    game.resolveChain();
    expect(game.card(spell).zone).toBe("trash");
    expect(game.might(target)).toBe(3);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base", ready: true });
  });
  it("lets the spell controller retain priority and resolves reactions last-in first-out", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogs-003-024"], board: runes(2) },
        p2: {
          board: [{ cardId: baseUnit, location: "battlefield:0" }, ...runes(2)],
          hand: ["ogn-058-298"],
        },
      },
      fields,
    );
    game.playerOne.energy(2);
    const target = game.id("p2", baseUnit, "board");
    game.playerOne.play(game.id("p1", "ogs-003-024"), { targets: [[target]] });
    expect(game.state.priority).toBe("p1");
    game.pass();
    game.playerTwo.energy(2);
    game.playerTwo.play(game.id("p2", "ogn-058-298"), { targets: [[target]] });
    expect(game.state.chain).toHaveLength(2);
    game.pass();
    game.pass();
    expect(game.might(target)).toBe(6);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.priority).toBe("p1");
    game.resolveChain();
    expect(game.card(target).damage).toBe(2);
  });
  it("counts spells as played only on resolution; countered spells do not trigger play abilities", () => {
    const game = new RiftboundTestEngine({
      p1: {
        legend: "ogs-021-024",
        hand: ["ogs-022-024"],
        board: [...runes(8), { cardId: baseUnit }],
      },
      p2: { hand: ["ogn-064-298"], board: runes(3, "ogn-042-298") },
    });
    game.playerOne.energy(8);
    game.playerOne.play(game.id("p1", "ogs-022-024"), {
      targets: [[game.id("p1", baseUnit, "board")]],
    });
    expect(game.playerOne.state.played).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    game.playerTwo.energy(3);
    game.playerTwo.power("ogn-042-298", 2);
    game.playerTwo.play(game.id("p2", "ogn-064-298"), {
      targets: [[game.id("p1", "ogs-022-024")]],
    });
    game.resolveChain();
    expect(game.playerOne.state.played).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.playerTwo.state.played).toBe(1);
  });
  it("charges Deflect for each separate time a spell chooses a unit", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-029-298"], board: [...runes(2, "ogn-007-298"), ...runes(2)] },
      p2: { board: [{ cardId: "ogn-013-298" }] },
    });
    game.playerOne.energy(2);
    game.playerOne.power("ogn-007-298", 2);
    game.playerOne.power(rune);
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-029-298"),
      targets: [[game.id("p2", "ogn-013-298")], [game.id("p2", "ogn-013-298")]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(rune);
    game.act("p1", action);
    game.resolveChain();
    expect(game.card(game.id("p2", "ogn-013-298")).zone).toBe("trash");
  });
  it("keeps independent instructions when a target disappears", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-024-298"], board: runes(3, "ogn-007-298") },
        p2: {
          hand: ["ogn-133-298"],
          board: [...runes(1), { cardId: baseUnit, damage: 3, location: "battlefield:0" }],
        },
      },
      fields,
    );
    game.playerOne.energy(3);
    game.playerOne.power("ogn-007-298");
    const target = game.id("p2", baseUnit, "board");
    game.playerOne.play(game.id("p1", "ogn-024-298"), { targets: [[target]] });
    game.pass();
    game.playerTwo.energy(1);
    game.playerTwo.play(game.id("p2", "ogn-133-298"), { targets: [] });
    game.pass();
    game.pass();
    expect(game.card(target).zone).toBe("trash");
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("supports Accelerate and refuses an unpaid extra cost", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-010-298"], board: runes(3, "ogn-007-298") },
    });
    game.playerOne.energy(3);
    const card = game.id("p1", "ogn-010-298");
    game.playerOne.expectFailure({ type: "play", card, accelerate: true });
    game.playerOne.power("ogn-007-298");
    game.playerOne.play(card, { accelerate: true });
    expect(game.card(card).ready).toBe(true);
  });
});

describe("movement, combat and scoring", () => {
  it("opens a showdown for an empty battlefield and scores only after both players pass", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: baseUnit }] } }, fields);
    game.playerOne.move([game.id("p1", baseUnit, "board")], "battlefield:0");
    expect(game.playerOne.state.points).toBe(0);
    expect(game.state.showdown?.combat).toBe(false);
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.battlefields[0].controller).toBe("p1");
  });
  it.each([false, true])(
    "a Reaction to an Action can decide an open battlefield's controller (counter: %s)",
    (counter) => {
      const defy = "ogn-045-298";
      const incinerate = "ogs-003-024";
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [{ cardId: baseUnit, damage: 2 }, ...runes(1, "ogn-042-298")],
            hand: [defy],
          },
          p2: { board: runes(2), hand: [incinerate] },
        },
        fields,
      );
      const mover = game.id("p1", baseUnit);
      const burn = game.id("p2", incinerate);
      game.playerOne.move([mover], "battlefield:0");
      expect(game.state.showdown).toMatchObject({ combat: false, focus: "p1" });
      game.pass();
      game.playerTwo.energy(2).play(burn, { targets: [[mover]] });
      expect(game.state.battlefields[0].controller).toBeUndefined();
      expect(game.playerOne.state.points).toBe(0);
      if (counter) {
        game.pass();
        game.playerOne
          .energy(1)
          .power("ogn-042-298")
          .play(game.id("p1", defy), { targets: [[burn]] });
      }
      game.resolveChain();
      expect(game.playerOne.state.points).toBe(0);
      expect(game.state.battlefields[0].controller).toBeUndefined();
      game.pass();
      game.pass();
      expect(game.card(burn).zone).toBe("trash");
      expect(game.card(mover).zone).toBe(counter ? "board" : "trash");
      expect(game.state.battlefields[0].controller).toBe(counter ? "p1" : undefined);
      expect(game.playerOne.state.points).toBe(counter ? 1 : 0);
      expect(game.state.events.filter((event) => event.type === "conquer")).toHaveLength(
        counter ? 1 : 0,
      );
      expect(game.state.showdown).toBeUndefined();
    },
  );
  it("requires Ganking for battlefield-to-battlefield movement", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: baseUnit, location: "battlefield:0" }] } },
      fields,
    );
    game.playerOne.expectFailure({
      type: "move",
      cards: [game.id("p1", baseUnit, "board")],
      destination: "battlefield:1",
    });
  });
  it("assigns damage simultaneously, kills both sides of a tie, and heals surviving units everywhere", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: baseUnit }, { cardId: "ogn-088-298", damage: 2 }] },
        p2: { board: [{ cardId: baseUnit, location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", baseUnit, "board");
    const defender = game.id("p2", baseUnit, "board");
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.act("p1", { type: "assignDamage", order: [defender] });
    expect(game.state.cards[defender].damage).toBe(0);
    game.act("p2", { type: "assignDamage", order: [attacker] });
    expect(game.state.cards[attacker].zone).toBe("trash");
    expect(game.state.cards[defender].zone).toBe("trash");
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.cards[game.id("p1", "ogn-088-298")].damage).toBe(0);
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
  it("a six-Might attacker with five marked damage still assigns six, using prior damage toward lethal", () => {
    const bully = "ogn-125-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: bully, damage: 5 }] },
        p2: {
          board: [
            { cardId: baseUnit, location: "battlefield:0", damage: 2 },
            { cardId: baseUnit, location: "battlefield:0" },
            { cardId: baseUnit, location: "battlefield:1", damage: 3 },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", bully);
    const [wounded, healthy, bystander] = game.ids("p2", baseUnit, "board");
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([wounded, healthy]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [wounded]: 2, [healthy]: 4 });
    expect(game.card(wounded)).toMatchObject({ zone: "board", damage: 2 });
    expect(game.card(attacker)).toMatchObject({ zone: "board", damage: 5 });
    game.playerTwo.assignDamage([attacker]);
    for (const id of [attacker, wounded, healthy]) expect(game.card(id).zone).toBe("trash");
    expect(game.card(bystander)).toMatchObject({
      zone: "board",
      location: "battlefield:1",
      damage: 0,
    });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.playerOne.state.points).toBe(0);
    expect(game.playerTwo.state.points).toBe(0);
  });
  it("enforces Tank damage order and lethal allocation before spreading damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-049-298" }] },
        p2: {
          board: [
            { cardId: "ogn-054-298", location: "battlefield:0" },
            { cardId: baseUnit, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-049-298"),
      tank = game.id("p2", "ogn-054-298"),
      other = game.id("p2", baseUnit, "board");
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    game.playerOne.assignDamage([tank, other]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [tank]: 4, [other]: 1 });
  });
  it("stunned defenders deal no combat damage and survivors force attackers to recall", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: baseUnit }, ...runes(2, "ogn-042-298")], hand: ["ogn-050-298"] },
        p2: { board: [{ cardId: "ogn-142-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", baseUnit, "board"),
      defender = game.id("p2", "ogn-142-298");
    game.playerOne.energy(2);
    game.playerOne.power("ogn-042-298");
    game.playerOne.play(game.id("p1", "ogn-050-298"), { targets: [[defender]] });
    game.resolveChain();
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(attacker)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
      damage: 0,
    });
    expect(game.state.cards[defender]).toMatchObject({ damage: 0, stunned: true });
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.battlefields[0].controller).toBe("p2");
  });
  it("draws instead of the final conquer point, then wins after scoring both battlefields", () => {
    const game = new RiftboundTestEngine(
      { p1: { points: 7, board: [{ cardId: baseUnit }, { cardId: baseUnit }] } },
      fields,
    );
    const attackers = game.ids("p1", baseUnit, "board");
    game.playerOne.move([attackers[0]], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(7);
    expect(game.playerOne.state.hand).toHaveLength(1);
    game.playerOne.move([attackers[1]], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.state.winner).toBe("p1");
  });
  it("scores a held battlefield on the next turn and permits a final hold point", () => {
    const game = new RiftboundTestEngine(
      { p1: { points: 7, board: [{ cardId: baseUnit, location: "battlefield:0" }] } },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.winner).toBe("p1");
  });
});

describe("burnout and choices", () => {
  it("recycles trash, gives the opponent one point, and finishes drawing", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-114-298"],
        deck: [],
        trash: Array<string>(4).fill(baseUnit),
        board: runes(6, "ogn-089-298"),
      },
    });
    game.playerOne.energy(6);
    game.playerOne.power("ogn-089-298");
    game.playerOne.play(game.id("p1", "ogn-114-298"));
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(4);
    expect(game.playerTwo.state.points).toBe(1);
  });
  it("finishes rather than looping when both deck and trash are empty", () => {
    const game = new RiftboundTestEngine({ p2: { deck: [] } });
    game.playerOne.endTurn();
    expect(game.state.winner).toBe("p1");
    expect(game.playerOne.state.points).toBe(8);
  });
  it("finalizes Dark Child's optional rune targets before ending-phase resolution", () => {
    const game = new RiftboundTestEngine({ p1: { legend: "ogs-017-024", board: runes(3) } });
    game.playerOne.energy(3);
    game.playerOne.endTurn();
    expect(game.state.prompt?.type).toBe("targets");
    const selected = game.ids("p1", rune, "board").slice(0, 2);
    game.playerOne.chooseTargets([selected]);
    expect(selected.every((id) => !game.card(id).ready)).toBe(true);
    game.resolveChain();
    expect(game.state.turnPlayer).toBe("p2");
    expect(selected.every((id) => game.card(id).ready)).toBe(true);
  });
});

describe("hidden cards and pending effects", () => {
  it("hides for power, waits until a later turn, then reveals a unit with Reaction timing for free", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-135-298"],
          board: [{ cardId: baseUnit, location: "battlefield:0" }, ...runes(1)],
        },
        p2: { board: [{ cardId: baseUnit }] },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-135-298");
    game.playerOne.power(rune);
    game.playerOne.hide(hidden, "battlefield:0");
    expect(game.playerOne.state.finalized).toBe(0);
    game.playerOne.expectFailure({ type: "play", card: hidden });
    game.playerOne.endTurn();
    game.playerTwo.move([game.id("p2", baseUnit, "board")], "battlefield:0");
    game.pass();
    game.playerOne.play(hidden);
    expect(game.card(hidden)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(game.state.showdown?.focus).toBe("p2");
  });
  it("restricts hidden spell choices to their battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-057-298"],
          board: [
            { cardId: baseUnit, location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
            ...runes(1),
          ],
        },
        p2: { board: [{ cardId: baseUnit }] },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-057-298");
    game.playerOne.power(rune);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([game.id("p2", baseUnit, "board")], "battlefield:0");
    game.pass();
    game.playerOne.expectFailure({
      type: "play",
      card: hidden,
      targets: [[game.id("p1", "ogn-049-298")]],
    });
    game.playerOne.play(hidden, { targets: [[game.id("p1", baseUnit, "board")]] });
    game.resolveChain();
    expect(game.might(game.id("p1", baseUnit, "board"))).toBe(7);
  });
  it("trashes hidden cards when their controller loses the battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-135-298"],
          board: [{ cardId: baseUnit, location: "battlefield:0" }, ...runes(1)],
        },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-135-298");
    game.playerOne.power(rune);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.move([game.id("p1", baseUnit, "board")], "p1:base");
    expect(game.card(hidden).zone).toBe("trash");
  });
  it("lets a player recycle the predicted top card without drawing or burning out", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-171-298"], deck: [baseUnit, "ogn-088-298"], board: runes(2) },
    });
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "ogn-171-298"));
    game.resolveChain();
    const top = game.playerOne.state.deck[0];
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      options: [top],
      min: 0,
      max: 1,
    });
    game.playerOne.chooseCards([top]);
    expect(game.playerOne.state.deck.at(-1)).toBe(top);
    expect(game.playerTwo.state.points).toBe(0);
  });
  it("allows mandatory triggers with Deflect costs to be declined", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-234-298"], board: runes(8, "ogn-214-298") },
      p2: { board: [{ cardId: "ogn-013-298" }] },
    });
    game.playerOne.energy(8);
    game.playerOne.power("ogn-214-298", 2);
    game.playerOne.play(game.id("p1", "ogn-234-298"));
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[game.id("p2", "ogn-013-298")]], { payCost: false });
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p2", "ogn-013-298")).zone).toBe("board");
  });
  it("lets rune abilities fund the cost of a pending trigger", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-234-298"], board: runes(8, "ogn-214-298") },
      p2: { board: [{ cardId: "ogn-013-298" }] },
    });
    game.playerOne.energy(8);
    game.playerOne.power("ogn-214-298", 2);
    game.playerOne.play(game.id("p1", "ogn-234-298"));
    game.playerOne.power("ogn-214-298");
    game.playerOne.chooseTargets([[game.id("p2", "ogn-013-298")]]);
    game.resolveChain();
    expect(game.card(game.id("p2", "ogn-013-298")).zone).toBe("trash");
  });
  it("fires Temporary as a reactable trigger before scoring", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-274-298", location: "battlefield:0" }] } },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.chain).toHaveLength(1);
    expect(game.playerOne.state.points).toBe(0);
    game.resolveChain();
    expect(game.card(game.id("p1", "ogn-274-298")).zone).toBe("removed");
    expect(game.playerOne.state.points).toBe(0);
  });
  it("resolves death triggers before awarding battlefield control", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: baseUnit }] },
        p2: { board: [{ cardId: "ogn-096-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", baseUnit, "board"),
      defender = game.id("p2", "ogn-096-298");
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.state.chain).toHaveLength(1);
    expect(game.playerOne.state.points).toBe(0);
    game.resolveChain();
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("retains Legion eligibility from a countered spell", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogs-022-024", "ogn-012-298"], board: [...runes(10), { cardId: baseUnit }] },
      p2: { hand: ["ogn-064-298"], board: runes(3, "ogn-042-298") },
    });
    game.playerOne.energy(8);
    game.playerOne.play(game.id("p1", "ogs-022-024"), {
      targets: [[game.id("p1", baseUnit, "board")]],
    });
    game.pass();
    game.playerTwo.energy(3);
    game.playerTwo.power("ogn-042-298", 2);
    game.playerTwo.play(game.id("p2", "ogn-064-298"), {
      targets: [[game.id("p1", "ogs-022-024")]],
    });
    game.resolveChain();
    expect(game.playerOne.state.finalized).toBe(1);
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "ogn-012-298"));
    expect(game.playerOne.state.energy).toBe(0);
  });
});

it("mistargets a hidden permanent's play trigger if its source leaves the board", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-097-298"],
        board: [{ cardId: baseUnit, location: "battlefield:0" }, ...runes(1)],
      },
      p2: {
        hand: ["ogn-133-298"],
        board: [{ cardId: baseUnit }, { cardId: "ogs-001-024" }, ...runes(1)],
      },
    },
    fields,
  );
  const fae = game.id("p1", "ogn-097-298");
  game.playerOne.power(rune);
  game.playerOne.hide(fae, "battlefield:0");
  game.playerOne.endTurn();
  const target = game.id("p2", baseUnit, "board");
  game.playerTwo.move([target], "battlefield:0");
  game.pass();
  game.playerOne.play(fae);
  game.playerOne.chooseTargets([[target]]);
  game.pass();
  game.playerTwo.energy(1);
  game.playerTwo.play(game.id("p2", "ogn-133-298"));
  game.resolveChain();
  expect(game.card(fae).zone).toBe("trash");
  expect(game.might(target)).toBe(4);
});
