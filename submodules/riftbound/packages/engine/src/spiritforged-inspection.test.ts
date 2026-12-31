import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const smith = "sfd-041-221",
  ornn = "sfd-058-221",
  reksai = "sfd-170-221",
  burrower = "sfd-187-221";
const unit = "ogn-219-298",
  gear = "sfd-095-221",
  otherGear = "sfd-161-221",
  big = "ogn-088-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(game: RiftboundTestEngine, id: string, targets: string[][] = []) {
  fund(game, id);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, cards: string[], player: PlayerId = "p1") {
  game.asPlayer(player).chooseCards(cards);
  game.settle({ triggerOrder: "listed" });
}
const events = (game: RiftboundTestEngine, type: string) =>
  game.state.events.filter((e) => e.type === type);
function move(game: RiftboundTestEngine, card: string) {
  game.playerOne.move([card], "battlefield:0");
}
function accept(game: RiftboundTestEngine, payCost = true, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([], { payCost });
  game.settle({ triggerOrder: "listed" });
}
function attack(deck: string[], extras: PlayerFixture = {}) {
  const game = setup(
    { deck, board: [{ cardId: reksai }], ...extras },
    { board: [{ cardId: big, location: "battlefield:0" }] },
  );
  move(game, game.id("p1", reksai, "board"));
  return game;
}
describe("Apprentice Smith", () => {
  it("reveals and draws a gear when moving, but waits for responses", () => {
    const game = setup({ deck: [gear, unit], board: [{ cardId: smith }] });
    const [top, next] = game.playerOne.state.deck;
    move(game, game.id("p1", smith, "board"));
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual([top]);
    expect(game.playerOne.state.deck).toEqual([next]);
    expect(events(game, "draw")).toHaveLength(1);
    expect(events(game, "revealed")).toEqual([
      expect.objectContaining({ card: top, cardId: gear }),
    ]);
  });
  it("recycles a non-gear instead of drawing the next card", () => {
    const game = setup({ deck: [unit, gear], board: [{ cardId: smith }] });
    const [top, next] = game.playerOne.state.deck;
    move(game, game.id("p1", smith, "board"));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toEqual([next, top]);
    expect(events(game, "draw")).toEqual([]);
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("inspects an empty deck without burnout", () => {
    const game = setup({ deck: [], board: [{ cardId: smith }] });
    move(game, game.id("p1", smith, "board"));
    game.settle({ triggerOrder: "listed" });
    expect(events(game, "burnout")).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
  });
  it("also triggers when a spell moves it to base", () => {
    const game = setup({
      hand: ["ogn-173-298"],
      deck: [gear],
      board: [{ cardId: smith, location: "battlefield:0" }],
    });
    const id = game.id("p1", smith, "board"),
      top = game.playerOne.state.deck[0];
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[id]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).location).toBe("p1:base");
    expect(game.playerOne.state.hand).toEqual([top]);
  });
  it("honors Shaco's replacement without recycling or drawing a replacement card", () => {
    const game = setup({ deck: ["ogn-194-298", gear], board: [{ cardId: smith }] });
    const [top, next] = game.playerOne.state.deck;
    move(game, game.id("p1", smith, "board"));
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(top, "banish");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(top).zone).toBe("banished");
    expect(game.playerOne.state.deck).toEqual([next]);
    expect(events(game, "recycled")).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
  });
});
describe("Ornn, Blacksmith", () => {
  it("privately looks at four, publicly reveals only the chosen gear, draws it, and recycles the rest", () => {
    const game = setup({ hand: [ornn], deck: [unit, gear, big, otherGear, unit] });
    const original = game.playerOne.state.deck;
    cast(game, ornn);
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 4),
      options: [original[1], original[3]],
      optional: true,
    });
    expect(projectGame(game.state, "p1").choiceCards).toHaveLength(4);
    for (const viewer of ["p2", undefined] as const) {
      expect(projectGame(game.state, viewer).choiceCards).toBeUndefined();
      expect(projectGame(game.state, viewer).events.filter((e) => e.type === "revealed")).toEqual(
        [],
      );
    }
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[0]] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[1], original[3]] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [original[1]] });
    choose(game, [original[3]]);
    expect(game.playerOne.state.hand).toEqual([original[3]]);
    expect(game.playerOne.state.deck[0]).toBe(original[4]);
    expect(new Set(game.playerOne.state.deck.slice(1))).toEqual(new Set(original.slice(0, 3)));
    expect(events(game, "draw")).toHaveLength(1);
    expect(projectGame(game.state, "p2").events.filter((e) => e.type === "revealed")).toEqual([
      expect.objectContaining({ card: original[3], cardId: otherGear }),
    ]);
  });
  it("can decline even a sole gear and recycle everything without revealing it", () => {
    const game = setup({ hand: [ornn], deck: [gear] });
    const top = game.playerOne.state.deck[0];
    cast(game, ornn);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    choose(game, []);
    expect(game.playerOne.state.deck).toEqual([top]);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(events(game, "revealed")).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
    expect(events(game, "burnout")).toEqual([]);
  });
  it.each([{ deck: [] }, { deck: [unit] }, { deck: [gear] }])(
    "handles a short inspection without burnout ($deck)",
    ({ deck }) => {
      const game = setup({ hand: [ornn], deck });
      cast(game, ornn);
      if (game.state.prompt?.type === "inspectDeck") choose(game, [game.playerOne.state.deck[0]]);
      expect(events(game, "burnout")).toEqual([]);
      expect(events(game, "draw")).toHaveLength(deck.includes(gear) ? 1 : 0);
    },
  );
  it("triggers on hold as well as play", () => {
    const game = setup({
      deck: [unit, gear, big, unit, unit],
      board: [{ cardId: ornn, location: "battlefield:0" }],
    });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const chosen = game.playerOne.state.deck.find((id) => game.card(id).cardId === gear)!;
    choose(game, [chosen]);
    expect(game.playerOne.state.hand).toContain(chosen);
    expect(events(game, "revealed")).toEqual([expect.objectContaining({ card: chosen })]);
  });
  it("preserves a private selection through JSON serialization", () => {
    const game = setup({ hand: [ornn], deck: [unit, gear] });
    const chosen = game.playerOne.state.deck[1];
    cast(game, ornn);
    const action = { type: "chooseCards" as const, cards: [chosen] };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
describe("Rek'Sai, Swarm Queen", () => {
  it("may decline the attack trigger before revealing anything", () => {
    const game = attack([unit, gear]);
    const original = game.playerOne.state.deck;
    accept(game, false);
    expect(game.playerOne.state.deck).toEqual(original);
    expect(events(game, "revealed")).toEqual([]);
  });
  it("reveals publicly, recycles the unchosen card, and charges full costs before playing", () => {
    const game = attack([big, gear, unit]);
    const [chosen, recycled, next] = game.playerOne.state.deck;
    accept(game);
    expect(
      projectGame(game.state, "p2")
        .events.filter((e) => e.type === "revealed")
        .map((e) => e.card),
    ).toEqual([chosen, recycled]);
    choose(game, [chosen]);
    expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
    expect(game.playerOne.state.deck).toEqual([next, recycled]);
    expect(game.playerOne.state.hand).toEqual([]);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    fund(game, big);
    const actions = [...suggestedActions(game.state, "p1")];
    for (const location of ["p1:base", "battlefield:0"] as const) {
      expect(game.attempt("p1", { type: "play", card: chosen, location }).ok).toBe(true);
      expect(actions).toContainEqual(
        expect.objectContaining({ type: "play", card: chosen, location }),
      );
    }
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:1" });
    game.playerOne.play(chosen, { location: "battlefield:0" });
    expect(game.card(chosen)).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("can choose the normal base location instead of the attacked battlefield", () => {
    const game = attack([unit]);
    const chosen = game.playerOne.state.deck[0];
    accept(game);
    choose(game, [chosen]);
    fund(game, unit);
    game.playerOne.play(chosen);
    expect(game.card(chosen).location).toBe("p1:base");
  });
  it("can decline the revealed cards and recycle both", () => {
    const game = attack([unit, gear, big]);
    const original = game.playerOne.state.deck;
    accept(game);
    choose(game, []);
    expect(game.playerOne.state.deck[0]).toBe(original[2]);
    expect(new Set(game.playerOne.state.deck.slice(1))).toEqual(new Set(original.slice(0, 2)));
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
  });
  it("leaves a chosen unplayable card banished", () => {
    const game = attack([big]);
    const chosen = game.playerOne.state.deck[0];
    accept(game);
    choose(game, [chosen]);
    game.playerOne.cancelPlay();
    expect(game.card(chosen).zone).toBe("banished");
    expect(events(game, "burnout")).toEqual([]);
  });
  it("plays gear only at base despite the optional unit location", () => {
    const game = attack([gear]);
    const chosen = game.playerOne.state.deck[0];
    accept(game);
    choose(game, [chosen]);
    fund(game, gear);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    game.playerOne.play(chosen);
    expect(game.card(chosen).location).toBe("p1:base");
  });
  it("still permits a normal play when Rek'Sai leaves before the attack trigger resolves", () => {
    const game = attack([unit], {
      hand: ["ogn-104-298"],
      deck: [unit],
      board: [{ cardId: reksai }],
    });
    const chosen = game.playerOne.state.deck[0],
      source = game.id("p1", reksai, "board");
    game.playerOne.chooseTargets([], { payCost: true });
    cast(game, "ogn-104-298", [[source]]);
    expect(game.card(source).zone).toBe("hand");
    choose(game, [chosen]);
    fund(game, unit);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    game.playerOne.play(chosen);
    expect(game.card(chosen).location).toBe("p1:base");
  });
  it("preserves optional placement and exact results through a saved pending play", () => {
    const game = attack([unit]);
    const chosen = game.playerOne.state.deck[0];
    accept(game);
    choose(game, [chosen]);
    fund(game, unit);
    const action = { type: "play" as const, card: chosen, location: "battlefield:0" as const };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("Warden blocks the optional battlefield while permitting base", () => {
    const game = setup(
      { deck: [unit], board: [{ cardId: reksai }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: "ogn-070-298", location: "battlefield:1" },
        ],
      },
    );
    const chosen = game.playerOne.state.deck[0];
    move(game, game.id("p1", reksai));
    accept(game);
    choose(game, [chosen]);
    fund(game, unit);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    game.playerOne.play(chosen);
    expect(game.card(chosen).location).toBe("p1:base");
  });
});
describe("Void Burrower", () => {
  function conquer() {
    const game = setup({ legend: burrower, deck: [unit, gear, big], board: [{ cardId: unit }] });
    move(game, game.id("p1", unit, "board"));
    game.pass();
    game.pass();
    return game;
  }
  it("exhausts the legend at trigger finalization before revealing on resolution", () => {
    const game = conquer();
    const legend = game.id("p1", burrower),
      [chosen, recycled, next] = game.playerOne.state.deck;
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.card(legend).ready).toBe(false);
    expect(events(game, "revealed")).toEqual([]);
    game.settle({ triggerOrder: "listed" });
    choose(game, [chosen]);
    expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
    expect(game.playerOne.state.deck).toEqual([next, recycled]);
    fund(game, unit);
    game.playerOne.play(chosen);
    expect(game.card(chosen).location).toBe("p1:base");
  });
  it("may decline without exhausting or revealing", () => {
    const game = conquer();
    const original = game.playerOne.state.deck;
    accept(game, false);
    expect(game.card(game.id("p1", burrower)).ready).toBe(true);
    expect(game.playerOne.state.deck).toEqual(original);
    expect(events(game, "revealed")).toEqual([]);
  });
  it("cannot pay its exhaust cost again on a second conquest in the same turn", () => {
    const game = setup({
      legend: burrower,
      deck: [unit, gear, big],
      board: [{ cardId: unit }, { cardId: big }],
    });
    move(game, game.id("p1", unit, "board"));
    game.pass();
    game.pass();
    accept(game);
    choose(game, []);
    expect(game.card(game.id("p1", burrower)).ready).toBe(false);
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:1");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    expect(game.state).toEqual(before);
    accept(game, false);
    expect(events(game, "revealedDeck")).toHaveLength(1);
    expect(game.playerOne.state.points).toBe(2);
  });
  it("uses the conquering opponent's legend, deck, and choices on their turn", () => {
    const game = setup({}, { legend: burrower, deck: [gear, unit], board: [{ cardId: unit }] });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const chosen = game.playerTwo.state.deck[0];
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    game.pass();
    accept(game, true, "p2");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    choose(game, [chosen], "p2");
    fund(game, unit, "p2");
    game.playerTwo.play(chosen);
    expect(game.card(chosen)).toMatchObject({
      owner: "p2",
      controller: "p2",
      location: "p2:base",
    });
  });
  it("does not trigger for an opponent's conquer", () => {
    const game = setup({ deck: [unit], board: [{ cardId: unit }] }, { legend: burrower });
    move(game, game.id("p1", unit, "board"));
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(events(game, "revealed")).toEqual([]);
    expect(game.card(game.id("p2", burrower)).ready).toBe(true);
  });
});
