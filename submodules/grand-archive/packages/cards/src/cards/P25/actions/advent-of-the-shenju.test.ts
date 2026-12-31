import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { lumenBorealis } from "../../HVN/phantasias/lumen-borealis.ts";
import { passEffectsStack, answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fatestoneOfBalance } from "../../HVN/items/fatestone-of-balance.ts";
import { fabledRubyFatestone } from "../../HVN/items/fabled-ruby-fatestone.ts";
import { adventOfTheShenju } from "./advent-of-the-shenju.ts";
import { it, expect } from "vitest";

/** @covers c53tomoaw3-a1 */
for (const regalia of [true, false])
  it(`returns a friendly banished Fatestone and checks its supertype, regalia=${regalia}`, () => {
    const stone = regalia ? fabledRubyFatestone : fatestoneOfBalance;
    const { p, q, game, object, pay, activateFor } = cardScenario(adventOfTheShenju, {
      name: "Guo Jia",
      reserve: 5,
      zones: { hand: [adventOfTheShenju], banishment: [stone, trainingSword] },
      opponent: { banishment: [stone] },
    });
    const target = p.card(stone),
      hero = p.zone("field")[0]!,
      before = game.state;
    const options = (id: typeof target.objectId) => ({ targets: { "target-fatestone": [id] } });
    for (const wrong of [p.card(trainingSword), q.card(stone)])
      expect(() =>
        p.activate(adventOfTheShenju, { ...options(wrong.objectId), reservePayment: pay(4) }),
      ).toThrow();
    expect(game.state).toEqual(before);
    activateFor(adventOfTheShenju, 4, options(target.objectId));
    passEffectsStack(game);
    expect(object(target).zone).toBe("field");
    expect(object(hero).counters["named:quest"] ?? 0).toBe(regalia ? 5 : 0);
  });
it("has no Fatestone effect without Guo Jia", () => {
  const { p, game, object, activateFor } = cardScenario(adventOfTheShenju, {
    name: "Other",
    reserve: 5,
    zones: { hand: [adventOfTheShenju], banishment: [fabledRubyFatestone] },
  });
  const stone = p.card(fabledRubyFatestone);
  activateFor(adventOfTheShenju, 4);
  passEffectsStack(game);
  expect(object(stone).zone).toBe("banishment");
  expect(object(p.zone("field")[0]!).counters["named:quest"] ?? 0).toBe(0);
});

/** @covers c53tomoaw3-a2 */
for (const mode of ["accept", "decline", "off-class", "other element", "other card"])
  it(`may banish our entire memory when the matching copy is revealed and replace it one for one, ${mode}`, () => {
    const base = createClassBonusTestChampion(
      adventOfTheShenju,
      mode !== "off-class",
      "activation-discount",
    );
    const champion = enableAllTestElements(
      mode !== "other element"
        ? base
        : {
            ...base,
            layout: {
              kind: "single-faced",
              face: { ...requireSingleFace(base), elements: ["NORM"] },
            },
          },
    );
    const { game, p, q, object, pay } = cardScenario(adventOfTheShenju, {
      champion,
      reserve: 3,
      zones: {
        hand: [lumenBorealis],
        memory: [adventOfTheShenju, blitzMage],
        "main-deck": copies(7),
      },
      opponent: { memory: [adventOfTheShenju] },
    });
    const source = p.card(adventOfTheShenju),
      top = p.zone("main-deck");
    p.activate(lumenBorealis, { reservePayment: pay(3) });
    passEffectsStack(game);
    const original = p.zone("memory");
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-choice", [
      (mode === "other card" ? p.card(blitzMage) : source).objectId,
    ]);
    passEffectsStack(game);
    if (mode === "accept" || mode === "decline")
      answerDecision(game, "resolve-optional-effect", mode === "accept");
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(original).toHaveLength(5);
    expect(p.zone("memory")).toEqual(mode === "accept" ? top.slice(0, 5) : original);
    expect(p.zone("main-deck")).toEqual(mode === "accept" ? top.slice(5) : top);
    for (const ref of original)
      expect(object(ref).zone).toBe(mode === "accept" ? "banishment" : "memory");
    expect(object(q.card(adventOfTheShenju)).zone).toBe("memory");
  });
