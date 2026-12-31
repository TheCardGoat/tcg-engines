import { describe, expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { HUNTERS_DECK, card, spec } from "../testing/index.ts";

/**
 * Specification tests for clash resolution (rules 303, 504.1, 504.2a-c, 504.2f).
 * All moves are real player commands.
 */
describe("Alpha Clash spec - clash steps (rules 303, 504)", () => {
  it("504.2a/f attacking the Contender engages the attacker, opens the Counter Step, and resolves mutual damage with absorption", () => {
    const game = spec({ p1: { hand: [card.riggins, card.overseer, card.overseer] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    expect(p1.attackFail(p1.contender(), warden)).toContain("Primary Phase");

    p1.turn("skip");
    expect(p1.attackFail(p1.contender(), warden)).toContain("first turn");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.overseer);
    const riggins = p1.play(card.riggins);
    p2.passRound();
    expect(game.zone(riggins)).toBe("clash");

    p1.attack(riggins, warden);

    expect(game.state.phase).toEqual({ name: "clash" });
    expect(game.state.clash?.step).toBe("counter");
    expect(game.window()).toEqual({ openFor: p2.playerId, kind: "counter-attack" });
    expect(game.ready(riggins)).toBe(false);

    p2.passRound();

    expect(p1.playFail(card.overseer)).toContain("Primary Phase");
    expect(p1.deployFail(card.overseer)).toContain("Resource Step");

    game.clashToDamage();
    expect(p2.health()).toBe(24);
    expect(game.zone(riggins)).toBe("oblivion");
    expect(game.state.clash).toBeNull();
    expect(game.state.phase).toEqual({ name: "primary" });
  });

  it("303.8/504.1 ready Clash cards need Close Combat, engaged ones don't, and you can't attack your own cards", () => {
    const game = spec({
      p1: { hand: [card.krung, card.riggins, card.overseer, card.gur] },
      p2: {
        deck: HUNTERS_DECK,
        hand: [
          card.riggins,
          card.overseer,
          card.kilimanjaro,
          card.kilimanjaro,
          card.webberBrave,
          card.zhaoLi,
        ],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const titan = p1.contender();

    p1.turn(card.krung);
    const riggins = p1.play(card.riggins);
    p2.passRound();
    p1.endTurn();

    p2.turn(card.riggins);
    p2.endTurn();

    p1.turn(card.overseer);
    const gur = p1.play(card.gur);
    p2.passRound();
    expect(p1.attackFail(gur, riggins)).toContain("own cards");
    p1.endTurn();

    p2.turn(card.overseer);
    p2.endTurn();
    p1.turn("skip");
    p1.endTurn();

    p2.turn(card.kilimanjaro);
    const kilimanjaro = p2.play(card.kilimanjaro);
    p1.passRound();
    expect(game.zone(kilimanjaro)).toBe("clash");
    p2.endTurn();
    p1.turn("skip");
    p1.endTurn();

    p2.turn(card.zhaoLi);
    const webber = p2.play(card.webberBrave);
    p1.passRound();
    p2.attack(webber, titan);
    game.clashToDamage();
    expect(p1.health()).toBe(29);
    expect(game.ready(webber)).toBe(false);
    p2.endTurn();

    p1.turn("skip");
    expect(p1.attackFail(gur, kilimanjaro)).toContain("Close Combat");
    p1.endTurn();

    p2.turn("skip");
    p2.attack(webber, titan);
    game.clashToDamage();
    expect(p1.health()).toBe(28);
    p2.endTurn();

    p1.passRound();
    p1.attack(gur, webber);
    game.clashToDamage();
    expect(game.zone(webber)).toBe("clash");
    expect(game.zone(gur)).toBe("oblivion");
  });

  it("504.2c only ready opposing Clash cards may obstruct, only during the Obstruct Step", () => {
    const game = spec({ p1: { hand: [card.riggins, card.overseer, card.overseer] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.overseer);
    const riggins = p1.play(card.riggins);
    p2.passRound();
    p1.endTurn();

    p2.turn(card.plasmax);
    const bonnard = p2.play(card.bonnard);
    p1.passRound();
    const plasmaxResource = p2.at(card.plasmax, "resource");
    p2.endTurn();

    p1.turn("skip");
    p1.attack(riggins, warden);
    p2.passRound();

    expect(game.state.clash?.step).toBe("obstruct");
    expect(p2.obstructFail([p2.contender()])).toContain("ready Clash cards");
    expect(p2.obstructFail([plasmaxResource])).toContain("ready Clash cards");
    expect(p1.obstructFail([])).toContain("Only the defending player");

    p2.passRound();
    expect(game.state.clash?.step).toBe("attackerBuff");
    expect(p2.obstructFail([bonnard])).toContain("Obstruct Step");
    p1.passRound();
    expect(game.state.clash?.step).toBe("defenderBuff");
    p2.passRound();
    expect(game.state.clash?.step).toBe("beforeDamage");
    p1.passRound();
    p2.passRound();

    expect(p2.health()).toBe(24);
    expect(game.zone(riggins)).toBe("oblivion");
    expect(game.zone(bonnard)).toBe("clash");
  });

  it("303.9/504.2f Contenders exchange clashes repeatedly with defense absorption and Ready Steps", () => {
    const game = spec();
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const titan = p1.contender();
    const warden = p2.contender();

    p1.turn("skip");
    p1.endTurn();
    p2.turn("skip");
    p2.attack(warden, titan);
    game.clashToDamage();
    expect(p1.health()).toBe(29);
    expect(p2.health()).toBe(23);
    p2.endTurn();

    p1.turn("skip");
    p1.attack(titan, warden);
    game.clashToDamage();
    expect(p1.health()).toBe(28);
    expect(p2.health()).toBe(21);
    expect(game.ready(titan)).toBe(false);
  });

  it("504.2f (v8.0) C6.1: the attacker gains priority for effects after the Clash Buff steps and before damage", () => {
    // Comprehensive Rulebook v8.0 504.2f: "C6.1: Before Damage is Dealt -
    // The attacking player gains priority here for effects. Once all
    // effects have been resolved and all players have passed priority,
    // proceed to the damage step." Scarab Lord's paid activation pumps its
    // own stats; activating inside the window must change the damage that
    // C6.2 then assigns.
    const scarab = getCard("ac-ac6-116"); // 2/2, activation U: draw + self +1/+1.
    const blue = card.bonnard;
    const game = spec({
      p1: {
        deck: [scarab, blue, blue, blue, blue, ...HUNTERS_DECK.slice(4)],
        hand: [scarab, blue, blue, blue, blue],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    // Three deploy turns bring the blue costs online; the Scarab Lord needs
    // two ready blues to play and one more ready blue for the C6.1
    // activation on the attack turn.
    p1.turn(blue);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(blue);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(blue);
    const kheprius = p1.play(scarab);
    p2.passRound();
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(blue);

    p1.attack(kheprius, warden);
    p2.passRound(); // C2 counter: declined.
    p2.passRound(); // C3 obstruct: declined.
    p1.passRound(); // C4 attacker's buff: declined.
    p2.passRound(); // C5 defender's buff: declined.

    // C6.1: the window exists before damage; the defender passing early
    // does not deal damage while the attacker still holds priority.
    expect(game.state.phase.name).toBe("clash");
    expect(game.state.clash?.step).toBe("beforeDamage");
    expect(p2.passFail()).toContain("priority");
    expect(game.state.clash?.step).toBe("beforeDamage");
    expect(p2.health()).toBe(25);

    // The attacker activates before damage: draw one and pump 2/2 -> 3/3.
    p1.activate(kheprius, 0);
    expect(p1.atk(kheprius)).toBe(3);
    expect(p1.dfn(kheprius)).toBe(3);

    // Both players pass; C6.2 assigns damage with the pumped stats: the
    // Warden's 1 defense absorbs 1 of 3, so its controller loses 2 health,
    // and Kheprius survives the 2-damage counterstrike on 3 defense.
    p1.passRound();
    p2.passRound();
    expect(p2.health()).toBe(23);
    expect(game.zone(kheprius)).toBe("clash");
  });
});
