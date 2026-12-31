import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { venousCore } from "../../PRD/items/venous-core.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { platedBullet } from "../../P24/items/plated-bullet.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { lesserBoonOfAwilix } from "./lesser-boon-of-awilix.ts";
import { it, expect } from "vitest";

/** @covers jQMIfe3Xvw-a1 */
for (const count of [0, 1, 4])
  it(`returns ${count} Regalia across banishments to each owner's material deck`, () => {
    const { p, q, r, object, bestow, answer } = pantheon(lesserBoonOfAwilix, {
      zones: { banishment: [trainingSword, platedBullet, woodlandSquirrels] },
      second: { banishment: [trainingSword, steelSlug] },
      third: { banishment: [venousCore] },
    });
    const candidates = [
      p.card(trainingSword),
      q.card(steelSlug),
      q.card(trainingSword),
      r.card(venousCore),
      p.card(platedBullet),
    ];
    bestow(0);
    const choose = (ids: readonly string[]) => answer({ targets: { "target-cards": ids } });
    expect(() => choose(candidates.map((c) => c.objectId))).toThrow();
    expect(() => choose([p.card(woodlandSquirrels, { zone: "banishment" }).objectId])).toThrow();
    choose(candidates.slice(0, count).map((c) => c.objectId));
    for (const [i, ref] of candidates.entries()) {
      expect(object(ref).zone).toBe(i < count ? "material-deck" : "banishment");
      const owner = i === 0 || i === 4 ? p : i === 3 ? r : q;
      expect(owner.zone(i < count ? "material-deck" : "banishment")).toContainEqual(ref);
    }
  });
