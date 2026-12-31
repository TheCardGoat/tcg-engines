import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { volnia } from "../tokens/volnia.ts";
import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { silvershine } from "../../ALC/tokens/silvershine.ts";
import { zinnVolniaAbbess } from "./zinn-volnia-abbess.ts";
import { it, expect } from "vitest";

/** @covers N0GEBrywbW-a1 */
for (const name of ["Arisanna", "Lorraine"])
  for (const token of ["Silvershine", "Fraysia", "Blightroot"] as const)
    for (const opponent of [false, true])
      for (const amount of [1, 3])
        it(`${name} summons ${amount} ${token}, opponent=${opponent}`, () => {
          const summon = entryConditionResponse("flowers", {
            kind: "summon",
            object: token,
            amount,
            controller: opponent ? "opponent" : "controller",
          });
          const { game, p, q, object } = cardScenario(zinnVolniaAbbess, {
            name,
            zones: { field: [zinnVolniaAbbess], hand: [summon] },
            definitions: [silvershine, fraysia, blightroot, volnia],
          });
          p.activate(summon);
          passEffectsStack(game);
          const ordinary = { Silvershine: silvershine, Fraysia: fraysia, Blightroot: blightroot };
          const replacement = name === "Arisanna" && !opponent && token !== "Blightroot";
          const expected = replacement ? volnia : ordinary[token];
          const controller = opponent ? q : p;
          const tokens = controller.zone("field").filter((ref) => object(ref).isToken);
          expect(tokens.map((ref) => ref.definitionId)).toEqual(
            Array(amount).fill(expected.canonicalId),
          );
          expect(game.state.eventHistory.filter((e) => e.type === "tokens-summoned")).toHaveLength(
            1,
          );
          expect(
            (opponent ? p : q).zone("field").filter((ref) => object(ref).isToken),
          ).toHaveLength(0);
        });
