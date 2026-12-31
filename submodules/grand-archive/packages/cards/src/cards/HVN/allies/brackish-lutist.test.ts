import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { creativeTinder } from "../../PRD/actions/creative-tinder.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { savageSwing } from "../../P24/attacks/savage-swing.ts";
import { brackishLutist } from "./brackish-lutist.ts";
import { it, expect } from "vitest";

/** @covers 1clswn3ba2-a1 */
for (const matching of [true, false])
  for (const friendly of [true, false])
    for (const discarded of [savageSwing, veteranSoldier, giantTortoise])
      it(`checks the owner’s Floating Memory when discarding ${discarded.slug}, owner class=${matching}, friendly=${friendly}`, () => {
        const own = createClassBonusTestChampion(savageSwing, matching, "activation-discount"),
          enemy = createClassBonusTestChampion(savageSwing, !matching, "activation-discount");
        const { game, p, q, object, pay } = cardScenario(brackishLutist, {
          champion: enableAllTestElements(own),
          opponentChampion: enableAllTestElements(enemy),
          reserve: 3,
          zones: {
            field: friendly ? [brackishLutist] : [],
            hand: [creativeTinder, discarded],
            "main-deck": copies(5),
          },
          opponent: { field: friendly ? [] : [brackishLutist] },
        });
        const victim = p.card(discarded),
          banish = discarded === veteranSoldier || (discarded === savageSwing && matching);
        p.activate(creativeTinder, { reservePayment: pay(3) });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [victim.objectId]);
        passEffectsStack(game);
        expect(object(victim).zone).toBe(banish ? "banishment" : "graveyard");
        expect(
          game.state.eventHistory.some(
            (e) =>
              e.type === "object-moved" && e.objectId === victim.objectId && e.to === "graveyard",
          ),
        ).toBe(!banish);
        expect(object(p.card(creativeTinder)).zone).toBe("graveyard");
        expect(q.zone("banishment")).toHaveLength(0);
      });
