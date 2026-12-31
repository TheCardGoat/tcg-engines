import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  answerDecision,
  declareResolvedAttack,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { openingCut } from "../../DEMO22/attacks/opening-cut.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { backstab } from "../../DOA/attacks/backstab.ts";
import { drownedCut } from "../../DOA/attacks/drowned-cut.ts";
import { ralliedAdvance } from "../../DOA/attacks/rallied-advance.ts";
import { floodborneSwing } from "../../RDO/attacks/floodborne-swing.ts";
import { recursiveConfidant } from "./recursive-confidant.ts";

/** @covers KfC8fwcF2T-a1 */
for (const branch of ["play", "expired", "no class"])
  it(`allows one chosen banished Warrior attack this turn at its full cost, ${branch}`, () => {
    const { p, q, game, activateFor, pay } = cardScenario(recursiveConfidant, {
      reserve: 5,
      matching: branch !== "no class",
      zones: {
        banishment: [floodborneSwing, drownedCut, blitzMage],
        graveyard: [ralliedAdvance],
        hand: [recursiveConfidant],
        "main-deck": copies(3),
      },
      opponent: { banishment: [floodborneSwing], "main-deck": copies(3) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      attack = p.card(floodborneSwing);
    const tryAttack = () =>
      p.activate(attack, { reservePayment: pay(2), attackAttackerId: hero.objectId });
    expect(tryAttack).toThrow();
    activateFor(recursiveConfidant, 2);
    passEffectsStack(game);
    if (branch !== "no class") {
      announceTrigger(
        game,
        [attack],
        [
          [p.card(drownedCut)],
          [p.card(blitzMage)],
          [p.card(ralliedAdvance)],
          [q.card(floodborneSwing)],
        ],
        "target-card",
      );
      passEffectsStack(game);
    }
    if (branch === "expired") advanceToMain(game, p.id, game.state.turn.number);
    if (branch !== "play") {
      expect(tryAttack).toThrow();
      return;
    }
    activateFor(attack, 2, { attackAttackerId: hero.objectId });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "Resolve the chosen Warrior attack");
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(foe.objectId)).toBe(1);
    expect(p.cards(floodborneSwing, { zone: "graveyard" })).toHaveLength(1);
  });

for (const bonus of [true, false])
  for (const expire of bonus ? [true, false] : [false]) {
    it(`only its chosen Warrior attack can be paid from banishment this turn (bonus=${bonus},expired=${expire})`, () => {
      const champion = createClassBonusTestChampion(
        recursiveConfidant,
        bonus,
        "activation-discount",
      );
      const deck = Array.from({ length: 5 }, () => woodlandSquirrels);
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [recursiveConfidant, ...deck],
            banishment: [openingCut, openingCut, backstab, giantTortoise],
            "main-deck": deck,
          },
        },
        playerTwo: { champion, zones: { banishment: [openingCut], "main-deck": deck } },
      });
      let p = game.player("player-one");
      const q = game.player("player-two");
      const [other, chosen] = p.cards(openingCut);
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const use = (source: typeof chosen, amount: number) =>
        p.activate(source!, {
          reservePayment: pay(amount),
          attackAttackerId: p.card(champion).objectId,
        });
      expect(() => use(chosen, 1)).toThrow();
      p.activate(recursiveConfidant, { reservePayment: pay(2) });
      passEffectsStack(game);
      if (bonus) {
        const select = (c: typeof chosen) =>
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-card": [c!.objectId] },
          });
        for (const illegal of [q.card(openingCut), p.card(giantTortoise), p.card(backstab)]) {
          const pending = game.state;
          expect(() => select(illegal)).toThrow();
          expect(game.state).toEqual(pending);
        }
        select(chosen);
        expect(() => use(chosen, 1)).toThrow();
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      game = restoreImbuedEntry(game);
      p = game.player("player-one");
      if (expire) advanceToMain(game, p.id, game.state.turn.number);
      const before = game.state;
      expect(() => use(other, 1)).toThrow();
      expect(() => use(chosen, 0)).toThrow();
      expect(game.state).toEqual(before);
      if (!bonus || expire) {
        expect(() => use(chosen, 1)).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      use(chosen, 1);
      expect(p.zone("memory")).toHaveLength(3);
      passEffectsStack(game);
      declareResolvedAttack(
        game,
        p.card(champion).objectId,
        q.card(champion).objectId,
        "Use the selected Warrior attack",
      );
      game.resolveCombatWithoutRetaliation();
      expect(p.zone("graveyard")).toEqual([chosen]);
      expect(p.zone("banishment")).toContainEqual(other);
      expect(game.markedDamage(q.card(champion).objectId)).toBe(1);
    });
  }
