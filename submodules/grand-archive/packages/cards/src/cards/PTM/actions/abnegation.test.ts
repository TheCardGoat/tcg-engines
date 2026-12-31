import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { poisedOcclusion } from "../../SP4/actions/poised-occlusion.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reflectedBlight } from "./reflected-blight.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { abnegation } from "./abnegation.ts";
import { it, expect } from "vitest";

/** @covers 7JjxD8xRVq-a1 */
for (const curses of [0, 1, 2])
  it(`recovers eight plus twice the Curse count in the controller's lineage, curses=${curses}`, () => {
    const { p, q, game, pay, object } = cardScenario(abnegation, {
      reserve: 15,
      zones: {
        hand: [
          abnegation,
          boltOfDiamonds,
          ...copies(3, nascentBlast),
          ...copies(curses, reflectedBlight),
        ],
        graveyard: [giantTortoise, galesMare, reflectedBlight],
      },
    });
    const hero = p.zone("field")[0]!;
    for (const card of p.cards(nascentBlast)) {
      p.activate(card, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
      passEffectsStack(game);
    }
    for (const [i, card] of p.cards(reflectedBlight, { zone: "hand" }).entries()) {
      p.activate(card, {
        targets: { "target-card": [p.card(i ? galesMare : giantTortoise).objectId] },
        reservePayment: pay(1),
      });
      passEffectsStack(game);
    }
    p.activate(boltOfDiamonds, {
      targets: { "target-1": [hero.objectId] },
      reservePayment: pay(2),
    });
    passEffectsStack(game);
    const damage = 10 + (curses * (curses + 1)) / 2;
    expect(object(hero).damage).toBe(damage);
    p.activate(abnegation, { reservePayment: pay(2) });
    expect(object(hero).damage).toBe(damage);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(Math.max(0, damage - 8 - 2 * curses));
    expect(object(q.zone("field")[0]!).damage).toBe(0);
  });

/** @covers 7JjxD8xRVq-a2 */
for (const name of ["Alice", "Other"])
  for (const own of [false, true])
    for (const expired of [false, true])
      it(`grants Ephemerate after one's own activation was negated this turn, lineage=${name}, controlled=${own}, expired=${expired}`, () => {
        const { p, q, game, pay, object } = cardScenario(abnegation, {
          name,
          reserve: 6,
          firstPlayer: own ? "playerOne" : "playerTwo",
          zones: {
            graveyard: [abnegation],
            hand: [nascentBlast, poisedOcclusion],
            "main-deck": copies(5),
          },
          opponent: { hand: [nascentBlast, poisedOcclusion, ...copies(3)], "main-deck": copies(5) },
        });
        const source = p.card(abnegation),
          actor = own ? p : q,
          negator = own ? q : p,
          spell = actor.card(nascentBlast);
        const use = (cost: number) =>
          p.activate(source, { activationMethod: "ephemerate", reservePayment: pay(cost) });
        const payment = (n: number) =>
          q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        actor.activate(spell, {
          targets: { "target-1": [p.zone("field")[0]!.objectId] },
          reservePayment: own ? pay(3) : payment(3),
        });
        const id = game.state.stack.at(-1)!.id;
        actor.pass();
        negator.activate(poisedOcclusion, {
          targets: { "target-activation": [id] },
          reservePayment: own ? payment(2) : pay(2),
        });
        passEffectsStack(game);
        expect(object(spell).zone).toBe("memory");
        if (expired) advanceToMain(game, p.id, game.state.turn.number);
        else if (!own) q.pass();
        const before = game.state;
        expect(() => use(1)).toThrow();
        expect(game.state).toEqual(before);
        if (name === "Alice" && own && !expired) {
          use(2);
          expect(object(source).states.has("ephemeral")).toBe(true);
          passEffectsStack(game);
          expect(object(source).zone).toBe("banishment");
        } else {
          expect(() => use(2)).toThrow();
          expect(game.state).toEqual(before);
          expect(object(source).zone).toBe("graveyard");
        }
      });
