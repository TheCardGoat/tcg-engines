import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { dematerialize } from "./dematerialize.ts";
import { it, expect } from "vitest";

/** @covers b1k0zi5h8a-a1 */
for (const branch of ["ours", "theirs", "borrowed", "lost"])
  it(`returns regalia to its owner's material deck, ${branch}`, () => {
    const take = transferObjects("WEAPON");
    const { p, q, game, object, pay } = cardScenario(dematerialize, {
      reserve: 6,
      zones: { field: [trainingSword, giantTortoise], hand: [dematerialize, take, reduceToAsh] },
      opponent: { field: [trainingSword] },
    });
    const owner = branch === "ours" ? p : q,
      weapon = owner.card(trainingSword);
    if (branch === "borrowed") {
      p.activate(take);
      passEffectsStack(game);
      expect(object(weapon).controllerId).toBe(p.id);
    }
    expect(() =>
      p.activate(dematerialize, {
        targets: { "target-1": [p.card(giantTortoise).objectId] },
        reservePayment: pay(3),
      }),
    ).toThrow();
    const targets = { "target-1": [weapon.objectId] };
    p.activate(dematerialize, { reservePayment: pay(3), targets });
    if (branch === "lost") p.activate(reduceToAsh, { reservePayment: pay(3), targets });
    passEffectsStack(game);
    expect(object(weapon).zone).toBe(branch === "lost" ? "banishment" : "material-deck");
    if (branch !== "lost") expect(owner.zone("material-deck")).toContainEqual(weapon);
    expect((owner === p ? q : p).zone("material-deck")).toHaveLength(0);
  });
