import { expect, it } from "vitest";
import type { GrandArchiveTestCardDefinition } from "@tcg/grand-archive-engine/testing";
import { cardScenario, resumeScenario } from "./card-scenario.ts";
import { announceTrigger } from "./announce-trigger.ts";
import { advanceCombatToTrigger, advanceToMain, passEffectsStack } from "./decisions.ts";
import { trainingSession } from "../cards/DOA/actions/training-session.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";

export function proveGraveyardBanishTrigger(
  card: GrandArchiveTestCardDefinition,
  timing: "on-enter" | "on-attack",
) {
  for (const own of [false, true])
    for (const amount of [0, 1, 2])
      it(`targets up to two distinct cards in one graveyard at announcement, own=${own}, count=${amount}`, () => {
        const { p, q, game, pay } = cardScenario(card, {
          reserve: 5,
          zones: {
            hand: [card, trainingSession],
            graveyard: [giantTortoise, fireball, woodlandSquirrels],
            "main-deck": [fireball, fireball],
          },
          opponent: {
            graveyard: [giantTortoise, fireball, woodlandSquirrels],
            "main-deck": [fireball, fireball],
          },
        });
        const source = p.card(card);
        p.activate(source, { reservePayment: pay(2) });
        passEffectsStack(game);
        if (timing === "on-attack") {
          p.activate(trainingSession, {
            targets: { "target-1": [source.objectId] },
            reservePayment: pay(2),
          });
          passEffectsStack(game);
          advanceToMain(game, p.id, game.state.turn.number);
          p.declareAttack(source, q.zone("field")[0]!);
          advanceCombatToTrigger(game);
        }
        const actor = own ? p : q,
          other = own ? q : p;
        const [first, second, third] = actor.zone("graveyard");
        const targets = [first!, second!].slice(0, amount);
        announceTrigger(
          game,
          targets,
          [
            [first!, first!],
            [first!, second!, third!],
            [first!, other.zone("graveyard")[0]!],
            [p.zone("hand")[0]!],
            [source],
          ],
          "target-graveyard-cards",
        );
        for (const ref of targets) expect(game.state.objects[ref.objectId]?.zone).toBe("graveyard");
        const resumed = resumeScenario(game);
        passEffectsStack(resumed.game);
        expect(resumed.game.state.decision).toBeNull();
        for (const pl of [p, q])
          for (const ref of pl.zone("graveyard")) {
            const banished = targets.some((t) => t.objectId === ref.objectId);
            expect(resumed.object(ref)).toMatchObject({
              zone: banished ? "banishment" : "graveyard",
              ownerId: pl.id,
            });
          }
      });
}
