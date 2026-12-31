import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { spiritShard } from "../../MRC/tokens/spirit-shard.ts";
import { describe, it, expect } from "vitest";
import { wrathfulSlime } from "../../HVN/allies/wrathful-slime.ts";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { azraelArchangelOfMateria } from "./azrael-archangel-of-materia.ts";

/** @covers eDCnvWoGxf-a1 */
describe("Azrael, Archangel of Materia — Imbue keyword", () => {
  proveImbueKeyword({
    card: azraelArchangelOfMateria,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
    donor: wrathfulSlime,
  });
});

/** @covers eDCnvWoGxf-a2 */
for (const imbued of [true, false])
  for (const owner of ["self", "other", "borrowed"])
    it(`replaces the eligible object with its controller's Spirit Shard only if imbued, owner=${owner}, imbued=${imbued}`, () => {
      const borrow = transferObjects("ALLY");
      const { game, p, q, object } = cardScenario(azraelArchangelOfMateria, {
        definitions: [spiritShard],
        zones: {
          hand: [borrow, azraelArchangelOfMateria, ...copies(3, productionCrawldroid)],
          field: [blitzMage, trainingSword],
        },
        opponent: { field: [blitzMage, giantTortoise] },
      });
      const actor = owner === "other" ? q : p,
        other = actor === p ? q : p,
        target = (owner === "self" ? p : q).card(blitzMage);
      if (owner === "borrowed") {
        p.activate(borrow);
        passEffectsStack(game);
        expect(object(target).controllerId).toBe(p.id);
      }
      p.activate(azraelArchangelOfMateria, {
        revealForImbue: imbued,
        reservePayment: p
          .cards(productionCrawldroid)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      announceTrigger(
        game,
        [target],
        [
          [p.card(azraelArchangelOfMateria)],
          [p.card(trainingSword)],
          [q.card(giantTortoise)],
          [p.zone("field")[0]!],
        ],
        "target-object",
      );
      expect(object(target).zone).toBe("field");
      resolveEntryTop(game);
      expect(game.state.stack).toHaveLength(0);
      expect(object(target).zone).toBe(imbued ? "graveyard" : "field");
      expect(other.cards(spiritShard, { zone: "field" })).toHaveLength(0);
      const tokens = actor.cards(spiritShard, { zone: "field" });
      expect(tokens).toHaveLength(Number(imbued));
      if (imbued)
        expect(object(tokens[0]!)).toMatchObject({ controllerId: actor.id, isToken: true });
    });
