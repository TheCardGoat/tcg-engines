import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { venousCore } from "../items/venous-core.ts";
import { prototypePistol } from "../../P24/weapons/prototype-pistol.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { lesserBoonOfProxia } from "./lesser-boon-of-proxia.ts";
import { it, expect } from "vitest";

/** @covers bHMPShtaSt-a1 */
it("summons a token copy of an opposing zero-memory Regalia without moving the original", () => {
  const { p, q, r, object, bestow, answer } = pantheon(lesserBoonOfProxia, {
    reserve: 3,
    zones: { field: [trainingSword] },
    second: { field: [woodlandSquirrels, venousCore] },
    third: { field: [prototypePistol] },
  });
  const real = r.card(prototypePistol);
  bestow(3);
  const target = (ref: typeof real) => answer({ targets: { "copied-object": [ref.objectId] } });
  for (const invalid of [
    p.card(trainingSword),
    q.card(woodlandSquirrels, { zone: "field" }),
    q.card(venousCore),
  ])
    expect(() => target(invalid)).toThrow();
  target(real);
  const [copy] = p
    .zone("field")
    .filter((c) => object(c).isToken && c.definitionId !== pantheonBarrier.canonicalId);
  expect(copy).toBeDefined();
  expect(object(copy!)).toMatchObject({
    controllerId: p.id,
    isToken: true,
    counters: { durability: object(real).counters.durability },
  });
  expect(object(real)).toMatchObject({ controllerId: r.id, isToken: false, zone: "field" });
  expect(p.cards(prototypePistol, { zone: "field" })).toHaveLength(1);
});
