import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { proveRestPrevention } from "../../../testing/activated-prevention.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  answerDecision,
  currentDecision,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { protectorRaccoon } from "./protector-raccoon.ts";

/** @covers JeyOuhr3sj-a2 */
for (const own of [true, false])
  for (const expired of [true, false])
    it(`prevents only the next two damage to an Animal ally, own=${own}, expired=${expired}`, () => {
      const { p, q, game, object, pay } = cardScenario(protectorRaccoon, {
        reserve: 6,
        zones: {
          field: [protectorRaccoon, giantTortoise, blitzMage],
          hand: copies(2, nascentBlast),
          "main-deck": copies(3),
        },
        opponent: { field: [giantTortoise], "main-deck": copies(3) },
      });
      const source = p.card(protectorRaccoon),
        animal = (own ? p : q).card(giantTortoise);
      const shield = (ref: typeof source) =>
        p.activateAbility(source, "JeyOuhr3sj-a2", { targets: { "target-1": [ref.objectId] } });
      expect(() => shield(p.card(blitzMage))).toThrow();
      shield(animal);
      expect(object(source).states.has("rested")).toBe(true);
      passEffectsStack(game);
      if (expired) advanceToMain(game, p.id, game.state.turn.number);
      for (const [index, card] of p.cards(nascentBlast).entries()) {
        p.activate(card, { reservePayment: pay(3), targets: { "target-1": [animal.objectId] } });
        passEffectsStack(game);
        if (expired && index === 1) expect(object(animal).zone).toBe("graveyard");
        else expect(game.markedDamage(animal.objectId)).toBe((index + 1) * 3 - (expired ? 0 : 2));
      }
    });

/** @covers JeyOuhr3sj-a3 */
for (const third of [true, false])
  it(`rests and lets only the targeted opponent banish one graveyard card, third=${third}`, () => {
    const { p, q, r, game, object, pass } = pantheon(protectorRaccoon, {
      zones: { field: [protectorRaccoon] },
      second: { graveyard: copies(2) },
      third: { graveyard: copies(2) },
    });
    const source = p.card(protectorRaccoon),
      actor = third ? r : q,
      chosen = actor.zone("graveyard")[1]!;
    const use = (id: typeof p.id) =>
      p.activateAbility(source, "JeyOuhr3sj-a3", { targets: { "target-opponent": [id] } });
    expect(() => use(p.id)).toThrow();
    use(actor.id);
    expect(object(source).states.has("rested")).toBe(true);
    pass();
    expect(currentDecision(game)?.playerId).toBe(actor.id);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [
        (third ? q : r).zone("graveyard")[0]!.objectId,
      ]),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
    expect(object(chosen).zone).toBe("banishment");
    expect(actor.zone("graveyard")).toHaveLength(1);
  });

proveRestPrevention({
  card: protectorRaccoon,
  abilityId: "JeyOuhr3sj-a2",
  protects: "Animal",
  capacity: 2,
});

for (const actor of ["player-one", "player-two"] as const)
  for (const selected of [undefined, 0, 1]) {
    it(`${actor} rests to make the opponent banish their own graveyard card ${selected ?? "when empty"}`, () => {
      const champion = createClassBonusTestChampion(protectorRaccoon, false, "activation-discount");
      const owner = { champion, zones: { field: [protectorRaccoon], graveyard: [giantTortoise] } };
      const other = {
        champion,
        zones: { graveyard: selected === undefined ? [] : [woodlandSquirrels, giantTortoise] },
      };
      let game = GrandArchiveTestEngine.startFixture(
        actor === "player-one"
          ? { playerOne: owner, playerTwo: other }
          : { firstPlayer: "playerTwo", playerOne: other, playerTwo: owner },
      );
      const p = game.player(actor),
        q = game.player(actor === "player-one" ? "player-two" : "player-one");
      const source = p.card(protectorRaccoon),
        own = p.card(giantTortoise);
      const before = game.state;
      expect(() =>
        p.activateAbility(source, "JeyOuhr3sj-a3", { targets: { "target-opponent": [p.id] } }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "JeyOuhr3sj-a3", { targets: { "target-opponent": [q.id] } });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      const options = q.zone("graveyard");
      passEffectsStack(game);
      if (selected !== undefined) {
        expect(game.state.decision?.playerId).toBe(q.id);
        game = restoreImbuedEntry(game);
        for (const illegal of [[], [own.objectId], options.map((o) => o.objectId)]) {
          const pending = game.state;
          expect(() => answerDecision(game, "resolve-effect-choice", illegal)).toThrow();
          expect(game.state).toEqual(pending);
        }
        answerDecision(game, "resolve-effect-choice", [options[selected]!.objectId]);
        passEffectsStack(game);
        expect(game.player(q.id).zone("banishment")).toEqual([options[selected]]);
        expect(game.player(q.id).zone("graveyard")).toEqual([options[1 - selected]]);
      } else expect(q.zone("banishment")).toHaveLength(0);
      expect(game.player(p.id).zone("graveyard")).toEqual([own]);
      expect(game.state.decision).toBeFalsy();
      expect(game.state.stack).toHaveLength(0);
    });
  }
