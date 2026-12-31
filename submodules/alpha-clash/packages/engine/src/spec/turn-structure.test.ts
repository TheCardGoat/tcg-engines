import { describe, expect, it } from "vite-plus/test";
import { Spec, card, spec, specState, STORM_DECK, buildDeck } from "../testing/index.ts";

/**
 * Specification tests for the Comprehensive Rulebook v5.3 turn structure and
 * game endings (rules 103, 104, 408, 501-505). Every in-game action is a real
 * player command; the only arrangement is the pre-game deck/hand stack.
 */
describe("Alpha Clash spec - turn structure (rules 103, 408, 501-505)", () => {
  it("103.4/103.5 deals opening hands of 8 and permits exactly one mulligan", () => {
    const game = new Spec(specState());
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    expect(p1.handCount()).toBe(8);
    expect(p2.handCount()).toBe(8);

    p1.declareMulligan(false);
    p2.declareMulligan(true);
    p2.mulligan();
    expect(game.state.players[p2.playerId].hasMulliganed).toBe(true);
    expect(p2.handCount()).toBe(8);
    expect(p2.mulliganFail()).toContain("one mulligan");

    game.startGame();
    expect(game.state.phase).toEqual({ name: "expansion", step: "resource" });
    expect(game.state.activePlayer).toBe(p1.playerId);
  });

  it("103.5 replaces only selected cards and keeps all other hand cards", () => {
    const game = new Spec(specState());
    game.playerOne.declareMulligan(true);
    game.playerTwo.declareMulligan(false);
    const hand = Object.values(game.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "hand",
    );
    const kept = hand.slice(2).map((c) => c.instanceId);
    game.run({
      type: "mulligan",
      playerId: "player-one",
      cardIds: hand.slice(0, 2).map((c) => c.instanceId),
    });
    for (const id of kept) expect(game.state.cards[id].zone).toBe("hand");
    expect(game.playerOne.handCount()).toBe(8);
    expect(game.state.deckOrder["player-one"]).toHaveLength(42);
    expect(game.state.players["player-one"].hasMulliganed).toBe(true);
    expect(game.playerOne.mulliganFail()).toContain("one mulligan");
  });

  it("103.5 rejects duplicate, opponent, and non-hand cards without consuming the mulligan", () => {
    const game = new Spec(specState());
    game.playerOne.declareMulligan(true);
    game.playerTwo.declareMulligan(false);
    const own = Object.values(game.state.cards).find(
      (c) => c.controller === "player-one" && c.zone === "hand",
    )!.instanceId;
    const rival = Object.values(game.state.cards).find(
      (c) => c.controller === "player-two" && c.zone === "hand",
    )!.instanceId;
    const before = structuredClone(game.state);
    for (const [cardIds, message] of [
      [[own, own], "only once"],
      [[rival], "only cards in your opening hand"],
      [[game.state.deckOrder["player-one"][0]], "only cards in your opening hand"],
    ] as const) {
      expect(game.fail({ type: "mulligan", playerId: "player-one", cardIds })).toContain(message);
      expect(game.state).toEqual(before);
    }
  });

  it("502.1 the first player's first turn skips Ready and Draw; later turns draw one", () => {
    const game = spec();
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    expect(p1.handCount()).toBe(8);

    p1.turn("skip");
    expect(p1.handCount()).toBe(8);
    p1.endTurn();

    p2.turn("skip");
    expect(p2.handCount()).toBe(9);
    p2.endTurn();

    p1.turn("skip");
    expect(p1.handCount()).toBe(9);
  });

  it("408.1/502.3 deploys at most one resource per turn, only during the Resource Step, only from hand", () => {
    const game = spec({ p1: { hand: [card.riggins, card.gur, card.zhaoLi] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    const deckCard = game.state.cards[game.state.deckOrder[p1.playerId][0]];
    expect(p1.deployFail(deckCard)).toContain("from your hand");

    p1.turn(card.riggins);
    expect(p1.hand(card.gur).zone).toBe("hand");
    expect(p1.zone(p1.at(card.riggins, "resource"))).toBe("resource");
    expect(p1.deployFail(card.gur)).toContain("Resource Step");

    p1.play(card.gur);
    p2.passRound();
    expect(p1.ready(p1.at(card.riggins, "resource"))).toBe(false);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.zhaoLi);
    expect(p1.ready(p1.at(card.riggins, "resource"))).toBe(true);
  });

  it("114.1b/505.4 only the addressed player may act in a response window and the turn can't end while it is open", () => {
    const game = spec({ p1: { hand: [card.riggins, card.overseer] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn(card.overseer);
    p1.play(card.riggins);
    expect(game.window()).toEqual({ openFor: p2.playerId, kind: "counter-play" });

    expect(p1.passFail()).toContain("other player");
    expect(p1.endTurnFail()).toContain("respond or pass");

    p2.passRound();
    expect(game.window()).toBeNull();
    expect(p1.zone(p1.at(card.riggins, "clash"))).toBe("clash");
    p1.endTurn();
    expect(game.state.turnNumber).toBe(2);
  });

  it("103.8a the first player can't clash on their first turn, but the second player may on turn two", () => {
    const game = spec();
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const titan = p1.contender();
    const warden = p2.contender();

    expect(p1.attackFail(titan, warden)).toContain("Primary Phase");
    p1.turn("skip");
    expect(p1.attackFail(titan, warden)).toContain("first turn");
    p1.endTurn();

    p2.turn("skip");
    p2.attack(warden, titan);
    game.clashToDamage();
    expect(p1.health()).toBe(29);
    expect(p2.health()).toBe(23);
  });

  it("104.3c drawing from an empty deck during the Draw Step loses the game", () => {
    const deck = buildDeck(
      [
        card.bonnard,
        card.plasmax,
        card.kheprius,
        card.cyberHunter,
        card.mob,
        card.vindictive,
        card.magnateObs,
        card.flare,
        card.torque,
      ],
      [],
      false,
    );
    const game = spec({ p2: { deck }, validateDeck: false });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn("skip");
    p1.endTurn();
    p2.turn("skip");
    expect(p2.handCount()).toBe(9);

    p1.turn("skip");
    p1.endTurn();
    expect(game.state.phase).toEqual({ name: "complete", winner: p1.playerId, reason: "decked" });
  });

  it(
    "104.3b reduces a Contender to zero health through repeated real clashes",
    { timeout: 20000 },
    () => {
      const game = spec({
        p1: {
          deck: STORM_DECK,
          hand: [
            card.flare,
            card.flare,
            card.flare,
            card.flare,
            card.plasmax,
            card.kheprius,
            card.bonnard,
            card.machina,
          ],
        },
      });
      const p1 = game.playerOne;
      const p2 = game.playerTwo;
      const warden = p2.contender();
      for (const deploy of [
        card.flare,
        card.flare,
        card.flare,
        card.flare,
        card.plasmax,
        card.kheprius,
        card.bonnard,
      ]) {
        p1.turn(deploy);
        p1.endTurn();
        p2.turn("skip");
        p2.endTurn();
      }

      p1.turn("skip");
      p1.play(card.machina);
      p2.passRound();
      const attacker = p1.at(card.machina, "clash");
      p1.attack(attacker, warden);
      game.clashToDamage();

      for (const expected of [20, 15, 10, 5, 0]) {
        expect(p2.health()).toBe(expected);
        if (game.state.phase.name === "complete") break;
        expect(game.zone(attacker)).toBe("clash");
        p1.endTurn();
        p2.turn("skip");
        p2.endTurn();
        p1.turn("skip");
        p1.attack(attacker, warden);
        game.clashToDamage();
      }
      expect(game.state.phase).toEqual({
        name: "complete",
        winner: p1.playerId,
        reason: "contenderDefeated",
      });
      expect(p1.attackFail(attacker, warden)).toContain("complete");
    },
  );
});
