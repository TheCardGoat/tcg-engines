import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  definition,
  keyword,
  projectGame,
  suggestedActions,
  tags,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const mirror = "unl-200-219",
  keeper = "unl-081-219",
  deceiver = "unl-199-219",
  reflection = "unl-t06",
  unit = "ogn-219-298",
  broker = "sfd-155-221",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  song = "sfd-059-221",
  discipline = "ogn-058-298";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function copy(game: RiftboundTestEngine) {
  return game.id("p1", reflection, "board");
}
function value(game: RiftboundTestEngine, id = copy(game)) {
  return game.might(id);
}
function equip(game: RiftboundTestEngine, target: string) {
  game.playerOne.energy(1);
  game.playerOne.power(runes.calm);
  game.playerOne.activate(game.id("p1", song, "board"), 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}

describe("Reflection copy layer and Mirror Image", () => {
  it("copies each printed keyword once, including numeric Assault", () => {
    const rengar = "unl-024-219";
    const game = setup({ hand: [mirror], board: [{ cardId: rengar }] });
    cast(game, mirror, [[game.id("p1", rengar)]]);
    const token = game.card(copy(game));
    expect(keyword(game.state, token, "assault")).toBe(2);
    expect(keyword(game.state, token, "deflect")).toBe(1);
    expect(keyword(game.state, token, "ganking")).toBe(1);
    expect(tags(game.state, token)).toEqual(["Cat", "Rengar", "Ixtal"]);
  });
  it("Repeat links each Reflection only to its own target", () => {
    const portal = "sfd-078-221";
    const game = setup({
      hand: [mirror],
      board: [{ cardId: portal }, { cardId: unit }, { cardId: broker }],
    });
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", portal), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(6);
    game.playerOne.power(runes.mind, 4);
    game.playerOne.play(game.id("p1", mirror), {
      repeat: [0],
      targets: [[game.id("p1", unit, "board")], [game.id("p1", broker)]],
    });
    game.settle({ triggerOrder: "listed" });
    const tokens = game.ids("p1", reflection, "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.map((id) => definition(game.card(id)).name).sort()).toEqual(
      [getGameplayCard(unit).name, "Honest Broker"].sort(),
    );
    expect(tokens.map((id) => value(game, id)).sort()).toEqual([2, 4]);
  });
  it("links a Reflection after an optional Accelerate play finishes", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: "sfd-029-221" }, { cardId: unit }] });
    cast(game, mirror, [[game.id("p1", unit, "board")]]);
    const pending = game.state.pendingPlays?.[0];
    expect(pending).toBeDefined();
    game.playerOne.play(pending!.card);
    game.settle({ triggerOrder: "listed" });
    expect(value(game)).toBe(4);
    expect(game.card(copy(game)).ready).toBe(true);
  });
  it("a copied token's owner remains its creator when it is stolen and killed", () => {
    const takeover = "sfd-202-221";
    const game = setup({ hand: [mirror], board: [{ cardId: broker }] }, { hand: [takeover, kill] });
    cast(game, mirror, [[game.id("p1", broker)]]);
    const id = copy(game);
    game.playerOne.move([id], "battlefield:0");
    one(game);
    game.settle({ triggerOrder: "listed" });
    end(game);
    cast(game, takeover, [[id]], "p2");
    expect(game.card(id)).toMatchObject({
      controller: "p2",
      owner: "p1",
      cardId: reflection,
    });
    one(game);
    game.settle({ triggerOrder: "listed" });
    cast(game, kill, [[id]], "p2");
    expect(game.card(id).zone).toBe("removed");
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.zone === "board" && c.controller === "p2" && definition(c).name === "Gold",
      ),
    ).toHaveLength(1);
  });

  it("plays a ready zero-Might Reflection before its separate copy ability resolves", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: unit }] });
    start(game, mirror, [[game.id("p1", unit, "board")]]);
    one(game);
    const id = copy(game);
    expect(value(game, id)).toBe(0);
    expect(game.card(id)).toMatchObject({ ready: true, cardId: reflection });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].spell).toBeUndefined();
    expect(keyword(game.state, game.card(id), "temporary")).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(value(game, id)).toBe(4);
    expect(keyword(game.state, game.card(id), "temporary")).toBe(1);
  });
  for (const owner of ["p1", "p2"] as const)
    it(`copies printed traits of a ${owner} unit while retaining token ownership`, () => {
      const targetCard = "ogn-034-298";
      const game = setup(
        { hand: [mirror], board: owner === "p1" ? [{ cardId: targetCard }] : [] },
        { board: owner === "p2" ? [{ cardId: targetCard }] : [] },
      );
      cast(game, mirror, [[game.id(owner, targetCard)]]);
      const token = game.card(copy(game)),
        printed = getGameplayCard(targetCard);
      expect(definition(token)).toMatchObject({
        name: printed.name,
        domains: printed.domains,
        tags: printed.tags,
        cost: printed.cost,
        might: printed.might,
        champion: printed.champion,
        token: true,
      });
      expect(token).toMatchObject({
        cardId: reflection,
        owner: "p1",
        controller: "p1",
        ready: true,
        location: "p1:base",
      });
      expect(
        projectGame(game.state, "p2").cards.find((c) => c.id === token.id)?.copiedCard,
      ).toEqual(token.copiedCard);
    });
  it("does not copy damage, buff counters, readiness, or temporary Might", () => {
    const game = setup({
      hand: [mirror, discipline],
      board: [{ cardId: unit, buff: 1, damage: 2, ready: false }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, discipline, [[target]]);
    expect(value(game, target)).toBe(7);
    cast(game, mirror, [[target]]);
    expect(value(game)).toBe(4);
    expect(game.card(copy(game))).toMatchObject({ damage: 0, buff: 0, ready: true });
  });
  it("preserves a Might effect applied to the Reflection before it copies", () => {
    const game = setup({ hand: [mirror, discipline], board: [{ cardId: unit }] });
    start(game, mirror, [[game.id("p1", unit, "board")]]);
    one(game);
    cast(game, discipline, [[copy(game)]]);
    expect(value(game)).toBe(6);
  });
  it("copies a copy's printed traits without inheriting the first copy's granted keywords", () => {
    const game = setup({ hand: [mirror, mirror, "unl-010-219"], board: [{ cardId: unit }] });
    cast(game, mirror, [[game.id("p1", unit, "board")]]);
    const first = copy(game);
    cast(game, "unl-010-219", [[first]]);
    cast(game, mirror, [[first]]);
    const second = game.ids("p1", reflection, "board").find((id) => id !== first)!;
    expect(definition(game.card(second)).name).toBe(getGameplayCard(unit).name);
    expect(keyword(game.state, game.card(first), "assault")).toBe(2);
    expect(keyword(game.state, game.card(second), "assault")).toBe(0);
    expect(keyword(game.state, game.card(second), "ganking")).toBe(0);
  });
  it("does not trigger the copied unit's play effect", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: "ogn-038-298" }] });
    cast(game, mirror, [[game.id("p1", "ogn-038-298")]]);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(0);
  });
  it("does not inherit Equipment or its appended text", () => {
    const game = setup({ hand: [mirror, kill], board: [{ cardId: broker }, { cardId: song }] });
    const target = game.id("p1", broker);
    equip(game, target);
    cast(game, mirror, [[target]]);
    cast(game, kill, [[copy(game)]]);
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.zone === "board" && definition(c).name === "Gold",
      ),
    ).toHaveLength(1);
  });
  it("keeps a copied Deathknell when the token dies and ceases to exist", () => {
    const game = setup({ hand: [mirror, kill], board: [{ cardId: broker }] });
    cast(game, mirror, [[game.id("p1", broker)]]);
    const id = copy(game);
    cast(game, kill, [[id]]);
    expect(game.card(id).zone).toBe("removed");
    expect(game.playerOne.state.trash).not.toContain(id);
    expect(
      game.state.events.filter(
        (e) =>
          e.type === "played" &&
          getGameplayCard(game.card(e.card!)?.cardId ?? reflection).name === "Gold",
      ),
    ).toHaveLength(1);
  });
  it("keeps copied traits after the original departs", () => {
    const game = setup({ hand: [mirror, retreat], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, mirror, [[target]]);
    cast(game, retreat, [[target]]);
    expect(value(game)).toBe(4);
  });
  for (const beforeToken of [true, false])
    it(`does not copy a departed original (beforeToken=${beforeToken})`, () => {
      const game = setup({ hand: [mirror, retreat], board: [{ cardId: unit }] });
      const target = game.id("p1", unit, "board");
      start(game, mirror, [[target]]);
      if (!beforeToken) one(game);
      cast(game, retreat, [[target]]);
      expect(value(game)).toBe(0);
      expect(keyword(game.state, game.card(copy(game)), "temporary")).toBe(1);
    });
  it("does not affect a Reflection returned to hand before copying", () => {
    const game = setup({ hand: [mirror, retreat], board: [{ cardId: unit }] });
    start(game, mirror, [[game.id("p1", unit, "board")]]);
    one(game);
    const id = copy(game);
    cast(game, retreat, [[id]]);
    expect(game.card(id)).toMatchObject({ zone: "removed" });
    expect(game.card(id).copiedCard).toBeUndefined();
  });
  it("keeps Temporary until the next own Beginning and then kills the copy", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: unit }] });
    cast(game, mirror, [[game.id("p1", unit, "board")]]);
    const id = copy(game);
    end(game);
    expect(game.card(id).zone).toBe("board");
    end(game);
    expect(game.card(id).zone).toBe("removed");
  });
  it("uses copied activated abilities and generates legal actions for them", () => {
    const sage = "unl-093-219";
    const game = setup({ hand: [mirror], board: [{ cardId: sage }] });
    cast(game, mirror, [[game.id("p1", sage)]]);
    const id = copy(game),
      ability = activatedAbilities(game.state, game.card(id))[0];
    expect(ability.id).toMatch(/^unitCopy:/);
    const action = { type: "activate" as const, card: id, ability: ability.id };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const before = game.playerOne.state.energy;
    game.act("p1", action);
    expect(game.playerOne.state.energy).toBe(before + 1);
    expect(game.card(id).ready).toBe(false);
  });
  it("uses copied passive auras", () => {
    const leader = "ogn-243-298";
    const game = setup({ hand: [mirror], board: [{ cardId: leader }, { cardId: unit }] });
    const target = game.id("p1", unit, "board"),
      before = value(game, target);
    cast(game, mirror, [[game.id("p1", leader)]]);
    expect(value(game, target)).toBe(before + 1);
  });
  it("Svellsongur attached to a Reflection copies its current copy-layer text", () => {
    const game = setup({ hand: [mirror, kill], board: [{ cardId: broker }, { cardId: song }] });
    cast(game, mirror, [[game.id("p1", broker)]]);
    equip(game, copy(game));
    expect(game.card(game.id("p1", song)).copiedText?.cardId).toBe(broker);
    cast(game, kill, [[copy(game)]]);
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.zone === "board" && definition(c).name === "Gold",
      ),
    ).toHaveLength(2);
  });
  it("resumes a pending copy deterministically after JSON serialization", () => {
    const game = setup({ hand: [mirror], board: [{ cardId: unit }] });
    start(game, mirror, [[game.id("p1", unit, "board")]]);
    one(game);
    let state = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 2; i++) {
      const result = applyAction(state, state.priority, { type: "pass" });
      if (!result.ok) throw new Error(result.error);
      state = result.state;
      game.pass();
    }
    expect(JSON.parse(JSON.stringify(state))).toEqual(JSON.parse(JSON.stringify(game.state)));
    expect(value(game)).toBe(4);
  });
});

describe("Keeper of Masks", () => {
  it("creates two exhausted copies without recursively triggering their copied play abilities", () => {
    const game = setup({ hand: [keeper] });
    start(game, keeper);
    one(game);
    const tokens = game.ids("p1", reflection, "board");
    expect(tokens).toHaveLength(2);
    for (const id of tokens) expect(value(game, id)).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", reflection, "board")).toHaveLength(2);
    for (const id of tokens) {
      expect(value(game, id)).toBe(1);
      expect(game.card(id)).toMatchObject({ ready: false, location: "p1:base" });
      expect(keyword(game.state, game.card(id), "hidden")).toBe(1);
      expect(keyword(game.state, game.card(id), "temporary")).toBe(1);
    }
    end(game);
    end(game);
    for (const id of tokens) expect(game.card(id).zone).toBe("removed");
    expect(game.card(game.id("p1", keeper)).zone).toBe("trash");
  });
  it("plays both Hidden Reflections at Keeper's battlefield", () => {
    const game = setup({ hand: [keeper], board: [{ cardId: unit, location: "battlefield:0" }] });
    game.playerOne.power(runes.mind);
    game.playerOne.hide(game.id("p1", keeper), "battlefield:0");
    end(game);
    end(game);
    const id = game.id("p1", keeper, "hidden");
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    for (const token of game.ids("p1", reflection, "board"))
      expect(game.card(token).location).toBe("battlefield:0");
    expect(game.ids("p1", reflection, "board")).toHaveLength(2);
  });
  it("cannot copy Keeper after it leaves during the reflexive response window", () => {
    const game = setup({ hand: [keeper, retreat] });
    start(game, keeper);
    one(game);
    const id = game.id("p1", keeper, "board");
    cast(game, retreat, [[id]]);
    for (const token of game.ids("p1", reflection, "board")) {
      expect(value(game, token)).toBe(0);
      expect(keyword(game.state, game.card(token), "temporary")).toBe(0);
    }
  });
});

describe("Deceiver's scored battlefield and later copy target", () => {
  function conquer() {
    const game = setup({ legend: deceiver, hand: [unit], board: [{ cardId: broker }] });
    game.playerOne.move([game.id("p1", broker)], "battlefield:0");
    one(game);
    game.settle({ triggerOrder: "listed" });
    return game;
  }
  it("pays discard and exhaust before playing a ready Reflection, then chooses another unit there", () => {
    const game = conquer(),
      legend = game.id("p1", deceiver),
      discard = game.id("p1", unit, "hand");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { costs: [[discard]], payCost: true });
    expect(game.card(legend).ready).toBe(false);
    expect(game.card(discard).zone).toBe("trash");
    one(game);
    const token = copy(game),
      target = game.id("p1", broker);
    expect(game.card(token)).toMatchObject({ ready: true, location: "battlefield:0" });
    expect(value(game, token)).toBe(0);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[token]] });
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(definition(game.card(token)).name).toBe("Honest Broker");
    expect(keyword(game.state, game.card(token), "temporary")).toBe(1);
  });
  it("declining preserves the legend and the hand", () => {
    const game = conquer();
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", deceiver)).ready).toBe(true);
    expect(game.ids("p1", reflection)).toHaveLength(0);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("also triggers on hold and fixes its location to the scored battlefield", () => {
    const game = setup({
      legend: deceiver,
      hand: [unit],
      board: [{ cardId: broker, location: "battlefield:1" }],
    });
    end(game);
    end(game);
    game.playerOne.chooseTargets([], { costs: [[game.id("p1", unit, "hand")]], payCost: true });
    one(game);
    const token = copy(game);
    expect(game.card(token).location).toBe("battlefield:1");
    game.playerOne.chooseTargets([[game.id("p1", broker)]]);
    game.settle({ triggerOrder: "listed" });
    expect(definition(game.card(token)).name).toBe("Honest Broker");
  });
});
