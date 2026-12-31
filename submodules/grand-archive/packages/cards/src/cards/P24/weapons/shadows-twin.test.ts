import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { cascadingRound } from "../../ALC/items/cascading-round.ts";
import { seekersRifle } from "../../ALC/weapons/seekers-rifle.ts";
import { shadowsTwin } from "./shadows-twin.ts";
import { it, expect } from "vitest";

/** @covers 5vettczb14-a1 */
/** @covers 5vettczb14-a2 */
for (const matching of [true, false])
  for (const own of [true, false])
    for (const expired of [true, false])
      it(`grants temporary power on loading and repeats On Hit only when wielded with Class Bonus, match=${matching}, Twin=${own}, expired=${expired}`, () => {
        const { game, p, q, object, stat } = cardScenario(shadowsTwin, {
          matching,
          zones: { field: [shadowsTwin, seekersRifle, cascadingRound], "main-deck": copies(6) },
          opponent: { "main-deck": copies(3) },
        });
        const weapon = p.card(shadowsTwin),
          bullet = p.card(cascadingRound),
          other = p.card(seekersRifle),
          gun = own ? weapon : other;
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!,
          initial = stat(gun, "power")!;
        p.activateAbility(bullet, "ywc08c9htu-a2", {
          targets: { "target-weapon": [gun.objectId] },
        });
        expect(stat(weapon, "power")).toBe(1);
        passEffectsStack(game);
        expect(object(bullet).hostId).toBe(gun.objectId);
        expect(stat(weapon, "power")).toBe(own ? 3 : 1);
        if (expired) advanceToMain(game, p.id, game.state.turn.number);
        const top = p.zone("main-deck"),
          hits = own && matching ? 2 : 1;
        expect(stat(gun, "power")).toBe(initial + (own && !expired ? 2 : 0));
        p.declareAttack(hero, foe, { weaponIds: [gun.objectId] });
        expect(object(bullet).zone).toBe("intent");
        for (
          let step = 0;
          step < 64 && (game.state.combat || game.state.decision || game.state.stack.length);
          step++
        ) {
          const decision = currentDecision(game);
          if (decision?.kind === "order-triggered-abilities")
            answerDecision(game, "order-triggered-abilities", decision.pendingTriggerIds);
          else if (decision?.kind === "choose-retaliators")
            answerDecision(game, "choose-retaliators", []);
          else {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error("Missing combat window");
            game.player(wait.playerId).pass();
          }
        }
        expect(game.state.combat).toBeNull();
        expect(object(foe).damage).toBe(initial + 2 + (own && !expired ? 2 : 0));
        expect(top.filter((c) => object(c).zone === "graveyard")).toEqual(top.slice(0, hits));
      });
