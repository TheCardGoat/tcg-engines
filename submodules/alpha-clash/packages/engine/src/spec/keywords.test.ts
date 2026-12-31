import { describe, expect, it } from "vite-plus/test";
import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import { getCard } from "@tcg/alpha-clash-cards";
import { HUNTERS_DECK, STORM_DECK, buildDeck, card, spec, specState } from "../testing/index.ts";

/**
 * Specification tests for keyword abilities (rule 704) that official ingested
 * cards carry: Close Combat, Flight, Interception, Superspeed, Necrotic,
 * Breakthrough, Undisputed, Observant, Bound, Exclusive, Unrivaled, Barrage
 * and Enrage. Keywords absent from the official catalog (Awe Factor, Torment,
 * Safeguard, Fortitude, Magnitude, Awe) stay covered by the preview-set suite.
 */
describe("Alpha Clash spec - keyword abilities (rule 704)", () => {
  it("704.5/303.10 Close Combat is required against ready Clash cards, and the attack target can't obstruct for itself", () => {
    const game = spec({
      p1: {
        hand: [card.detroit, card.detroit, card.overseer, card.riggins, card.gur, card.zhaoLi],
      },
      p2: { hand: [card.plasmax, card.bonnard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn(card.detroit);
    p1.endTurn();
    p2.turn(card.plasmax);
    const bonnard = p2.play(card.bonnard);
    p1.passRound();
    p2.endTurn();

    p1.turn(card.detroit);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.overseer);
    p1.play(card.gur);
    p2.passRound();
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.riggins);
    p1.play(card.zhaoLi);
    p2.passRound();
    expect(p1.attackFail(p1.at(card.gur, "clash"), bonnard)).toContain("Close Combat");

    const zhaoLi = p1.at(card.zhaoLi, "clash");
    p1.attack(zhaoLi, bonnard);
    p2.passRound();
    expect(p2.obstructFail([bonnard])).toContain("obstruct for itself");
    game.clashToDamage();
    expect(game.zone(bonnard)).toBe("oblivion");
    expect(game.zone(zhaoLi)).toBe("oblivion");
  });

  it("704.8/704.9 only Flight or Interception Clash cards can obstruct a Flight attacker", () => {
    const game = spec({
      p1: { hand: [card.riggins, card.overseer] },
      p2: { hand: [card.mob, card.bonnard, card.plasmax, card.kheprius] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.riggins);
    const overseer = p1.play(card.overseer);
    p2.passRound();
    p1.endTurn();

    p2.turn(card.mob);
    const bonnard = p2.play(card.bonnard);
    p1.passRound();
    p2.endTurn();
    p1.turn("skip");
    p1.endTurn();
    p2.turn(card.plasmax);
    const kheprius = p2.play(card.kheprius);
    p1.passRound();
    p2.endTurn();

    p1.turn("skip");
    p1.attack(overseer, warden);
    p2.passRound();
    expect(p2.obstructFail([bonnard])).toContain("Flight or Interception");
    p2.obstruct([kheprius]);
    game.clashToDamage();
    expect(game.zone(overseer)).toBe("oblivion");
    expect(game.zone(kheprius)).toBe("clash");
    expect(game.dfn(kheprius)).toBe(2);
    expect(p2.health()).toBe(25);
  });

  it("704.13 a Superspeed attacker defeats its obstructor before the obstructor deals any damage", () => {
    const game = spec({
      p1: {
        deck: STORM_DECK,
        hand: [
          card.plasmax,
          card.kheprius,
          card.bonnard,
          card.mob,
          card.vindictive,
          card.shadowbladeHA,
        ],
      },
      p2: { deck: HUNTERS_DECK, hand: [card.riggins, card.overseer, card.kilimanjaro] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();
    for (const deploy of [card.plasmax, card.kheprius, card.bonnard, card.mob]) {
      p1.turn(deploy);
      p1.endTurn();
      p2.turn("skip");
      p2.endTurn();
    }
    p2.turn(card.riggins);
    p2.endTurn();
    p2.turn(card.overseer);
    const kilimanjaro = p2.play(card.kilimanjaro);
    p1.passRound();
    p2.endTurn();

    p1.turn(card.vindictive);
    const attacker = p1.play(card.shadowbladeHA);
    p2.passRound();
    p1.attack(attacker, warden);
    p2.passRound();
    p2.obstruct([kilimanjaro]);
    game.clashToDamage();

    expect(game.zone(kilimanjaro)).toBe("oblivion");
    expect(p2.health()).toBe(25);
    expect(game.zone(attacker)).toBe("clash");
    expect(game.dfn(attacker)).toBe(2);
  });

  it("704.11 Necrotic sends a Clash card that survived the clash to Oblivion", () => {
    const game = spec({
      p1: { hand: [card.overseer, card.detroit, card.krung] },
      p2: { deck: HUNTERS_DECK, hand: [card.riggins, card.overseer, card.kilimanjaro] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.overseer);
    p1.endTurn();
    p2.turn(card.riggins);
    p2.endTurn();
    p1.turn(card.detroit);
    const krung = p1.play(card.krung);
    p2.passRound();
    p1.endTurn();
    p2.turn(card.overseer);
    const kilimanjaro = p2.play(card.kilimanjaro);
    p1.passRound();
    p2.endTurn();

    p1.turn("skip");
    p1.attack(krung, warden);
    p2.passRound();
    p2.obstruct([kilimanjaro]);
    game.clashToDamage();
    expect(game.zone(kilimanjaro)).toBe("oblivion");
    expect(game.state.moveLog.some((entry) => entry.type === "clash.necrotic")).toBe(true);
    expect(game.zone(krung)).toBe("clash");
    expect(game.dfn(krung)).toBe(2);
  });

  it("704.4c Breakthrough carries excess damage past the obstructors into the defending Contender", () => {
    const game = spec({
      p1: { hand: [card.detroit, card.zhaoLi, card.overseer, card.warcry] },
      p2: { hand: [card.plasmax, card.bonnard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.detroit);
    p1.endTurn();
    p2.turn(card.plasmax);
    const bonnard = p2.play(card.bonnard);
    p1.passRound();
    p2.endTurn();
    p1.turn(card.zhaoLi);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.overseer);
    const warcry = p1.play(card.warcry);
    p2.passRound();

    p1.attack(warcry, warden);
    p2.passRound();
    p2.obstruct([bonnard]);
    game.clashToDamage();
    expect(game.zone(bonnard)).toBe("oblivion");
    expect(p2.health()).toBe(24);
    expect(game.state.moveLog.some((entry) => entry.type === "clash.breakthrough")).toBe(true);
    expect(game.zone(warcry)).toBe("clash");
    expect(game.dfn(warcry)).toBe(3);
  });

  it(
    "704.14 Undisputed protects on your own turn but not on the opponent's",
    { timeout: 20000 },
    () => {
      const game = spec({
        p1: {
          hand: [
            card.riggins,
            card.krung,
            card.overseer,
            card.detroit,
            card.detroit,
            card.zhaoLi,
            card.conquest,
          ],
        },
        p2: {
          hand: [
            card.plasmax,
            card.bonnard,
            card.kheprius,
            card.mob,
            card.vindictive,
            card.flare,
            card.shadowbladeHA,
          ],
        },
      });
      const p1 = game.playerOne;
      const p2 = game.playerTwo;
      const titan = p1.contender();
      const warden = p2.contender();

      for (const deploy of [card.riggins, card.krung, card.overseer]) {
        p1.turn(deploy);
        p1.endTurn();
        p2.turn("skip");
        p2.endTurn();
      }
      p2.turn(card.plasmax);
      const bonnard = p2.play(card.bonnard);
      p1.passRound();
      p2.endTurn();
      p1.turn(card.detroit);
      p1.endTurn();
      p2.turn(card.kheprius);
      p2.endTurn();
      p1.turn(card.detroit);
      p1.endTurn();
      p2.turn(card.mob);
      const plasmax = p2.play(card.plasmax);
      p1.passRound();
      p2.endTurn();
      p1.turn(card.zhaoLi);
      p1.endTurn();
      p2.turn(card.vindictive);
      p2.endTurn();
      p2.turn(card.flare);
      const shadowblade = p2.play(card.shadowbladeHA);
      p1.passRound();
      p2.endTurn();

      p1.turn("skip");
      const conquest = p1.play(card.conquest);
      p2.passRound();
      p1.attack(conquest, warden);
      p2.passRound();
      p2.obstruct([bonnard, plasmax]);
      game.clashToDamage();
      expect(game.zone(bonnard)).toBe("oblivion");
      expect(game.zone(plasmax)).toBe("oblivion");
      expect(game.zone(conquest)).toBe("clash");
      expect(game.dfn(conquest)).toBe(4);

      p1.endTurn();
      p2.turn("skip");
      p2.endTurn();
      p1.turn("skip");
      p1.endTurn();

      p2.passRound();
      p2.attack(shadowblade, titan);
      p1.passRound();
      p1.obstruct([conquest]);
      game.clashToDamage();
      expect(game.zone(conquest)).toBe("oblivion");
      expect(p1.health()).toBe(30);
      expect(game.zone(shadowblade)).toBe("clash");
    },
  );

  it("704.12b an Observant Clash card can't attack the turn it enters play", () => {
    const game = spec({
      p1: { deck: STORM_DECK, hand: [card.sonoro, card.sonoro, card.plasmax, card.magnateObs] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.sonoro);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.sonoro);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.plasmax);
    const magnate = p1.play(card.magnateObs);
    p2.passRound();
    const resourceChoice = game.state.pendingChoices[0];
    if (!resourceChoice || resourceChoice.kind !== "modal") {
      throw new Error("Magnate must offer the opponent a resource choice");
    }
    const done = resourceChoice.options.find((option) => option.label === "Done");
    if (!done) throw new Error("Magnate's resource choice must allow declining");
    game.run({
      type: "resolveChoice",
      playerId: resourceChoice.playerId,
      choiceId: resourceChoice.id,
      optionId: done.id,
    });
    expect(p1.attackFail(magnate, warden)).toContain("Observant");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn("skip");
    p1.attack(magnate, warden);
    game.clashToDamage();
    expect(p2.health()).toBe(22);
    expect(game.zone(magnate)).toBe("oblivion");
  });

  it("704.19c Bound allows one copy per name in the Resource Zone", () => {
    const deck = [
      card.kilimanjaroVersatile,
      card.kilimanjaroVersatile,
      card.riggins,
      card.riggins,
      card.overseer,
      card.overseer,
      card.krung,
      card.krung,
      card.detroit,
      card.detroit,
    ];
    const game = spec({
      p1: {
        deck,
        hand: [
          card.kilimanjaroVersatile,
          card.riggins,
          card.overseer,
          card.krung,
          card.detroit,
          card.kilimanjaroVersatile,
        ],
      },
      validateDeck: false,
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [first, second] = p1.instances(card.kilimanjaroVersatile);

    p1.turn(card.kilimanjaroVersatile);
    expect(game.zone(first)).toBe("resource");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    expect(p1.deployFail(second)).toContain("Bound");
    expect(game.zone(second)).toBe("hand");
  });

  it(
    "704.7 Exclusive allows only one copy under your control at a time",
    { timeout: 20000 },
    () => {
      const deck = [
        card.pestilence,
        card.pestilence,
        card.sonoro,
        card.magnateObs,
        card.overseer,
        card.overseer,
        card.krung,
        card.krung,
        card.detroit,
        card.detroit,
        card.flare,
        card.flare,
        card.riggins,
        card.riggins,
        card.riggins,
        card.riggins,
        card.plasmax,
        card.plasmax,
        card.plasmax,
        card.plasmax,
        card.kheprius,
        card.kheprius,
        card.kheprius,
        card.kheprius,
        card.cyberHunter,
        card.cyberHunter,
        card.cyberHunter,
        card.cyberHunter,
        card.zhaoLi,
        card.zhaoLi,
      ];
      const game = spec({
        p1: {
          deck,
          hand: [
            card.pestilence,
            card.pestilence,
            card.sonoro,
            card.magnateObs,
            card.detroit,
            card.flare,
            card.riggins,
            card.plasmax,
          ],
        },
        validateDeck: false,
        p2: {
          deck: HUNTERS_DECK,
          hand: [
            card.riggins,
            card.krung,
            card.overseer,
            card.detroit,
            card.detroit,
            card.zhaoLi,
            card.conquest,
          ],
        },
      });
      const p1 = game.playerOne;
      const p2 = game.playerTwo;
      const titan = p1.contender();

      p1.turn(card.sonoro);
      p1.endTurn();
      p2.turn(card.riggins);
      p2.endTurn();
      p1.turn(card.magnateObs);
      p1.endTurn();
      p2.turn(card.krung);
      p2.endTurn();
      p1.turn(card.detroit);
      p1.endTurn();
      p2.turn(card.overseer);
      p2.endTurn();

      p1.turn(card.flare);
      const firstPestilence = p1.play(card.pestilence);
      p2.passRound();
      expect(game.zone(firstPestilence)).toBe("clash");
      const secondCopy = p1.hand(card.pestilence);
      expect(p1.playFail(secondCopy)).toContain("Only one copy");
      p1.endTurn();

      p2.turn(card.detroit);
      p2.endTurn();
      p1.turn("skip");
      p1.endTurn();
      p2.turn(card.detroit);
      p2.endTurn();
      p1.turn("skip");
      p1.endTurn();
      p2.turn(card.zhaoLi);
      const conquest = p2.play(card.conquest);
      p1.passRound();
      p2.attack(conquest, titan);
      p1.passRound();
      p1.obstruct([firstPestilence]);
      game.clashToDamage();
      expect(game.zone(firstPestilence)).toBe("oblivion");

      p1.turn("skip");
      p1.play(card.pestilence);
      p2.passRound();
      expect(game.zone(secondCopy)).toBe("clash");
    },
  );

  it("704.3 Barrage divides its attack as non-clash damage and the choice blocks all other commands", () => {
    const game = spec({
      p1: { hand: [card.riggins, card.krung, card.overseer, card.zhaoLi, card.webberBrave] },
      p2: { hand: [card.plasmax, card.bonnard] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    p1.turn(card.riggins);
    p1.endTurn();
    p2.turn(card.plasmax);
    const bonnard = p2.play(card.bonnard);
    p1.passRound();
    p2.endTurn();
    p1.turn(card.krung);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.overseer);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.zhaoLi);
    const webber = p1.play(card.webberBrave);
    p2.passRound();
    expect(game.zone(webber)).toBe("clash");

    p1.attack(webber, warden, "pending");
    expect(p2.passFail()).toContain("pending choice");
    game.resolveDivision({ [bonnard.instanceId]: 2 });
    expect(game.zone(bonnard)).toBe("oblivion");

    game.clashToDamage();
    expect(p2.health()).toBe(24);
    expect(game.zone(webber)).toBe("clash");
  });

  it("704.3 declining Barrage deals no divided damage and Enrage 3 scales with non-clash damage taken", () => {
    const game = spec({
      p1: {
        hand: [
          card.riggins,
          card.krung,
          card.overseer,
          card.zhaoLi,
          card.webberBrave,
          card.webberBrave,
        ],
      },
      p2: { hand: [card.flare, card.flare, card.flare, card.kheprius, card.torque, card.mob] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const warden = p2.contender();

    for (const deploy of [card.riggins, card.krung, card.overseer]) {
      p1.turn(deploy);
      p1.endTurn();
      p2.turn("skip");
      p2.endTurn();
    }
    p2.turn(card.flare);
    p2.endTurn();
    p1.turn(card.zhaoLi);
    p1.endTurn();
    p2.turn(card.flare);
    p2.endTurn();

    p1.turn("skip");
    const webber1 = p1.play(card.webberBrave);
    p2.passRound();
    p1.endTurn();
    p2.turn(card.flare);
    p2.endTurn();
    p1.turn("skip");
    p1.endTurn();

    p2.turn(card.kheprius);
    const torque = p2.play(card.torque);
    p1.passRound();
    expect(game.zone(torque)).toBe("clash");
    p2.endTurn();

    p1.turn("skip");
    p1.attack(webber1, warden, { [torque.instanceId]: 2 });
    expect(game.atk(torque)).toBe(8);
    expect(game.dfn(torque)).toBe(1);
    game.clashToDamage();
    expect(p2.health()).toBe(24);
    expect(game.atk(torque)).toBe(8);
    expect(game.dfn(torque)).toBe(3);
    p1.endTurn();

    p2.turn("skip");
    const mob = p2.play(card.mob);
    p1.passRound();
    expect(game.atk(torque)).toBe(2);
    p2.endTurn();

    p1.turn("skip");
    const webber2 = p1.play(card.webberBrave);
    p2.passRound();
    p1.attack(webber2, warden, "decline");
    expect(game.dfn(mob)).toBe(2);
    game.clashToDamage();
    expect(p2.health()).toBe(23);
    expect(game.atk(torque)).toBe(2);
  });

  it("100.2a/100.2b/704.15b constructed decks obey size range, copy, and Unrivaled limits (rulebook v8.0: 50-60)", () => {
    const fillers = [
      card.riggins,
      card.krung,
      card.overseer,
      card.bonnard,
      card.plasmax,
      card.flare,
      card.kheprius,
      card.cyberHunter,
      card.mob,
      card.zhaoLi,
      card.torque,
      card.lagoon,
      card.sonoro,
    ];
    expect(() =>
      specState({
        p1: { deck: buildDeck([card.warSecond, card.warSecond], fillers) },
        p2: { deck: STORM_DECK },
      }),
    ).toThrow(/Unrivaled/);
    expect(() =>
      specState({ p1: { deck: buildDeck([card.warSecond], fillers) }, p2: { deck: STORM_DECK } }),
    ).not.toThrow();

    const fifty = buildDeck([card.warSecond], fillers);
    // Rule 100.2a (v8.0): "each deck has a required deck size of 50-60 cards
    // after sideboarding plus one Contender."
    expect(() => specState({ p1: { deck: fifty.slice(1) }, p2: { deck: STORM_DECK } })).toThrow(
      /50-60/,
    );
    expect(() => specState({ p1: { deck: fifty }, p2: { deck: STORM_DECK } })).not.toThrow();

    const rangeBase = [
      card.riggins,
      card.krung,
      card.overseer,
      card.gur,
      card.zhaoLi,
      card.conquest,
      card.warcry,
      card.detroit,
      card.valenHeal,
      card.bonnard,
      card.plasmax,
      card.kheprius,
      card.cyberHunter,
      card.mob,
      card.vindictive,
    ];
    const fourCopiesEach = (defs: readonly AcCardDefinition[]) =>
      defs.flatMap((definition) => [definition, definition, definition, definition]);
    // 60: upper bound of the legal range.
    expect(() =>
      specState({ p1: { deck: fourCopiesEach(rangeBase) }, p2: { deck: STORM_DECK } }),
    ).not.toThrow();
    // 55: interior of the legal range.
    expect(() =>
      specState({
        p1: { deck: fourCopiesEach(rangeBase.slice(0, 14)).slice(1) },
        p2: { deck: STORM_DECK },
      }),
    ).not.toThrow();
    // 61: one past the upper bound.
    expect(() =>
      specState({
        p1: { deck: [...fourCopiesEach(rangeBase), card.riggins] },
        p2: { deck: STORM_DECK },
      }),
    ).toThrow(/50-60/);

    expect(() =>
      specState({
        p1: {
          deck: [
            ...fifty.slice(5),
            card.riggins,
            card.riggins,
            card.riggins,
            card.riggins,
            card.riggins,
          ],
        },
        p2: { deck: STORM_DECK },
      }),
    ).toThrow(/at most 4/);
  });

  it("704.15b.2/704.25b.2 Unrivaled and Rivaled cards can't share a deck (rulebook v8.0)", () => {
    const armor = getCard("ac-tp1-031");
    const fillers = [
      card.riggins,
      card.krung,
      card.overseer,
      card.bonnard,
      card.plasmax,
      card.flare,
      card.kheprius,
      card.cyberHunter,
      card.mob,
      card.zhaoLi,
      card.torque,
      card.lagoon,
      card.sonoro,
    ];
    // Unrivaled clash card (warSecond) plus the Rivaled accessory: rejected.
    expect(() =>
      specState({
        p1: { deck: buildDeck([card.warSecond, armor, armor], fillers) },
        p2: { deck: STORM_DECK },
      }),
    ).toThrow(/Unrivaled and Rivaled/);
    // Four copies of the Rivaled accessory alone stay legal (rule 704.25b.1).
    expect(() =>
      specState({
        p1: { deck: buildDeck([armor, armor, armor, armor], fillers) },
        p2: { deck: STORM_DECK },
      }),
    ).not.toThrow();
  });
});
