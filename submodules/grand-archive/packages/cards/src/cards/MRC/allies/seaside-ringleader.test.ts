import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { seasideRingleader } from "./seaside-ringleader.ts";
import { it, expect } from "vitest";

/** @covers eirpdm44nt-a1 */
for (const branch of ["enabled", "wrong class", "wrong element"])
  it(`pays two and banishes from graveyard for a memory draw and Animal and Beast activation bonus, ${branch}`, () => {
    const base = createClassBonusTestChampion(
      seasideRingleader,
      branch !== "wrong class",
      "activation-discount",
    );
    const champion = enableAllTestElements(
      branch !== "wrong element"
        ? base
        : {
            ...base,
            layout: {
              kind: "single-faced",
              face: { ...requireSingleFace(base), elements: ["FIRE"] },
            },
          },
    );
    const returnBeast = entryConditionResponse("return-beast", {
      kind: "move",
      subject: {
        kind: "each",
        collection: {
          zones: ["graveyard"],
          player: "controller",
          filter: { kind: "subtype", oneOf: ["BEAST"] },
        },
      },
      from: "graveyard",
      destination: { zone: "field" },
    });
    const { game, p, q, object, pay } = cardScenario(seasideRingleader, {
      champion,
      reserve: 11,
      zones: {
        field: [seasideRingleader, giantTortoise],
        hand: [seasideRingleader, grayWolf, blitzMage, returnBeast],
        graveyard: [seasideRingleader, lavasoulTiger],
        "main-deck": copies(6),
      },
      opponent: { field: [giantTortoise], "main-deck": copies(5) },
    });
    const source = p.card(seasideRingleader, { zone: "graveyard" }),
      top = p.zone("main-deck")[0]!,
      tiger = p.card(lavasoulTiger);
    const use = (n: number, ref = source) =>
      p.activateAbility(ref, "eirpdm44nt-a1", { reservePayment: pay(n) });
    const before = game.state;
    for (const zone of ["field", "hand"] as const)
      expect(() => use(2, p.card(seasideRingleader, { zone }))).toThrow();
    for (const amount of [1, 3]) expect(() => use(amount)).toThrow();
    if (branch !== "enabled") {
      expect(() => use(2)).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    use(2);
    expect(object(source).zone).toBe("banishment");
    expect(object(top).zone).toBe("main-deck");
    passEffectsStack(game);
    expect(object(top).zone).toBe("memory");
    expect(() => use(2)).toThrow();
    const buff = (ref: typeof source) => object(ref).counters.buff ?? 0;
    expect(buff(p.card(giantTortoise))).toBe(0);
    p.activate(returnBeast);
    passEffectsStack(game);
    expect(object(tiger).zone).toBe("field");
    expect(buff(tiger)).toBe(0);
    for (const [card, n, count] of [
      [grayWolf, 2, 1],
      [woodlandSquirrels, 0, 1],
      [blitzMage, 3, 0],
    ] as const) {
      const ally = p.cards(card, { zone: "hand" })[0]!;
      p.activate(ally, { reservePayment: pay(n) });
      passEffectsStack(game);
      expect(object(ally).zone).toBe("field");
      expect(buff(ally)).toBe(count);
    }
    expect(buff(q.card(giantTortoise))).toBe(0);
    advanceToMain(game, p.id, game.state.turn.number);
    const next = p.cards(woodlandSquirrels, { zone: "hand" })[0]!;
    p.activate(next);
    passEffectsStack(game);
    expect(buff(next)).toBe(0);
  });
