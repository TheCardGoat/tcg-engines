import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  activatedAbilities,
  projectGame,
  keyword,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const investigator = "unl-135-219",
  gardens = "unl-213-219",
  grim = "unl-095-219",
  poppy = "unl-116-219",
  horror = "unl-117-219",
  tusk = "unl-126-219",
  bloom = "unl-136-219",
  voidreaver = "unl-201-219",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  takeover = "sfd-202-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function priority(game: RiftboundTestEngine, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
}

function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  priority(game, player);
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function fight(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 40 && game.state.showdown; i++) {
    const p = game.state.prompt;
    if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(`Unexpected ${p.type}`);
    else game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.showdown).toBeUndefined();
}
function attack(game: RiftboundTestEngine, cards: string[], player: PlayerId = "p1") {
  game.asPlayer(player).move(cards, "battlefield:0");
  game.settle({ triggerOrder: "listed" });
}
describe("Insightful Investigator", () => {
  it("finalizes its opponent target without revealing the hand or paying its later XP cost", () => {
    const game = setup({ hand: [investigator], xp: 2 }, { hand: [small, discipline] });
    cast(game, investigator);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      candidates: [["p2"]],
    });
    expect(game.state.events.filter((event) => event.type === "revealed")).toEqual([]);
    expect(game.state.players.p1.xp).toBe(2);
    const before = game.state;
    for (const target of ["p1", game.id("p2", small, "hand")])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[target]] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    const action = { type: "chooseTargets" as const, targets: [["p2"]] },
      resumed = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(resumed.state).toEqual(game.state);
    expect(game.state.events.filter((event) => event.type === "revealed")).toEqual([]);
    expect(game.state.players.p1.xp).toBe(2);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((event) => event.type === "revealed")).toHaveLength(2);
    expect(game.state.prompt).toMatchObject({ type: "effectPayment", xpCost: 2 });
    expect(game.state.players.p1.xp).toBe(2);
  });
  it("permits no reaction between revealing the hand and the resolution-time XP decision", () => {
    const game = setup({ hand: [investigator, retreat], xp: 2 }, { hand: [small] });
    cast(game, investigator);
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    game.settle({ triggerOrder: "listed" });
    const before = game.state;
    expect(game.state.prompt?.type).toBe("effectPayment");
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", retreat, "hand"),
        targets: [[game.id("p1", investigator, "board")]],
      }).ok,
    ).toBe(false);
    expect(game.attempt("p2", { type: "pass" }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "payEffect", pay: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.xp).toBe(2);
    expect(game.state.players.p2.hand).toEqual(before.players.p2.hand);
  });
  function inspect(xp = 2) {
    const game = setup({ hand: [investigator], xp }, { hand: [small, discipline], deck: [big] });
    cast(game, investigator);
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    game.settle({ triggerOrder: "listed" });
    return game;
  }
  it("reveals the opponent's hand before asking for XP, even if declined", () => {
    const game = inspect();
    expect(game.state.prompt).toMatchObject({ type: "effectPayment", xpCost: 2 });
    const hand = game.playerTwo.state.hand;
    expect(
      projectGame(game.state, "p1")
        .events.filter((e) => e.type === "revealed")
        .map((e) => e.card),
    ).toEqual(hand);
    game.playerOne.payEffect(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(2);
    expect(game.playerTwo.state.hand).toEqual(hand);
    expect(game.playerTwo.state.deck).toHaveLength(1);
  });
  it("spends XP during resolution, then chooses a revealed card to discard and replaces it", () => {
    const game = inspect();
    const discarded = game.id("p2", discipline);
    game.playerOne.payEffect(true);
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1", public: true });
    game.playerOne.chooseCards([discarded]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(discarded).zone).toBe("trash");
    expect(game.playerTwo.state.hand).toHaveLength(2);
    expect(game.playerTwo.state.hand).toContain(game.id("p2", big));
    expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(2);
  });
  it("rejects an unaffordable payment atomically and suggests declining", () => {
    const game = inspect(1),
      before = game.state;
    game.playerOne.expectFailure({ type: "payEffect", pay: true });
    expect(game.state).toEqual(before);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(actions).toContainEqual({ type: "payEffect", pay: false });
    expect(actions).not.toContainEqual({ type: "payEffect", pay: true });
  });
  it("resumes the XP payment from JSON without changing whose hand is chosen", () => {
    const game = inspect();
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "payEffect",
      pay: true,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.state.players.p1.xp).toBe(0);
    expect(result.state.prompt).toMatchObject({
      type: "selectCards",
      options: game.playerTwo.state.hand,
    });
  });
  it("retains its play trigger if the Investigator is returned first", () => {
    const game = setup({ hand: [investigator, retreat], xp: 2 }, { hand: [small] });
    fund(game, investigator);
    game.act("p1", { type: "play", card: game.id("p1", investigator) });
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    cast(game, retreat, [[game.id("p1", investigator)]]);
    expect(game.card(game.id("p1", investigator)).zone).toBe("hand");
    expect(game.state.prompt?.type).toBe("effectPayment");
    game.playerOne.payEffect(true);
    game.playerOne.chooseCards([game.id("p2", small)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
  });
});
describe("Gardens of Becoming", () => {
  it("grants its exhaust ability to units here, excluding base units and legends", () => {
    const game = setup(
      {
        legend: voidreaver,
        board: [{ cardId: small, location: "battlefield:0" }, { cardId: unit }],
      },
      {},
      gardens,
    );
    const id = game.id("p1", small),
      option = activatedAbilities(game.state, game.card(id)).find(
        (o) => o.id === "battlefield:battlefield:0:0",
      );
    expect(option).toBeDefined();
    expect(activatedAbilities(game.state, game.card(game.id("p1", unit, "board")))).toEqual([]);
    expect(
      activatedAbilities(game.state, game.card(game.id("p1", voidreaver))).some((o) =>
        String(o.id).startsWith("battlefield:"),
      ),
    ).toBe(false);
    game.playerOne.activate(id, option!.id);
    expect(game.card(id).ready).toBe(false);
    expect(game.playerOne.state.xp).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(1);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: option!.id });
  });
  it("removes the granted ability as soon as a unit moves away", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      gardens,
    );
    const id = game.id("p1", small);
    cast(game, retreat, [[id]]);
    cast(game, small);
    expect(activatedAbilities(game.state, game.card(id))).toEqual([]);
    game.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: "battlefield:battlefield:0:0",
    });
  });
  it("lets the opponent use the same grant on their own turn", () => {
    const game = setup({}, { board: [{ cardId: small, location: "battlefield:0" }] }, gardens);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const id = game.id("p2", small);
    game.playerTwo.activate(id, "battlefield:battlefield:0:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.xp).toBe(1);
    expect(game.playerOne.state.xp ?? 0).toBe(0);
  });
  it("resolves a finalized grant after its unit leaves", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      gardens,
    );
    const id = game.id("p1", small);
    game.playerOne.activate(id, "battlefield:battlefield:0:0");
    cast(game, retreat, [[id]]);
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.xp).toBe(1);
  });
});
describe("Grim Resolve's delayed reward", () => {
  it("gives three Might and gains XP after the chosen unit survives a combat", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board");
    cast(game, grim, [[id]]);
    expect(game.might(id)).toBe(7);
    attack(game, [id]);
    fight(game);
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("does not reward a different surviving unit when the chosen unit dies", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: small }, { cardId: big }] },
      { board: [{ cardId: unit, buff: 2, location: "battlefield:0" }] },
    );
    const id = game.id("p1", small);
    cast(game, grim, [[id]]);
    attack(game, [id, game.id("p1", big)]);
    fight(game);
    expect(game.card(id).zone).toBe("trash");
    expect(game.playerOne.state.xp ?? 0).toBe(0);
  });
  it("expires the reward at end of turn", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board");
    cast(game, grim, [[id]]);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    attack(game, [id]);
    fight(game);
    expect(game.playerOne.state.xp ?? 0).toBe(0);
  });
  it("keeps the XP reward with the spell controller after the unit is stolen", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: unit }] },
      { hand: [takeover], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board"),
      spell = game.id("p2", takeover);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.power(runes.mind);
    game.playerTwo.hide(spell, "battlefield:0");
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, grim, [[id]]);
    attack(game, [id]);
    priority(game, "p2");
    game.playerTwo.play(spell, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    fight(game);
    expect(game.card(id).controller).toBe("p2");
    expect(game.playerOne.state.xp).toBe(2);
    expect(game.playerTwo.state.xp ?? 0).toBe(0);
  });
});
describe("Poppy, Paragon", () => {
  for (const points of [4, 5, 7])
    it(`checks opponent score ${points} at its play event`, () => {
      const game = setup({ hand: [poppy] }, { points });
      cast(game, poppy);
      const id = game.id("p1", poppy);
      expect(game.card(id).ready).toBe(points >= 5);
      expect(game.playerOne.state.xp ?? 0).toBe(points >= 5 ? 3 : 0);
    });
});
describe("Megatusk", () => {
  it("spends XP to grant Ganking to its current friendly units here for the turn", () => {
    const game = setup({
      xp: 3,
      board: [
        { cardId: tusk, location: "battlefield:0" },
        { cardId: small, location: "battlefield:0" },
        { cardId: unit },
      ],
    });
    const id = game.id("p1", tusk);
    game.playerOne.activate(id, 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    for (const target of [id, game.id("p1", small)])
      expect(keyword(game.state, game.card(target), "ganking")).toBe(1);
    expect(keyword(game.state, game.card(game.id("p1", unit, "board")), "ganking")).toBe(0);
    game.playerOne.move([game.id("p1", small)], "battlefield:1");
    fight(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(id), "ganking")).toBe(0);
  });
  it("rejects spending more XP than available", () => {
    const game = setup({ xp: 2, board: [{ cardId: tusk }] });
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", tusk), ability: 0 });
  });
});
describe("Scryer's Bloom", () => {
  it("enters exhausted and cannot immediately activate", () => {
    const game = setup({ hand: [bloom] });
    cast(game, bloom);
    const id = game.id("p1", bloom);
    expect(game.card(id).ready).toBe(false);
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, costs: [[id]] });
  });
  it("exhausts then kills itself, predicts two privately, draws, and gains XP", () => {
    const game = setup({ board: [{ cardId: bloom }], deck: [small, unit, big] });
    const id = game.id("p1", bloom),
      deck = game.playerOne.state.deck;
    game.playerOne.energy(1);
    game.playerOne.activate(id, 0, { costs: [[id]], costOrder: ["exhaust", 0] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: deck.slice(0, 2) });
    expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
    game.playerOne.chooseCards([], { order: [deck[1], deck[0]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual([deck[1]]);
    expect(game.playerOne.state.deck).toEqual([deck[0], deck[2]]);
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("rejects killing the source before paying its exhaust cost", () => {
    const game = setup({ board: [{ cardId: bloom }] });
    game.playerOne.energy(1);
    const id = game.id("p1", bloom),
      before = game.state;
    game.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 0,
      costs: [[id]],
      costOrder: [0, "exhaust"],
    });
    expect(game.state).toEqual(before);
  });
});
describe("Voidreaver", () => {
  it("gains one XP per won combat even with multiple surviving friendly units", () => {
    const game = setup(
      { legend: voidreaver, board: [{ cardId: unit }, { cardId: big }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    attack(game, [game.id("p1", unit, "board"), game.id("p1", big)]);
    fight(game);
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("can spend one XP to buff an enemy unit", () => {
    const game = setup({ legend: voidreaver, xp: 1 }, { board: [{ cardId: small }] });
    const id = game.id("p2", small),
      legend = game.id("p1", voidreaver);
    game.playerOne.activate(legend, 0, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).buff).toBe(1);
    expect(game.card(legend).ready).toBe(false);
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("spends two XP to move an exhausted battlefield unit to base", () => {
    const game = setup({
      legend: voidreaver,
      xp: 2,
      board: [{ cardId: small, ready: false, location: "battlefield:0" }],
    });
    const id = game.id("p1", small);
    game.playerOne.activate(game.id("p1", voidreaver), 1, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.events).toContainEqual(expect.objectContaining({ type: "moved", card: id }));
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("cannot choose a ready unit for its move ability", () => {
    const game = setup({
      legend: voidreaver,
      xp: 2,
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", voidreaver),
      ability: 1,
      targets: [[game.id("p1", small)]],
    });
  });
});
describe("Arachnoid Horror", () => {
  it.each([0, 1, 2])(
    "permits itself at a battlefield with %i enemies only when one is alone",
    (count) => {
      const game = setup(
        { hand: [horror] },
        {
          board: Array.from({ length: count }, () => ({
            cardId: small,
            location: "battlefield:0" as const,
          })),
        },
      );
      fund(game, horror);
      expect(
        game.attempt("p1", { type: "play", card: game.id("p1", horror), location: "battlefield:0" })
          .ok,
      ).toBe(count === 1);
    },
  );
  it("grants the same permission to friendly units from anywhere on the board", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: horror }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, unit);
    const id = game.id("p1", unit, "hand");
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.card(id).location).toBe("battlefield:0");
  });
  it("does not grant Reaction timing", () => {
    const game = setup(
      { hand: [horror, discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, horror);
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p1", unit, "board")]] });
    priority(game, "p1");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", horror),
      location: "battlefield:0",
    });
  });
});

describe("XP ability boundary cases", () => {
  it("does not draw a replacement when Investigator cannot choose a card from an empty hand", () => {
    const game = setup({ hand: [investigator], xp: 2 }, { hand: [], deck: [small] });
    cast(game, investigator);
    game.act("p1", { type: "chooseTargets", targets: [["p2"]] });
    game.settle({ triggerOrder: "listed" });
    game.act("p1", { type: "payEffect", pay: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p2.hand).toEqual([]);
    expect(game.state.players.p2.deck).toHaveLength(1);
    expect(game.state.players.p1.xp).toBe(0);
  });
  it("lets Heimerdinger borrow a friendly unit's Gardens exhaust ability", () => {
    const heimer = "ogn-111-298";
    const game = setup(
      { board: [{ cardId: heimer }, { cardId: small, location: "battlefield:0" }] },
      {},
      gardens,
    );
    const id = game.id("p1", heimer);
    const option = activatedAbilities(game.state, game.card(id)).find((o) =>
      o.ability.effects.some((e) => e.type === "gainXp"),
    );
    expect(option).toBeDefined();
    game.playerOne.activate(id, option!.id);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(1);
    expect(game.card(game.id("p1", small)).ready).toBe(true);
  });
  it("rewards each combat the chosen unit wins during the same turn", () => {
    const vi = "ogn-036-298",
      wallop = "ogn-146-298";
    const game = setup(
      { hand: [grim, wallop], board: [{ cardId: vi }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const id = game.id("p1", vi);
    cast(game, grim, [[id]]);
    attack(game, [id]);
    fight(game);
    expect(game.playerOne.state.xp).toBe(2);
    cast(game, wallop, [[id]]);
    game.playerOne.move([id], "battlefield:1");
    fight(game);
    expect(game.playerOne.state.xp).toBe(4);
  });
  it("does not carry Grim Resolve's reward across a hand-and-replay incarnation", () => {
    const wallop = "ogn-146-298";
    const game = setup(
      { hand: [grim, retreat, wallop], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board");
    cast(game, grim, [[id]]);
    cast(game, retreat, [[id]]);
    cast(game, unit);
    cast(game, wallop, [[id]]);
    attack(game, [id]);
    fight(game);
    expect(game.card(id).zone).toBe("board");
    expect(game.playerOne.state.xp ?? 0).toBe(0);
  });
  it("Poppy still grants XP if she leaves before her qualified play trigger resolves", () => {
    const game = setup({ hand: [poppy, retreat] }, { points: 5 });
    fund(game, poppy);
    const id = game.id("p1", poppy);
    game.playerOne.play(id);
    cast(game, retreat, [[id]]);
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.xp).toBe(3);
  });
  it.each([1, 2])("Scryer's Bloom can recycle %i inspected cards", (count) => {
    const game = setup({ board: [{ cardId: bloom }], deck: [small, unit, big] });
    game.playerOne.energy(1);
    const id = game.id("p1", bloom),
      original = game.playerOne.state.deck;
    game.playerOne.activate(id, 0, { costs: [[id]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards(original.slice(0, count));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual([original[count]]);
    expect(new Set(game.playerOne.state.deck)).toEqual(
      new Set(original.filter((_, index) => index !== count)),
    );
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("Arachnoid Horror still obeys a battlefield's ban on playing units", () => {
    const game = setup(
      { hand: [horror] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
      "sfd-216-221",
    );
    fund(game, horror);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", horror),
      location: "battlefield:0",
    });
  });
});
