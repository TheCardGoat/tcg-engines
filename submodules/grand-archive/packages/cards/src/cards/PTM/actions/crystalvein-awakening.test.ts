import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { memoriteObelith } from "../tokens/memorite-obelith.ts";
import { crystalveinAwakening } from "./crystalvein-awakening.ts";
import { it, expect } from "vitest";

/** @covers jH3ZOavGPR-a1 */
/** @covers jH3ZOavGPR-a2 */
for (const name of ["Merlin", "Other"])
  for (const wind of [1, 2])
    for (const reveal of [false, true])
      it(`summons an Obelith and adds the second sheen only with Imbue, lineage=${name}, wind=${wind}, reveal=${reveal}`, () => {
        const { p, game, stat, object } = cardScenario(crystalveinAwakening, {
          name,
          definitions: [memoriteObelith],
          zones: {
            hand: [crystalveinAwakening, galesMare, wind === 2 ? galesMare : giantTortoise],
          },
        });
        const source = p.card(crystalveinAwakening),
          reservePayment = p
            .zone("hand")
            .filter((c) => c.objectId !== source.objectId)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const use = () =>
          p.activate(source, { reservePayment, ...(reveal ? { revealForImbue: true } : {}) });
        if (reveal && name !== "Merlin") {
          const before = game.state;
          expect(use).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        use();
        const imbued = wind === 2 && reveal;
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(imbued);
        passEffectsStack(game);
        const token = p.card(memoriteObelith);
        expect(object(token)).toMatchObject({ zone: "field", controllerId: p.id, isToken: true });
        expect(object(token).counters["named:sheen"]).toBe(imbued ? 2 : 1);
        expect(stat(token, "power")).toBe(imbued ? 2 : 1);
      });
