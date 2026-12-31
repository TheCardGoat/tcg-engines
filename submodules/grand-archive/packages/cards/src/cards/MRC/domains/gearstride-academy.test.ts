import {
  advanceToMain,
  passEffectsStack,
  answerDecision,
  advanceToPhase,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { gearstrideAcademy } from "./gearstride-academy.ts";
import { it, expect } from "vitest";

/** @covers lxnq80yu75-a1 */
/** @covers lxnq80yu75-a2 */
for (const wind of [true, false])
  for (const amount of [1, 2, 3])
    for (const reveal of [true, false]) {
      if (!wind && amount !== 3) continue;
      it(`grants Wind allies Imbue 2 and a temporary power bonus only when imbued, wind=${wind}, wind payment=${amount}, reveal=${reveal}`, () => {
        const { game, p, object, stat } = cardScenario(gearstrideAcademy, {
          zones: {
            field: [gearstrideAcademy],
            hand: [
              wind ? galesMare : blitzMage,
              ...copies(amount, galesMare),
              ...copies(3 - amount),
            ],
            "main-deck": copies(5),
          },
          opponent: { "main-deck": copies(3) },
        });
        const [ally, ...payment] = p.zone("hand");
        const activate = () =>
          p.activate(ally!, {
            reservePayment: payment.map((c) => ({ kind: "card" as const, cardId: c.objectId })),
            ...(wind || reveal ? { revealForImbue: reveal } : {}),
          });
        if (!wind && reveal) {
          expect(activate).toThrow();
          return;
        }
        activate();
        const imbued = wind && amount >= 2 && reveal;
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(imbued);
        passEffectsStack(game);
        expect(object(ally!).zone).toBe("field");
        expect(stat(ally!, "power")).toBe((wind ? 2 : 3) + Number(imbued));
        advanceToMain(game, "player-two");
        expect(stat(ally!, "power")).toBe(wind ? 2 : 3);
      });
    }

/** @covers lxnq80yu75-a3 */
for (const payCost of [true, false])
  it(`requires one reserve per friendly recollection to keep the Academy, pay=${payCost}`, () => {
    const { game, p, object, pay } = cardScenario(gearstrideAcademy, {
      firstPlayer: "playerTwo",
      reserve: 2,
      zones: { field: [gearstrideAcademy], "main-deck": copies(3) },
      opponent: { "main-deck": copies(3) },
    });
    const source = p.card(gearstrideAcademy);
    advanceToPhase(game, p.id, "recollection");
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", payCost);
    if (payCost) {
      expect(() =>
        answerDecision(game, "resolve-effect-payment", { reservePayment: pay(2) }),
      ).toThrow();
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(1) });
    }
    passEffectsStack(game);
    expect(object(source).zone).toBe(payCost ? "field" : "graveyard");
    expect(p.zone("memory")).toHaveLength(Number(payCost));
  });
