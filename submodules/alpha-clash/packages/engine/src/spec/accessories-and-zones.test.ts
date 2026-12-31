import { describe, expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { buildDeck, HUNTERS_DECK, STORM_DECK, card, spec } from "../testing/index.ts";

/**
 * Specification tests for Clashgrounds (302), Traps (304), Weapons (305),
 * Contender Weapons (310), and Ambush activation (704.17), including the
 * Standby LIFO order (409.5). All moves are real player commands.
 */
describe("Alpha Clash spec - clashgrounds, traps, weapons, ambush (rules 302-305, 310, 704.17)", () => {
  it("302.4/302.7/405.2 only one Clashground may be active among all players, and names stay unique per player", () => {
    const game = spec({
      p1: { hand: [card.zhaoLi, card.detroit, card.detroit] },
      // The official Warzone is a quiet Clashground (a static broadcast only),
      // so this rule test stays deterministic.
      p2: {
        deck: buildDeck([getCard("ac-ac2-101")], STORM_DECK),
        hand: [card.flare, card.torque, card.mob, getCard("ac-ac2-101")],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn(card.zhaoLi);
    const detroit1 = p1.play(card.detroit);
    p2.passRound();
    expect(game.zone(detroit1)).toBe("clashground");
    expect(game.ready(detroit1)).toBe(true);
    // Detroit's authored Enter trigger is optional; decline it.
    if (game.state.pendingChoices.length > 0) {
      const choice = game.state.pendingChoices[0];
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: "no",
      });
    }

    p1.endTurn();
    p2.turn(card.flare);
    p2.endTurn();
    p1.turn("skip");
    const detroit2 = p1.hand(card.detroit);
    expect(p1.playFail(detroit2)).toContain("same name");
    p1.endTurn();

    // An extra deploy round: Warzone costs three.
    p2.turn(card.mob);
    p2.endTurn();
    p1.turn("skip");
    p1.endTurn();

    p2.turn(card.torque);
    const warzone = p2.play(getCard("ac-ac2-101"));
    p1.passRound();
    expect(game.zone(detroit1)).toBe("oblivion");
    expect(game.zone(warzone)).toBe("clashground");

    p2.endTurn();
    p1.passRound();
    p1.play(card.detroit);
    p2.passRound();
    expect(game.zone(detroit2)).toBe("clashground");
    expect(game.zone(warzone)).toBe("oblivion");
  });

  it("704.17/304.8 Ambush cards set for free, refuse wrong-window and from-hand activation, and enter play from the Accessory Zone", () => {
    const game = spec({
      p1: { hand: [card.riggins, card.overseer, card.gur] },
      p2: { hand: [card.plasmax, card.kheprius, card.mob, card.mob, card.vindictive] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.overseer);
    const riggins = p1.play(card.riggins);
    p2.passRound();
    const gur = p1.set(card.gur);
    expect(game.zone(gur)).toBe("accessory");
    expect(game.faceDown(gur)).toBe(true);
    expect(game.ready(gur)).toBe(true);
    p1.endTurn();

    p2.turn(card.plasmax);
    const mobSet = p2.set(card.mob);
    expect(game.zone(mobSet)).toBe("accessory");
    p2.endTurn();

    p1.turn("skip");
    p1.endTurn();
    p2.turn(card.kheprius);
    p2.endTurn();

    p1.turn("skip");
    p1.attack(riggins, warden);
    const vindictive = p2.hand(card.vindictive);
    expect(p2.respondFail(vindictive)).toContain("can't answer a counter-attack window");
    const mobInHand = p2.hand(card.mob);
    expect(p2.respondFail(mobInHand)).toContain("Accessory Zone");
    p2.respond(mobSet);
    expect(game.window()).toEqual({ openFor: p1.playerId, kind: "counter-trap" });
    p1.passRound();
    expect(game.zone(mobSet)).toBe("clash");
    expect(game.ready(mobSet)).toBe(true);
    expect(game.faceDown(mobSet)).toBe(false);

    game.clashToDamage();
    expect(p2.health()).toBe(24);
    expect(game.zone(riggins)).toBe("oblivion");
    expect(game.zone(gur)).toBe("accessory");
    expect(game.faceDown(gur)).toBe(true);
  });

  it("704.17 Ambush activates from the Accessory Zone, not the turn it was set, and Standby resolves LIFO (409.5)", () => {
    const game = spec({
      p1: {
        deck: HUNTERS_DECK,
        hand: [card.krung, card.riggins, card.riggins, card.detroit, card.gur],
      },
      p2: { deck: HUNTERS_DECK, hand: [card.overseer, card.krung, card.gur, card.detroit] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn(card.krung);
    p1.endTurn();
    p2.turn(card.overseer);
    const gurP2 = p2.set(card.gur);
    p2.endTurn();
    p1.turn(card.detroit);
    p1.activatePortal();
    p1.endTurn();
    p2.turn(card.krung);
    p2.endTurn();

    p1.turn(card.riggins);
    const gurP1 = p1.set(card.gur);
    const riggins = p1.play(card.riggins);
    expect(game.window()).toEqual({ openFor: p2.playerId, kind: "counter-play" });

    p2.respond(gurP2);
    expect(game.window()).toEqual({ openFor: p1.playerId, kind: "counter-trap" });
    expect(p1.respondFail(gurP1)).toContain("turn it was set");

    p1.passRound();
    expect(game.zone(gurP2)).toBe("clash");
    expect(game.ready(gurP2)).toBe(true);
    expect(game.faceDown(gurP2)).toBe(false);
    expect(game.state.cards[gurP2.instanceId].enteredPlayOnTurn).toBe(5);
    expect(game.zone(riggins)).toBe("standby");
    expect(game.window()).toEqual({ openFor: p2.playerId, kind: "counter-play" });
    p2.passRound();
    expect(game.zone(riggins)).toBe("clash");
    expect(game.window()).toBeNull();
    expect(game.zone(gurP1)).toBe("accessory");
    expect(game.faceDown(gurP1)).toBe(true);
  });

  it("305 Weapons pay play and attach costs, boost the host, and return when the host leaves play", () => {
    const game = spec({
      p1: {
        hand: [
          card.krung,
          card.riggins,
          card.overseer,
          card.krung,
          card.overseer,
          card.sidearm,
          card.vest,
        ],
      },
      p2: { hand: [card.plasmax, card.bonnard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();
    const titan = p1.contender();
    // Give the preview host the printed affiliation required by Tactical Vest.
    const hostDefinition = game.state.definitions[titan.definitionId];
    if (hostDefinition.cardType !== "contender") throw new Error("Expected a Contender fixture");
    game.state.definitions[titan.definitionId] = { ...hostDefinition, affiliation: "alpha-hunter" };
    const riggins = p1.hand(card.riggins);

    p1.turn(card.krung);
    p1.play(riggins);
    p2.passRound();
    p1.endTurn();
    p2.turn(card.plasmax);
    p2.play(card.bonnard);
    p1.passRound();
    p2.endTurn();

    p1.turn(card.overseer);
    const sidearm = p1.play(card.sidearm);
    p2.passRound();
    expect(game.zone(sidearm)).toBe("accessory");
    const vest = p1.hand(card.vest);
    expect(p1.attachFail(vest, riggins)).toContain("not available in play");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.passRound();
    p1.attach(card.sidearm, riggins);
    expect(game.zone(sidearm)).toBe("clash");
    expect(game.atk(riggins)).toBe(3);
    expect(game.dfn(riggins)).toBe(2);
    p1.detach(card.sidearm);
    expect(game.zone(sidearm)).toBe("accessory");
    expect(game.atk(riggins)).toBe(2);
    expect(game.dfn(riggins)).toBe(1);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.overseer);
    p1.play(card.vest);
    p2.passRound();
    expect(p1.attachFail(card.vest, riggins)).toContain("Contender");
    p1.attach(card.vest, titan);
    expect(game.dfn(titan)).toBe(2);
    p1.attach(card.sidearm, riggins);
    p1.attack(riggins, warden);
    game.clashToDamage();
    expect(game.zone(riggins)).toBe("oblivion");
    expect(game.zone(sidearm)).toBe("accessory");
    expect(game.state.cards[sidearm.instanceId].attachedTo).toBeUndefined();
    expect(game.dfn(titan)).toBe(2);
  });

  it("310 a Contender Weapon boosts the Contender's attack in a real clash", () => {
    const game = spec({
      p1: { hand: [card.riggins, card.krung, card.warClub] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();
    const titan = p1.contender();
    // The preview Contender must satisfy Rallying War Club's named host restriction.
    const hostDefinition = game.state.definitions[titan.definitionId];
    game.state.definitions[titan.definitionId] = { ...hostDefinition, name: "Krung, Test Host" };

    p1.turn(card.riggins);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.krung);

    p1.play(card.warClub);
    p2.passRound();
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.passRound();
    p1.attach(card.warClub, titan);
    expect(game.atk(titan)).toBe(4);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn("skip");
    p1.attack(titan, warden);
    // Keep the Weapon for this attack-bonus scenario.
    const choice = game.state.pendingChoices[0];
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "no",
    });
    game.clashToDamage();
    expect(p2.health()).toBe(22);
    expect(p1.health()).toBe(29);
  });

  it("310 a Contender Weapon's defense bonus absorbs an entire attack", () => {
    const game = spec({
      p1: { hand: [card.overseer, card.vest] },
      p2: { hand: [card.plasmax, card.bonnard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const titan = p1.contender();
    // Give the preview host the printed affiliation required by Tactical Vest.
    const hostDefinition = game.state.definitions[titan.definitionId];
    if (hostDefinition.cardType !== "contender") throw new Error("Expected a Contender fixture");
    game.state.definitions[titan.definitionId] = { ...hostDefinition, affiliation: "alpha-hunter" };

    p1.turn(card.overseer);
    p1.play(card.vest);
    p2.passRound();
    p1.endTurn();
    p2.turn(card.plasmax);
    const bonnard = p2.play(card.bonnard);
    p1.passRound();
    p2.endTurn();
    p1.passRound();

    p1.attach(card.vest, titan);
    expect(game.dfn(titan)).toBe(2);
    p1.endTurn();

    p2.turn("skip");
    p2.attack(bonnard, titan);
    game.clashToDamage();
    expect(p1.health()).toBe(30);
    expect(game.zone(bonnard)).toBe("oblivion");
  });
});
