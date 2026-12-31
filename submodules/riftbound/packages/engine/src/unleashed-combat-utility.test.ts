import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, might, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId, Action } from "./index.ts";

const small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  gear = "sfd-078-221",
  bird = "unl-t02",
  sprite = "unl-t07";
const id = (n: number) => `unl-${String(n).padStart(3, "0")}-219`;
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
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    // These scenarios choose base; token-location tests cover the other legal choices.
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}

function play(
  game: RiftboundTestEngine,
  cardId: string,
  extra: Partial<Extract<Action, { type: "play" }>> = {},
) {
  fund(game, cardId);
  game.act("p1", { type: "play", card: game.id("p1", cardId, "hand"), ...extra });
  settle(game);
}
function choose(game: RiftboundTestEngine, targets: string[][], payCost = true) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}
function conquer(game: RiftboundTestEngine, card: string) {
  game.playerOne.move([card], "battlefield:0");
  game.pass();
  game.pass();
  settle(game);
}

describe("Unleashed combat keywords and abilities", () => {
  for (const [n, base, attacking] of [
    [6, 1, 5],
    [24, 4, 6],
  ])
    it(`${id(n)} can accelerate and gains Assault only as an attacker`, () => {
      const game = setup(
        { hand: [id(n)] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      );
      fund(game, id(n));
      game.playerOne.energy(1);
      game.playerOne.power(runes.fury);
      const card = game.id("p1", id(n));
      game.playerOne.play(card, { accelerate: true });
      settle(game);
      expect(game.card(card).ready).toBe(true);
      expect(game.might(card)).toBe(base);
      game.playerOne.move([card], "battlefield:0");
      expect(game.might(card)).toBe(attacking);
      if (n === 24) {
        expect(keyword(game.state, game.card(card), "deflect")).toBe(1);
        expect(keyword(game.state, game.card(card), "ganking")).toBe(1);
      }
    });
  it("Mutated Mouser gains Shield while defending and requires Tank priority", () => {
    const game = setup(
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: id(36), location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const mouser = game.id("p2", id(36)),
      other = game.id("p2", small, "board");
    expect(game.might(mouser)).toBe(1);
    game.playerOne.move([game.id("p1", big)], "battlefield:0");
    expect(game.might(mouser)).toBe(3);
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, mouser] });
    game.playerOne.assignDamage([mouser, other]);
  });
  it("Vault Breaker can grant an enemy temporary Assault and Ganking", () => {
    const game = setup({ hand: [id(10)] }, { board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    play(game, id(10), { targets: [[target]] });
    expect(keyword(game.state, game.card(target), "assault")).toBe(2);
    expect(keyword(game.state, game.card(target), "ganking")).toBe(1);
    expect(game.might(target)).toBe(4);
    end(game);
    expect(keyword(game.state, game.card(target), "assault")).toBe(0);
    expect(keyword(game.state, game.card(target), "ganking")).toBe(0);
  });
  it("Xerath cannot use his ability at base", () => {
    const game = setup({ board: [{ cardId: id(26) }] }, { board: [{ cardId: unit }] });
    game.playerOne.power(runes.fury);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", id(26)),
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
    expect(game.state).toEqual(before);
  });
  it("Xerath can damage a unit at base from a battlefield and pays exhaust immediately", () => {
    const game = setup(
      { board: [{ cardId: id(26), location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    const source = game.id("p1", id(26)),
      target = game.id("p2", unit, "board");
    game.playerOne.power(runes.fury);
    game.playerOne.activate(source, 0, { targets: [[target]] });
    expect(game.card(source).ready).toBe(false);
    expect(game.card(target).damage).toBe(0);
    settle(game);
    expect(game.card(target).damage).toBe(3);
  });
  it("Inviolus Vox chooses a friendly unit on conquest and its bonus expires", () => {
    const game = setup(
      { board: [{ cardId: id(27) }, { cardId: small }] },
      { board: [{ cardId: unit }] },
    );
    const source = game.id("p1", id(27)),
      target = game.id("p1", small, "board");
    conquer(game, source);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    choose(game, [[target]]);
    expect(game.might(target)).toBe(10);
    end(game);
    expect(game.might(target)).toBe(2);
  });
  for (const paid of [false, true])
    it(`Pyke's optional play cost is ${paid ? "paid" : "declined"}`, () => {
      const game = setup({ hand: [id(28)] });
      if (paid) game.playerOne.power(runes.fury);
      play(game, id(28), { payAdditional: paid });
      const card = game.card(game.id("p1", id(28)));
      expect(card.ready).toBe(paid);
      expect(might(game.state, card)).toBe(paid ? 4 : 2);
      expect(keyword(game.state, card, "ganking")).toBe(1);
      end(game);
      expect(game.might(card.id)).toBe(2);
    });
  it("Pyke still pays his optional Fury cost when played from facedown", () => {
    const game = setup({ hand: [id(28)], board: [{ cardId: unit, location: "battlefield:0" }] });
    const pyke = game.id("p1", id(28));
    game.playerOne.power(runes.calm);
    game.playerOne.hide(pyke, "battlefield:0");
    end(game);
    end(game);
    game.playerOne.expectFailure({ type: "play", card: pyke, payAdditional: true });
    game.playerOne.power(runes.fury);
    game.playerOne.play(pyke, { payAdditional: true });
    settle(game);
    expect(game.card(pyke)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.might(pyke)).toBe(4);
  });
});

describe("Unleashed Repeat spells", () => {
  it("Upstage Comedy readies independently chosen units for its paid Repeat", () => {
    const game = setup(
      { hand: [id(9)], board: [{ cardId: unit, ready: false }] },
      { board: [{ cardId: small, ready: false }] },
    );
    const a = game.id("p1", unit, "board"),
      b = game.id("p2", small, "board");
    game.playerOne.energy(2);
    play(game, id(9), { repeat: [0], targets: [[a], [b]] });
    expect(game.card(a).ready).toBe(true);
    expect(game.card(b).ready).toBe(true);
  });
  it("Upstage Comedy cannot repeat without the extra Energy", () => {
    const game = setup({ hand: [id(9)], board: [{ cardId: unit, ready: false }] });
    fund(game, id(9));
    const target = game.id("p1", unit, "board"),
      before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", id(9)),
      repeat: [0],
      targets: [[target], [target]],
    });
    expect(game.state).toEqual(before);
  });
  it("Square Up pays its discard before granting both Assault effects", () => {
    const game = setup({ hand: [id(17), small], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board"),
      discard = game.id("p1", small, "hand");
    fund(game, id(17));
    const action = {
      type: "play" as const,
      card: game.id("p1", id(17)),
      repeat: [0],
      targets: [[target], [target]],
      costs: [[discard]],
    };
    game.playerOne.expectFailure({ ...action, costs: [] });
    game.act("p1", action);
    expect(game.card(discard).zone).toBe("trash");
    expect(keyword(game.state, game.card(target), "assault")).toBe(0);
    settle(game);
    expect(keyword(game.state, game.card(target), "assault")).toBe(8);
    end(game);
    expect(keyword(game.state, game.card(target), "assault")).toBe(0);
  });
  it("Downstage Dramatics can react and draws once for each paid execution", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [id(61)], deck: [small, big] },
    );
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p1", unit, "board")]] });
    if (game.state.priority !== "p2") game.pass();
    game.playerTwo.energy(4);
    game.playerTwo.play(game.id("p2", id(61)), { repeat: [0] });
    settle(game);
    expect(game.playerTwo.state.hand).toEqual([
      game.id("p2", small, "hand"),
      game.id("p2", big, "hand"),
    ]);
  });
  it("Double Trouble privately inspects three, reveals only its drawn unit and recycles the rest", () => {
    const game = setup({ hand: [id(32)], deck: [discipline, small, big, unit] });
    const deck = game.playerOne.state.deck;
    play(game, id(32));
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: deck.slice(0, 3) });
    expect(projectGame(game.state, "p2").prompt).not.toHaveProperty("cards");
    game.playerOne.expectFailure({ type: "chooseCards", cards: [deck[0]] });
    game.playerOne.chooseCards([deck[1]]);
    settle(game);
    expect(game.playerOne.state.hand).toContain(deck[1]);
    expect(game.playerOne.state.deck[0]).toBe(deck[3]);
    expect(new Set(game.playerOne.state.deck.slice(1))).toEqual(new Set([deck[0], deck[2]]));
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      deck[1],
    ]);
  });
  it("Double Trouble repeats with a fresh inspection and independent serialized choices", () => {
    const game = setup({ hand: [id(32)], deck: [small, discipline, big, unit, small, big] });
    const original = game.playerOne.state.deck;
    game.playerOne.energy(2);
    play(game, id(32), { repeat: [0] });
    game.playerOne.chooseCards([original[0]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: original.slice(3, 6) });
    const action = { type: "chooseCards" as const, cards: [original[4]] };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    settle(game);
    expect(restored.ok).toBe(true);
    expect(restored.state).toEqual(game.state);
    expect(game.playerOne.state.hand).toEqual([original[0], original[4]]);
  });
  it("Double Trouble permits declining a unit and handles an empty deck without burnout", () => {
    const game = setup({ hand: [id(32)], deck: [small, big] });
    play(game, id(32));
    game.playerOne.chooseCards([]);
    settle(game);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.playerOne.state.deck).toHaveLength(2);
    const empty = setup({ hand: [id(32)], deck: [] });
    play(empty, id(32));
    expect(empty.state.prompt).toBeUndefined();
    expect(empty.state.events.some((e) => e.type === "burnout")).toBe(false);
  });
});

describe("Unleashed tokens and hold effects", () => {
  it("Frisky Hunter plays an exhausted Bird at its played battlefield", () => {
    const game = setup({ hand: [id(33)], board: [{ cardId: unit, location: "battlefield:0" }] });
    play(game, id(33), { location: "battlefield:0" });
    const token = game.card(game.id("p1", bird));
    expect(token).toMatchObject({ zone: "board", location: "battlefield:0", ready: false });
    expect(might(game.state, token)).toBe(1);
    expect(keyword(game.state, token, "deflect")).toBe(1);
  });
  it("Frisky Hunter cannot create a Bird here after it leaves play", () => {
    const game = setup({
      hand: [id(33), retreat],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    fund(game, id(33));
    const hunter = game.id("p1", id(33));
    game.playerOne.play(hunter, { location: "battlefield:0" });
    cast(game, retreat, [[hunter]]);
    expect(game.ids("p1", bird, "board")).toHaveLength(0);
  });
  it("Enthusiastic Promoter buffs itself and other units here on hold, not conquest", () => {
    const game = setup({ board: [{ cardId: id(43) }, { cardId: small }] });
    const promoter = game.id("p1", id(43));
    conquer(game, promoter);
    expect(game.card(promoter).buff).toBe(0);
    end(game);
    end(game);
    expect(game.card(promoter).buff).toBe(1);
    expect(game.card(game.id("p1", small, "board")).buff).toBe(0);
    expect(keyword(game.state, game.card(promoter), "backline")).toBe(1);
  });
  it("Enthusiastic Promoter does not stack a second buff on already buffed units", () => {
    const game = setup({
      board: [
        { cardId: id(43), location: "battlefield:0", buff: 1 },
        { cardId: small, location: "battlefield:0" },
      ],
    });
    end(game);
    end(game);
    expect(game.card(game.id("p1", id(43))).buff).toBe(1);
    expect(game.card(game.id("p1", small, "board")).buff).toBe(1);
  });
  it("Flurry of Feathers can choose four Birds without a spell on the chain", () => {
    const game = setup({ hand: [id(44)] });
    play(game, id(44), { modes: [1] });
    const tokens = game.ids("p1", bird, "board");
    expect(tokens).toHaveLength(4);
    for (const token of tokens)
      expect(game.card(token)).toMatchObject({ location: "p1:base", ready: false });
  });
  it("Flurry of Feathers can counter an opponent's spell", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: unit }] }, { hand: [id(44)] });
    const target = game.id("p1", unit, "board"),
      spell = game.id("p1", discipline);
    fund(game, discipline);
    game.playerOne.play(spell, { targets: [[target]] });
    fund(game, id(44), "p2");
    game.playerTwo.play(game.id("p2", id(44)), { modes: [0], targets: [[spell]] });
    settle(game);
    expect(game.might(target)).toBe(4);
    expect(game.card(spell).zone).toBe("trash");
    expect(game.ids("p2", bird, "board")).toHaveLength(0);
  });
  it("Trevor creates a ready Sprite here on hold that dies next Beginning Phase", () => {
    const game = setup({ board: [{ cardId: id(48), location: "battlefield:0" }] });
    end(game);
    end(game);
    const first = game.id("p1", sprite, "board");
    expect(game.card(first)).toMatchObject({ ready: true, location: "battlefield:0" });
    expect(game.might(first)).toBe(3);
    end(game);
    end(game);
    expect(game.card(first).zone).toBe("removed");
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
  });
  it("Sprite Burst creates two ready Temporary Sprites at base", () => {
    const game = setup({ hand: [id(69)] });
    play(game, id(69));
    const tokens = game.ids("p1", sprite, "board");
    expect(tokens).toHaveLength(2);
    for (const token of tokens)
      expect(game.card(token)).toMatchObject({ ready: true, location: "p1:base" });
    end(game);
    expect(game.ids("p1", sprite, "board")).toHaveLength(2);
    end(game);
    expect(game.ids("p1", sprite, "board")).toHaveLength(0);
  });
  for (const player of ["p1", "p2"] as const)
    it(`Turn to Dust persists past turn end and kills ${player}'s gear at their next Beginning`, () => {
      const game = setup(
        { hand: [id(70)], board: player === "p1" ? [{ cardId: gear }] : [] },
        { board: player === "p2" ? [{ cardId: gear }] : [] },
      );
      const target = game.id(player, gear);
      play(game, id(70), { targets: [[target]] });
      expect(keyword(game.state, game.card(target), "temporary")).toBe(1);
      end(game);
      if (player === "p1") {
        expect(game.card(target).zone).toBe("board");
        end(game);
      }
      expect(game.card(target).zone).toBe("trash");
    });
  it("Sprite Fountain's death creates a fresh Sprite after its previous Sprite expires", () => {
    const game = setup({ hand: [id(78)] });
    play(game, id(78));
    const fountain = game.id("p1", id(78)),
      old = game.id("p1", sprite, "board");
    expect(game.card(old).ready).toBe(true);
    end(game);
    end(game);
    expect(game.card(fountain).zone).toBe("trash");
    expect(game.card(old).zone).toBe("removed");
    const live = game.ids("p1", sprite, "board");
    expect(live).toHaveLength(1);
    expect(live[0]).not.toBe(old);
    expect(game.card(live[0])).toMatchObject({ ready: true, location: "p1:base" });
  });
});

describe("Unleashed death, damage, and resource effects", () => {
  for (const recycle of [0, 1, 2])
    it(`Dramatic Visionary predicts two on death, recycling ${recycle}`, () => {
      const game = setup({ hand: [kill], deck: [small, big, unit], board: [{ cardId: id(62) }] });
      const deck = game.playerOne.state.deck;
      cast(game, kill, [[game.id("p1", id(62))]]);
      expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: deck.slice(0, 2) });
      game.act("p1", {
        type: "chooseCards",
        cards: deck.slice(0, recycle),
        ...(recycle === 0 ? { order: [deck[1], deck[0]] } : {}),
      });
      settle(game);
      expect(game.playerOne.state.deck.slice(0, 3 - recycle)).toEqual(
        recycle === 0 ? [deck[1], deck[0], deck[2]] : deck.slice(recycle),
      );
      expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    });
  it("Eclipse reduces undamaged Might to zero without killing, then Predicts", () => {
    const game = setup({ hand: [id(63)], deck: [big, small] }, { board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    play(game, id(63), { targets: [[target]] });
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    expect(game.might(target)).toBe(0);
    expect(game.card(target).zone).toBe("board");
    game.playerOne.chooseCards([]);
    settle(game);
    end(game);
    expect(game.might(target)).toBe(4);
  });
  it("Eclipse still Predicts if its target leaves in response", () => {
    const game = setup(
      { hand: [id(63)], deck: [big] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit, "board");
    fund(game, id(63));
    game.playerOne.play(game.id("p1", id(63)), { targets: [[target]] });
    cast(game, retreat, [[target]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([game.playerOne.state.deck[0]]);
    settle(game);
    expect(game.card(target).zone).toBe("hand");
  });
  for (const damage of [0, 1])
    it(`Moonlight Affliction reduces Might to zero and ${damage ? "kills a damaged unit" : "leaves an undamaged unit alive"}`, () => {
      const game = setup({ hand: [id(66)] }, { board: [{ cardId: big, damage }] });
      const target = game.id("p2", big);
      play(game, id(66), { targets: [[target]] });
      expect(game.card(target).zone).toBe(damage ? "trash" : "board");
      if (!damage) expect(game.might(target)).toBe(0);
    });
  it("Ruined Rex deals four to an enemy at base after it dies", () => {
    const game = setup(
      { hand: [kill], board: [{ cardId: id(67) }] },
      { board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit, "board");
    cast(game, kill, [[game.id("p1", id(67))]]);
    choose(game, [[target]]);
    expect(game.card(target).zone).toBe("trash");
  });
  it("Ruined Rex does not trigger when returned to hand", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: id(67) }] },
      { board: [{ cardId: unit }] },
    );
    cast(game, retreat, [[game.id("p1", id(67))]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p2", unit, "board")).damage).toBe(0);
  });
  it("Spectral Centaur grows for other friendly deaths but not enemy deaths", () => {
    const game = setup(
      { hand: [kill, kill], board: [{ cardId: id(68) }, { cardId: small }] },
      { board: [{ cardId: small }] },
    );
    const centaur = game.id("p1", id(68));
    cast(game, kill, [[game.id("p2", small, "board")]]);
    expect(game.might(centaur)).toBe(5);
    cast(game, kill, [[game.id("p1", small, "board")]]);
    expect(game.might(centaur)).toBe(7);
    end(game);
    expect(game.might(centaur)).toBe(5);
  });
  it("Dragonsoul Sage adds Energy immediately on a closed chain and exhausts", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: id(93) }] },
    );
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p1", unit, "board")]] });
    if (game.state.priority !== "p2") game.pass();
    const sage = game.id("p2", id(93)),
      chain = game.state.chain.length;
    game.playerTwo.activate(sage, 0);
    expect(game.playerTwo.state.energy).toBe(1);
    expect(game.card(sage).ready).toBe(false);
    expect(game.state.chain).toHaveLength(chain);
    game.playerTwo.expectFailure({ type: "activate", card: sage, ability: 0 });
  });
  it("Soul Harvest rejects larger units and units at base, but kills a small battlefield unit", () => {
    const game = setup(
      { hand: [id(159)] },
      {
        board: [
          { cardId: small },
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    fund(game, id(159));
    const [base, target] = game.ids("p2", small, "board"),
      spell = game.id("p1", id(159));
    for (const bad of [base, game.id("p2", unit, "board")])
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[bad]] });
    game.playerOne.play(spell, { targets: [[target]] });
    settle(game);
    expect(game.card(target).zone).toBe("trash");
  });
  it("Soul Harvest loses its target when a response raises its Might above three", () => {
    const game = setup(
      { hand: [id(159)] },
      { hand: [discipline], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const target = game.id("p2", small, "board");
    fund(game, id(159));
    game.playerOne.play(game.id("p1", id(159)), { targets: [[target]] });
    cast(game, discipline, [[target]], "p2");
    expect(game.card(target).zone).toBe("board");
    expect(game.might(target)).toBe(4);
  });
  it("The Ruination kills all units at bases and battlefields while leaving gear and runes", () => {
    const game = setup(
      {
        hand: [id(180)],
        board: [{ cardId: small }, { cardId: unit, location: "battlefield:0" }, { cardId: gear }],
      },
      { board: [{ cardId: small }, { cardId: big, location: "battlefield:1" }] },
    );
    const units = [
      ...game.ids("p1", small, "board"),
      ...game.ids("p1", unit, "board"),
      ...game.ids("p2", small, "board"),
      ...game.ids("p2", big, "board"),
    ];
    play(game, id(180));
    for (const target of units) expect(game.card(target).zone).toBe("trash");
    expect(game.card(game.id("p1", gear)).zone).toBe("board");
    expect(game.ids("p1", runes.body, "board").length).toBeGreaterThan(0);
  });
  it("Tactical Retreat saves once, heals and recalls despite Vilemaw's Lair", () => {
    const game = setup(
      {
        hand: [id(175), kill, kill],
        board: [{ cardId: unit, location: "battlefield:0", damage: 2 }],
      },
      {},
      "ogn-295-298",
    );
    const target = game.id("p1", unit, "board");
    play(game, id(175), { targets: [[target]] });
    cast(game, kill, [[target]]);
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "p1:base",
      damage: 0,
      ready: false,
    });
    expect(game.state.events.some((e) => e.type === "moved" && e.card === target)).toBe(false);
    cast(game, kill, [[target]]);
    expect(game.card(target).zone).toBe("trash");
  });
  it("Tactical Retreat's unused protection expires at turn end", () => {
    const game = setup({ hand: [id(175)], board: [{ cardId: unit }] }, { hand: [kill] });
    const target = game.id("p1", unit, "board");
    play(game, id(175), { targets: [[target]] });
    end(game);
    cast(game, kill, [[target]], "p2");
    expect(game.card(target).zone).toBe("trash");
  });
});

describe("Unleashed legend triggers", () => {
  it("Pridestalker triggers on its own unit plays and can boost an enemy", () => {
    const game = setup({ legend: id(183), hand: [small] }, { board: [{ cardId: unit }] });
    play(game, small);
    const target = game.id("p2", unit, "board");
    choose(game, [[target]]);
    expect(game.might(target)).toBe(5);
    end(game);
    expect(game.might(target)).toBe(4);
  });
  it("Pridestalker does not trigger when its controller plays a gear", () => {
    const game = setup({ legend: id(183), hand: [gear], board: [{ cardId: unit }] });
    play(game, gear);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  for (const pay of [false, true])
    it(`Gloomist ${pay ? "exhausts to draw" : "may decline its hold trigger"}`, () => {
      const game = setup({
        legend: id(193),
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      });
      end(game);
      end(game);
      const count = game.playerOne.state.hand.length;
      choose(game, [], pay);
      expect(game.playerOne.state.hand.length - count).toBe(pay ? 2 : 1);
      expect(game.card(game.id("p1", id(193))).ready).toBe(!pay);
    });
});

describe("Unleashed movement and battlefield abilities", () => {
  it("Mischievous Marai has no damage trigger when played at base", () => {
    const game = setup({ hand: [id(3)] }, { board: [{ cardId: unit, location: "battlefield:0" }] });
    play(game, id(3));
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p2", unit, "board")).damage).toBe(0);
  });
  it("Mischievous Marai played from facedown targets an enemy here", () => {
    const game = setup(
      { hand: [id(3)], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big }] },
    );
    const marai = game.id("p1", id(3)),
      enemy = game.id("p2", big);
    game.playerOne.power(runes.body);
    game.playerOne.hide(marai, "battlefield:0");
    end(game);
    game.playerTwo.move([enemy], "battlefield:0");
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(marai);
    choose(game, [[enemy]]);
    expect(game.card(enemy).damage).toBe(2);
  });
  it("Jhin adds Energy and universal Power immediately when moving", () => {
    const game = setup({ board: [{ cardId: id(22) }] });
    const jhin = game.id("p1", id(22));
    game.playerOne.move([jhin], "battlefield:0");
    expect(game.playerOne.state.energy).toBe(1);
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.state.chain).toHaveLength(0);
    expect(keyword(game.state, game.card(jhin), "deflect")).toBe(1);
  });
  it("simultaneous Jhin move triggers add resources after ordering without a response window", () => {
    const game = setup({ board: [{ cardId: id(22) }, { cardId: id(22) }] });
    game.playerOne.move(game.ids("p1", id(22)), "battlefield:0");
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("orderTriggers");
    if (prompt?.type !== "orderTriggers") throw new Error("Expected simultaneous triggers");
    expect(game.playerOne.state.energy).toBe(0);
    game.playerOne.orderTriggers([...prompt.ids].reverse());
    expect(game.playerOne.state.energy).toBe(2);
    expect(game.playerOne.state.power.universal).toBe(2);
    expect(game.state.chain).toHaveLength(0);
  });
  it("Jhin's Flash move adds immediately while an underlying spell remains on the chain", () => {
    const flash = "ogs-011-024";
    const game = setup({
      hand: [flash, discipline],
      board: [{ cardId: id(22), location: "battlefield:0" }],
    });
    const jhin = game.id("p1", id(22));
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[jhin]] });
    const underlying = game.state.chain[0].id;
    fund(game, flash);
    game.playerOne.play(game.id("p1", flash), { targets: [[jhin]] });
    game.pass();
    game.pass();
    expect(game.card(jhin).location).toBe("p1:base");
    expect(game.playerOne.state.energy).toBe(1);
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.state.chain.map((item) => item.id)).toEqual([underlying]);
    expect(game.state.prompt).toBeUndefined();
    settle(game);
    expect(game.might(jhin)).toBe(getGameplayCard(id(22)).might! + 2);
  });
  it("Jhin does not add resources when recalled by Tactical Retreat", () => {
    const game = setup({
      hand: [id(175), kill],
      board: [{ cardId: id(22), location: "battlefield:0" }],
    });
    const jhin = game.id("p1", id(22));
    play(game, id(175), { targets: [[jhin]] });
    cast(game, kill, [[jhin]]);
    expect(game.card(jhin).location).toBe("p1:base");
    expect(game.playerOne.state.power.universal ?? 0).toBe(0);
  });
  it("Tricksy Tentacles moves enemy units from different origins to one battlefield", () => {
    const game = setup(
      { hand: [id(54)] },
      {
        board: [
          { cardId: unit },
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const units = game.ids("p2", unit, "board"),
      extra = game.id("p2", small, "board");
    fund(game, id(54));
    const action = {
      type: "play" as const,
      card: game.id("p1", id(54)),
      targets: [units],
      destinations: ["battlefield:1" as const],
    };
    game.playerOne.expectFailure({ ...action, targets: [[...units, extra]] });
    game.act("p1", action);
    settle(game);
    for (const target of units) expect(game.card(target).location).toBe("battlefield:1");
    expect(game.card(extra).location).toBe("battlefield:0");
  });
  it("Tricksy Tentacles requires a maximal legal subset when a response raises total Might", () => {
    const game = setup(
      { hand: [id(54)] },
      {
        hand: [discipline],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const units = game.ids("p2", unit, "board");
    fund(game, id(54));
    game.playerOne.play(game.id("p1", id(54)), { targets: [units], destinations: ["p2:base"] });
    cast(game, discipline, [[units[0]]], "p2");
    expect(game.state.prompt?.type).toBe("targetSubset");
    game.playerOne.expectFailure({ type: "chooseTargetSubset", targets: [[]] });
    game.playerOne.chooseTargetSubset([[units[0]]]);
    settle(game);
    expect(game.card(units[0]).location).toBe("p2:base");
    expect(game.card(units[1]).location).toBe("battlefield:0");
  });
  it("Tricksy Tentacles permits zero units and rejects movement into the caster's base", () => {
    const game = setup(
      { hand: [id(54)] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, id(54));
    const card = game.id("p1", id(54));
    game.playerOne.expectFailure({
      type: "play",
      card,
      targets: [[game.id("p2", small, "board")]],
      destinations: ["p1:base"],
    });
    game.playerOne.play(card, { targets: [[]], destinations: ["battlefield:0"] });
    settle(game);
    expect(game.card(card).zone).toBe("trash");
  });
  for (const controller of ["p1", "p2"] as const)
    it(`Yuumi grants another friendly unit Might and Tank while ${controller === "p1" ? "attacking" : "defending"}`, () => {
      const mine = [
        { cardId: id(56), ...(controller === "p2" ? { location: "battlefield:0" as const } : {}) },
        { cardId: unit, ...(controller === "p2" ? { location: "battlefield:0" as const } : {}) },
      ];
      const game =
        controller === "p1"
          ? setup({ board: mine }, { board: [{ cardId: big, location: "battlefield:0" }] })
          : setup({ board: [{ cardId: big }] }, { board: mine });
      const yuumi = game.id(controller, id(56)),
        target = game.id(controller, unit, "board");
      game.playerOne.move(
        controller === "p1" ? [yuumi, target] : [game.id("p1", big)],
        "battlefield:0",
      );
      game.asPlayer(controller).expectFailure({ type: "chooseTargets", targets: [[yuumi]] });
      choose(game, [[target]]);
      expect(game.might(target)).toBe(7);
      expect(keyword(game.state, game.card(target), "tank")).toBe(1);
    });
  for (const pay of [false, true])
    it(`Sinister Poro's attack move is ${pay ? "paid" : "declined"}`, () => {
      const game = setup(
        { board: [{ cardId: id(137) }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      game.playerOne.energy(1);
      const enemy = game.id("p2", unit, "board");
      game.playerOne.move([game.id("p1", id(137))], "battlefield:0");
      choose(game, pay ? [[enemy]] : [], pay);
      expect(game.card(enemy).location).toBe(pay ? "p2:base" : "battlefield:0");
    });
  it("Ultrasoft Poro exhausts at a battlefield to play two Birds at base", () => {
    const game = setup({
      board: [{ cardId: id(160), location: "battlefield:0" }, { cardId: id(160) }],
    });
    const [field, base] = game.ids("p1", id(160), "board");
    game.playerOne.expectFailure({ type: "activate", card: base, ability: 0 });
    game.playerOne.activate(field, 0);
    expect(game.card(field).ready).toBe(false);
    settle(game);
    const birds = game.ids("p1", bird, "board");
    expect(birds).toHaveLength(2);
    for (const b of birds)
      expect(game.card(b)).toMatchObject({ location: "p1:base", ready: false });
  });
  it("Divining Shells Predicts on entry, then pays exhaust and self-kill before its boost", () => {
    const game = setup({ hand: [id(161)], board: [{ cardId: unit }] });
    play(game, id(161));
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([]);
    settle(game);
    const shells = game.id("p1", id(161)),
      target = game.id("p1", unit, "board");
    const action = {
      type: "activate" as const,
      card: shells,
      ability: 0,
      targets: [[target]],
      costs: [[shells]],
    };
    game.playerOne.expectFailure({ ...action, costOrder: [0, "exhaust"] });
    game.act("p1", action);
    expect(game.card(shells).zone).toBe("trash");
    expect(game.might(target)).toBe(4);
    settle(game);
    expect(game.might(target)).toBe(6);
  });
  it("Galio takes combat damage without dealing his six Might back", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: id(171), location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      galio = game.id("p2", id(171));
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    for (let i = 0; i < 20 && game.state.showdown; i++) {
      const p = game.state.prompt;
      if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
      else if (!p) game.pass();
      else throw new Error(`Unexpected ${p.type}`);
      settle(game);
    }
    expect(game.card(attacker).zone).toBe("board");
    expect(game.card(galio).zone).toBe("board");
    expect(game.state.events.some((e) => e.type === "damage" && e.card === attacker)).toBe(false);
    expect(game.might(galio)).toBe(6);
  });
});
