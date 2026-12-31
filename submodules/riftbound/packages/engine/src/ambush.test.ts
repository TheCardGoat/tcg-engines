import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const inferna = "unl-002-219",
  lord = "unl-012-219",
  grim = "unl-021-219",
  dancer = "unl-071-219",
  nidalee = "unl-114-219",
  rengar = "unl-120-219",
  diana = "unl-149-219",
  vi = "unl-176-219",
  poppy = "unl-178-219",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  gear = "sfd-095-221",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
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
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1", discount = 0) {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy - discount);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function priority(game: RiftboundTestEngine, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
}

function cast(game: RiftboundTestEngine, cardId: string, targets: string[][]) {
  fund(game, cardId);
  game.playerOne.play(game.id("p1", cardId, "hand"), { targets });
}
function responseGame(cardId = inferna, field = "ogn-278-298") {
  const game = setup(
    { hand: [discipline], board: [{ cardId: unit }] },
    { hand: [cardId], board: [{ cardId: small, location: "battlefield:0" }] },
    field,
  );
  cast(game, discipline, [[game.id("p1", unit, "board")]]);
  priority(game, "p2");
  fund(game, cardId, "p2");
  return game;
}
function fight(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 30 && game.state.showdown; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    else if (prompt) throw new Error(`Unexpected ${prompt.type}`);
    else game.pass();
    game.settle({ triggerOrder: "listed" });
  }
}
describe("Ambush location and timing", () => {
  it("enters exhausted as a Reaction to a friendly occupied field on the opponent's turn", () => {
    const game = responseGame();
    const id = game.id("p2", inferna);
    game.playerTwo.play(id, { location: "battlefield:0" });
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(game.state.chain).toHaveLength(1);
    expect(keyword(game.state, game.card(id), "ambush")).toBe(1);
  });
  it("does not grant Reaction when played to base", () => {
    const game = responseGame();
    const before = game.state;
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", inferna),
      location: "p2:base",
    });
    expect(game.state).toEqual(before);
  });
  it("still permits ordinary own-main-phase base plays", () => {
    const game = setup({ hand: [inferna] });
    fund(game, inferna);
    const id = game.id("p1", inferna);
    game.playerOne.play(id);
    expect(game.card(id)).toMatchObject({ location: "p1:base", ready: false });
  });
  it("allows an attacker to reinforce an enemy-controlled contested battlefield", () => {
    const game = setup(
      { hand: [inferna], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, inferna);
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    expect(game.state.battlefields[0].controller).toBe("p2");
    priority(game, "p1");
    const id = game.id("p1", inferna);
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.card(id).location).toBe("battlefield:0");
    expect(game.might(id)).toBe(getGameplayCard(inferna).might! + 2);
  });
  it.each(["empty", "gear", "enemy"] as const)(
    "does not Ambush to a field containing only %s",
    (kind) => {
      const game = setup(
        {
          hand: [inferna],
          board: kind === "gear" ? [{ cardId: gear, location: "battlefield:0" }] : [],
        },
        { board: kind === "enemy" ? [{ cardId: small, location: "battlefield:0" }] : [] },
      );
      fund(game, inferna);
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", inferna),
        location: "battlefield:0",
      });
    },
  );
  it("obeys Rockfall Path's prohibition even when friendly units are there", () => {
    const game = responseGame(inferna, "sfd-216-221");
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", inferna),
      location: "battlefield:0",
    });
  });
  it("offers only the eligible battlefield during a closed chain and survives serialization", () => {
    const game = responseGame();
    const state = JSON.parse(JSON.stringify(game.state));
    const id = game.id("p2", inferna);
    const plays = [...suggestedActions(state, "p2")].filter(
      (action) => action.type === "play" && action.card === id,
    );
    expect(plays.length).toBeGreaterThan(0);
    expect(
      plays.every((action) => action.type === "play" && action.location === "battlefield:0"),
    ).toBe(true);
    expect(applyAction(state, "p2", plays[0]).ok).toBe(true);
  });
  it("supports Ambush from the champion zone", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { champion: poppy, board: [{ cardId: small, location: "battlefield:0" }] },
    );
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    priority(game, "p2");
    fund(game, poppy, "p2");
    const id = game.id("p2", poppy, "champion");
    game.playerTwo.play(id, { location: "battlefield:0" });
    expect(game.card(id).zone).toBe("board");
  });
  it("rechecks occupancy after the last friendly unit leaves", () => {
    const retreatGame = setup({
      hand: [retreat, inferna],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    fund(retreatGame, inferna);
    cast(retreatGame, retreat, [[retreatGame.id("p1", small)]]);
    retreatGame.settle({ triggerOrder: "listed" });
    expect(retreatGame.card(retreatGame.id("p1", small)).zone).toBe("hand");
    retreatGame.playerOne.expectFailure({
      type: "play",
      card: retreatGame.id("p1", inferna),
      location: "battlefield:0",
    });
  });
});
describe("Rengar's expanded Ambush", () => {
  it("can react into an enemy-occupied field without a friendly unit", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [rengar] },
    );
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    priority(game, "p2");
    fund(game, rengar, "p2");
    const id = game.id("p2", rengar);
    game.playerTwo.play(id, { location: "battlefield:0" });
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
  });
  it("cannot use the expanded permission at an empty battlefield", () => {
    const game = setup({ hand: [rengar] });
    fund(game, rengar);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", rengar),
      location: "battlefield:0",
    });
  });
});
describe("Poppy's optional XP discount", () => {
  for (const payAdditional of [false, true])
    it(`uses the chosen XP payment (${payAdditional})`, () => {
      const game = setup({ hand: [poppy], xp: 3 });
      fund(game, poppy);
      const before = game.playerOne.state.energy,
        id = game.id("p1", poppy);
      game.playerOne.play(id, { payAdditional });
      expect(game.playerOne.state.xp).toBe(payAdditional ? 0 : 3);
      expect(game.playerOne.state.energy).toBe(
        before - getGameplayCard(poppy).cost.energy + (payAdditional ? 3 : 0),
      );
      expect(keyword(game.state, game.card(id), "tank")).toBe(1);
    });
  it("lets three XP fund a Reaction at the discounted Energy cost", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [poppy], xp: 3, board: [{ cardId: small, location: "battlefield:0" }] },
    );
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    priority(game, "p2");
    fund(game, poppy, "p2", 3);
    game.playerTwo.play(game.id("p2", poppy), {
      location: "battlefield:0",
      payAdditional: true,
      costOrder: ["xp"],
    });
    expect(game.playerTwo.state).toMatchObject({ xp: 0, energy: 0 });
  });
  it("rejects insufficient XP without consuming resources", () => {
    const game = setup({ hand: [poppy], xp: 2 });
    fund(game, poppy, "p1", 3);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", poppy), payAdditional: true });
    expect(game.state).toEqual(before);
  });
  it("suggests the affordable paid variant when the unpaid variant costs too much", () => {
    const game = setup({ hand: [poppy], xp: 3 });
    fund(game, poppy, "p1", 3);
    const plays = [...suggestedActions(game.state, "p1")].filter(
      (action) => action.type === "play" && action.card === game.id("p1", poppy),
    );
    expect(plays.length).toBeGreaterThan(0);
    expect(plays.every((action) => action.type === "play" && action.payAdditional)).toBe(true);
  });
});
describe("Ambush card instructions", () => {
  for (const [cardId, ability] of [
    [lord, "assault"],
    [dancer, "shield"],
  ] as const)
    it(`${cardId} grants ${ability} only to other friendly units here`, () => {
      const game = setup(
        { hand: [cardId], board: [{ cardId: small, location: "battlefield:0" }, { cardId: unit }] },
        { board: [{ cardId: small, location: "battlefield:1" }] },
      );
      fund(game, cardId);
      const id = game.id("p1", cardId);
      game.playerOne.play(id, { location: "battlefield:0" });
      game.settle({ triggerOrder: "listed" });
      expect(keyword(game.state, game.card(game.id("p1", small)), ability)).toBe(1);
      for (const otherId of [id, game.id("p1", unit, "board"), game.id("p2", small)])
        expect(keyword(game.state, game.card(otherId), ability)).toBe(0);
      game.playerOne.endTurn();
      expect(keyword(game.state, game.card(game.id("p1", small)), ability)).toBe(0);
    });
  it("Grim Apothecary can return itself after Ambushing", () => {
    const game = setup({ hand: [grim], board: [{ cardId: small, location: "battlefield:0" }] });
    fund(game, grim);
    const id = game.id("p1", grim);
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
  });
  it("Grim Apothecary's optional return may be declined", () => {
    const game = setup({ hand: [grim], board: [{ cardId: small, location: "battlefield:0" }] });
    fund(game, grim);
    const id = game.id("p1", grim);
    game.playerOne.play(id, { location: "battlefield:0" });
    game.playerOne.chooseTargets([[]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("board");
  });
  it("Diana grows for a friendly spell, not a friendly unit", () => {
    const game = setup({ hand: [discipline, inferna], board: [{ cardId: diana }] });
    const id = game.id("p1", diana),
      printed = getGameplayCard(diana).might!;
    cast(game, discipline, [[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(printed + 4);
    fund(game, inferna);
    game.playerOne.play(game.id("p1", inferna));
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(printed + 4);
    game.playerOne.endTurn();
    expect(game.might(id)).toBe(printed);
  });
  it("Vi stuns an enemy here when attacking", () => {
    const game = setup(
      { board: [{ cardId: vi }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p2", small);
    game.playerOne.move([game.id("p1", vi)], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).stunned).toBe(true);
  });
  it("Nidalee draws once after surviving combat", () => {
    const game = setup(
      { board: [{ cardId: nidalee }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const hand = game.playerOne.state.hand.length;
    game.playerOne.move([game.id("p1", nidalee)], "battlefield:0");
    fight(game);
    expect(game.card(game.id("p1", nidalee)).zone).toBe("board");
    expect(game.playerOne.state.hand).toHaveLength(hand + 1);
  });
});

describe("Ambush permission boundaries", () => {
  it("does not bypass an enemy Warden's battlefield restriction", () => {
    const game = setup(
      { hand: [inferna], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    fund(game, inferna);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", inferna),
      location: "battlefield:0",
    });
    expect(game.attempt("p1", { type: "play", card: game.id("p1", inferna) }).ok).toBe(true);
  });
  it("uses control, rather than ownership, to establish a friendly occupied field", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [inferna], board: [{ cardId: small, owner: "p1", location: "battlefield:0" }] },
    );
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    priority(game, "p2");
    fund(game, inferna, "p2");
    game.playerTwo.play(game.id("p2", inferna), { location: "battlefield:0" });
    expect(game.card(game.id("p2", inferna)).zone).toBe("board");
  });
  it("retains effect-driven base play and stacks its discount with Poppy's XP payment", () => {
    const rush = "sfd-188-221";
    const game = setup({ hand: [rush], xp: 3, deck: [poppy, unit] });
    const id = game.playerOne.state.deck[0];
    cast(game, rush, []);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([id]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.energy(1);
    game.playerOne.power(runes.order);
    const action = {
      type: "play" as const,
      card: id,
      location: "p1:base" as const,
      payAdditional: true,
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state).toMatchObject({ xp: 0, energy: 0 });
  });
  it("Diana does not grow from an enemy spell", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: small }] },
      { board: [{ cardId: diana }] },
    );
    cast(game, discipline, [[game.id("p1", small)]]);
    game.settle({ triggerOrder: "listed" });
    const id = game.id("p2", diana);
    expect(game.might(id)).toBe(getGameplayCard(diana).might);
  });
  it("Nidalee does not draw when killed in combat", () => {
    const game = setup(
      { board: [{ cardId: nidalee }] },
      { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    );
    const id = game.id("p1", nidalee),
      before = game.playerOne.state.hand.length;
    game.playerOne.move([id], "battlefield:0");
    fight(game);
    expect(game.card(id).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(before);
  });
  it("Vi does not stun an attacker when defending", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: vi, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board");
    game.playerOne.move([id], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(id).stunned).toBe(false);
  });
});
