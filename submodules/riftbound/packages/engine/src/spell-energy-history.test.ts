import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { Action, GameState, PlayerFixture, PlayerId } from "./index.ts";

const neophyte = "unl-004-219",
  revna = "unl-005-219",
  jhin = "unl-089-219",
  library = "unl-211-219",
  consult = "ogn-083-298",
  dramatics = "unl-061-219",
  apprentice = "ogn-084-298",
  unit = "ogn-219-298",
  lux = "ogs-014-024",
  windWall = "ogn-064-298",
  reversal = "ogn-080-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function fund(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  energy = getGameplayCard(cardId).cost.energy,
) {
  if (game.state.priority !== player) game.pass();
  game.asPlayer(player).energy(energy);
  const cost = getGameplayCard(cardId).cost;
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId = consult,
  extra: Partial<Extract<Action, { type: "play" }>> = {},
  player: PlayerId = "p1",
) {
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), ...extra });
}
function history(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.asPlayer(player).state.maximumSpellEnergySpentThisTurn ?? 0;
}
const prepared = (game: RiftboundTestEngine, player: PlayerId = "p1") =>
  game.might(game.id(player, neophyte));
const baseMight = getGameplayCard(neophyte).might!;

describe("Energy actually spent to play a spell", () => {
  it("enables passive Might on finalization but readies Revna only after spell resolution", () => {
    const game = setup({
      hand: [consult],
      board: [{ cardId: neophyte }, { cardId: revna, ready: false }],
    });
    fund(game, consult);
    cast(game);
    expect(history(game)).toBe(4);
    expect(prepared(game)).toBe(baseMight + 4);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
    game.pass();
    game.pass();
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.cardId).toBe(revna);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", revna)).ready).toBe(true);
  });
  it("retains finalized payment history when the spell is countered, without its play trigger", () => {
    const game = setup(
      { hand: [consult], board: [{ cardId: neophyte }, { cardId: revna, ready: false }] },
      { hand: [windWall] },
    );
    fund(game, consult);
    cast(game);
    const spell = game.id("p1", consult, "chain");
    fund(game, windWall, "p2");
    cast(game, windWall, { targets: [[spell]] }, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(spell).zone).toBe("trash");
    expect(history(game)).toBe(4);
    expect(prepared(game)).toBe(baseMight + 4);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
  });
  it("does not combine separate two-Energy spells", () => {
    const game = setup({
      hand: [dramatics, dramatics],
      board: [{ cardId: neophyte }, { cardId: revna, ready: false }],
    });
    for (let i = 0; i < 2; i++) {
      fund(game, dramatics);
      cast(game, dramatics);
      game.settle({ triggerOrder: "listed" });
    }
    expect(history(game)).toBe(2);
    expect(prepared(game)).toBe(baseMight);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
  });
  it("counts Repeat payments toward one spell's total and triggers Revna once", () => {
    const game = setup({
      hand: [dramatics],
      board: [{ cardId: neophyte }, { cardId: revna, ready: false }],
    });
    fund(game, dramatics, "p1", 4);
    cast(game, dramatics, { repeat: [0] });
    expect(history(game)).toBe(4);
    game.pass();
    game.pass();
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([revna]);
    game.settle({ triggerOrder: "listed" });
    expect(prepared(game)).toBe(baseMight + 4);
  });
  for (const repeat of [false, true])
    it(`uses the discounted total, including Repeat=${repeat}`, () => {
      const spell = repeat ? dramatics : consult;
      const game = setup({
        hand: [spell],
        board: [
          { cardId: neophyte },
          { cardId: revna, ready: false },
          { cardId: apprentice, location: "battlefield:0" },
        ],
      });
      fund(game, spell, "p1", 3);
      cast(game, spell, repeat ? { repeat: [0] } : {});
      game.settle({ triggerOrder: "listed" });
      expect(history(game)).toBe(3);
      expect(prepared(game)).toBe(baseMight);
      expect(game.card(game.id("p1", revna)).ready).toBe(false);
    });
  it("records the largest payment, not the most recent payment", () => {
    const game = setup({ hand: [consult, dramatics], board: [{ cardId: neophyte }] });
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    fund(game, dramatics);
    cast(game, dramatics);
    game.settle({ triggerOrder: "listed" });
    expect(history(game)).toBe(4);
    expect(prepared(game)).toBe(baseMight + 4);
  });
  it("a later cheap spell does not ready Revna just because an earlier expensive spell qualified", () => {
    const game = setup({ hand: [consult, dramatics], board: [{ cardId: revna }] });
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([game.id("p1", revna)], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    fund(game, dramatics);
    cast(game, dramatics);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
  });
  it("a newly played Neophyte uses earlier spell-payment history", () => {
    const game = setup({ hand: [consult, neophyte] });
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    fund(game, neophyte);
    cast(game, neophyte);
    game.settle({ triggerOrder: "listed" });
    expect(prepared(game)).toBe(baseMight + 4);
  });
  it("an expensive spell discounted to zero does not qualify", () => {
    const game = setup({
      hand: ["ogn-031-298", consult],
      board: [{ cardId: neophyte }, { cardId: revna, ready: false }],
    });
    fund(game, "ogn-031-298");
    cast(game, "ogn-031-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.nextSpellDiscount).toBe(5);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    expect(history(game)).toBe(0);
    expect(prepared(game)).toBe(baseMight);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
  });
  it("counts spell-restricted Energy as actual Energy paid", () => {
    const game = setup({
      hand: [consult],
      board: [{ cardId: neophyte }, { cardId: lux }, { cardId: lux }],
    });
    for (const card of game.ids("p1", lux)) game.playerOne.activate(card, 0);
    expect(game.playerOne.state.spellEnergy).toBe(4);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.spellEnergy).toBe(0);
    expect(history(game)).toBe(4);
    expect(prepared(game)).toBe(baseMight + 4);
  });
  it("does not count Energy spent playing a unit", () => {
    const game = setup({
      hand: [unit],
      board: [{ cardId: neophyte }, { cardId: revna, ready: false }],
    });
    fund(game, unit);
    cast(game, unit);
    game.settle({ triggerOrder: "listed" });
    expect(history(game)).toBe(0);
    expect(prepared(game)).toBe(baseMight);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
  });
  it("Power spent on a spell does not count as Energy", () => {
    const spell = "ogn-064-298";
    const game = setup(
      { hand: [consult] },
      { hand: [spell], board: [{ cardId: neophyte }, { cardId: revna, ready: false }] },
    );
    fund(game, consult);
    cast(game);
    fund(game, spell, "p2");
    cast(game, spell, { targets: [[game.id("p1", consult, "chain")]] }, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(history(game, "p2")).toBe(3);
    expect(prepared(game, "p2")).toBe(baseMight);
    expect(game.card(game.id("p2", revna)).ready).toBe(false);
  });
  it("a card played from facedown for zero does not qualify", () => {
    const game = setup({
      hand: [consult],
      board: [
        { cardId: neophyte },
        { cardId: revna, ready: false },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    game.playerOne.power(runes.mind);
    game.playerOne.hide(game.id("p1", consult), "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(game.id("p1", consult, "hidden"));
    game.settle({ triggerOrder: "listed" });
    expect(history(game)).toBe(0);
    expect(prepared(game)).toBe(baseMight);
  });
  it("failed finalization does not record a payment or grant Might", () => {
    const game = setup({ hand: [consult], board: [{ cardId: neophyte }] });
    fund(game, consult, "p1", 3);
    const before = game.state;
    const result = game.attempt("p1", { type: "play", card: game.id("p1", consult) });
    expect(result.ok).toBe(false);
    expect(result.state).toEqual(before);
    expect(history(game)).toBe(0);
  });
  it("expires at the next turn for both players", () => {
    const game = setup(
      { hand: [consult], board: [{ cardId: neophyte }] },
      { hand: [consult], board: [{ cardId: neophyte }] },
    );
    fund(game, consult);
    cast(game);
    fund(game, consult, "p2");
    cast(game, consult, {}, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(prepared(game)).toBe(baseMight + 4);
    expect(prepared(game, "p2")).toBe(baseMight + 4);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(history(game)).toBe(0);
    expect(history(game, "p2")).toBe(0);
    expect(prepared(game)).toBe(baseMight);
    expect(prepared(game, "p2")).toBe(baseMight);
  });
  it("uses current controller history for a stolen Neophyte", () => {
    const theft = "unl-140-219";
    const game = setup(
      { hand: [consult], board: [{ cardId: neophyte, location: "battlefield:0" }] },
      { hand: [theft], xp: 5 },
    );
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    // The new controller has spent five Energy on a spell by the time control changes.
    fund(game, theft, "p2");
    cast(game, theft, { payAdditional: true, targets: [[game.id("p1", neophyte)]] }, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(prepared(game, "p2")).toBe(baseMight + 4);
  });
  it("serializes pending spell payments and publicly projects only the aggregate history", () => {
    const game = setup({ hand: [consult], board: [{ cardId: revna, ready: false }] });
    fund(game, consult);
    cast(game);
    let state: GameState = JSON.parse(JSON.stringify(game.state));
    expect(state.chain[0].spellPayment).toEqual({ player: "p1", energy: 4 });
    for (let i = 0; i < 4; i++) {
      const result = applyAction(state, state.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      state = result.state;
    }
    expect(state.cards[game.id("p1", revna)].ready).toBe(true);
    expect(projectGame(state, "p2").players.p1.maximumSpellEnergySpentThisTurn).toBe(4);
  });
  it("does not attribute the original caster's payment to the thief when a spell changes control", () => {
    const game = setup(
      { hand: [consult], board: [{ cardId: revna, ready: false }, { cardId: neophyte }] },
      { hand: [reversal], board: [{ cardId: revna, ready: false }, { cardId: neophyte }] },
    );
    fund(game, consult);
    cast(game);
    fund(game, reversal, "p2");
    cast(game, reversal, { targets: [[game.id("p1", consult, "chain")]] }, "p2");
    game.pass();
    game.pass();
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.keepChoices();
    // Mystic Reversal itself qualifies, but the stolen Consult did not cost its new controller Energy.
    expect(game.state.chain.filter((item) => item.source.cardId === revna)).toHaveLength(1);
    game.pass();
    game.pass();
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    game.pass();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", revna)).ready).toBe(false);
    expect(game.card(game.id("p2", revna)).ready).toBe(true);
    expect(history(game)).toBe(4);
    expect(history(game, "p2")).toBe(4);
  });
});

describe("Jhin's conditional alternate base cost", () => {
  for (const alternateCost of [false, true])
    it(`retains optional normal payment and Vision (alternate=${alternateCost})`, () => {
      const game = setup({ hand: [consult, jhin] });
      fund(game, consult);
      cast(game);
      game.settle({ triggerOrder: "listed" });
      if (alternateCost) game.playerOne.power(runes.mind);
      else game.playerOne.energy(4);
      const before = game.playerOne.state;
      cast(game, jhin, { alternateCost });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(game.id("p1", jhin)).zone).toBe("board");
      expect(game.playerOne.state.energy).toBe(before.energy - (alternateCost ? 0 : 4));
      expect(game.playerOne.state.power.mind ?? 0).toBe(
        (before.power.mind ?? 0) - (alternateCost ? 1 : 0),
      );
      expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p1" });
      game.playerOne.chooseCards([]);
      game.settle({ triggerOrder: "listed" });
    });
  it("rejects the alternate cost before a qualifying spell and after turn expiry", () => {
    const game = setup({ hand: [jhin, consult] });
    game.playerOne.power(runes.mind);
    const action = { type: "play" as const, card: game.id("p1", jhin), alternateCost: true };
    game.playerOne.expectFailure(action);
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure(action);
  });
  it("requires Mind or universal Power rather than arbitrary Power", () => {
    const game = setup({ hand: [jhin, consult] });
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runes.fury);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", jhin), alternateCost: true });
    expect(game.state).toEqual(before);
  });
  it("suggests the alternate payment when only that cost is affordable", () => {
    const game = setup({ hand: [jhin, consult] });
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.power(runes.mind);
    const card = game.id("p1", jhin);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(
      actions.some(
        (action) => action.type === "play" && action.card === card && action.alternateCost,
      ),
    ).toBe(true);
    expect(
      actions.some(
        (action) => action.type === "play" && action.card === card && !action.alternateCost,
      ),
    ).toBe(false);
  });
  it("offers and pays the alternate cost during an effect-driven play", () => {
    const help = "sfd-111-221";
    const game = setup({
      hand: [consult, help, jhin],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    fund(game, consult);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    fund(game, help);
    game.playerOne.power(runes.mind);
    cast(game, help);
    game.settle({ triggerOrder: "listed" });
    const card = game.id("p1", jhin, "hand");
    game.playerOne.chooseCards([card]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(
      game.playerOne.hasSuggestedAction(
        (action) => action.type === "play" && action.card === card && action.alternateCost,
      ),
    ).toBe(true);
    game.playerOne.play(card, { alternateCost: true, location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).location).toBe("battlefield:0");
    expect(game.playerOne.state.power.mind ?? 0).toBe(0);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
  });
  it("rejects requesting a nonexistent alternate cost", () => {
    const game = setup({ hand: [unit] });
    fund(game, unit);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", unit), alternateCost: true });
  });
});

describe("Forgotten Library", () => {
  for (const owner of [undefined, "p1", "p2"] as const)
    it(`only the controller's qualifying spell triggers Predict (controller=${owner})`, () => {
      const game = setup(
        {
          hand: [consult],
          board: owner === "p1" ? [{ cardId: unit, location: "battlefield:0" }] : [],
        },
        { board: owner === "p2" ? [{ cardId: unit, location: "battlefield:0" }] : [] },
        library,
      );
      fund(game, consult);
      cast(game);
      game.settle({ triggerOrder: "listed" });
      if (owner === "p1") {
        expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p1" });
        game.playerOne.chooseCards([]);
        game.settle({ triggerOrder: "listed" });
      } else expect(game.state.prompt).toBeUndefined();
    });
  it("Repeat qualifies as one spell and produces one Predict", () => {
    const game = setup(
      { hand: [dramatics], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      library,
    );
    fund(game, dramatics, "p1", 4);
    cast(game, dramatics, { repeat: [0] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not trigger for a discounted spell or a unit", () => {
    const game = setup(
      { hand: [consult, unit], board: [{ cardId: apprentice, location: "battlefield:0" }] },
      {},
      library,
    );
    fund(game, consult, "p1", 3);
    cast(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    fund(game, unit);
    cast(game, unit);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not trigger if the spell is countered", () => {
    const game = setup(
      { hand: [consult], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [windWall] },
      library,
    );
    fund(game, consult);
    cast(game);
    fund(game, windWall, "p2");
    cast(game, windWall, { targets: [[game.id("p1", consult, "chain")]] }, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
  });
});
