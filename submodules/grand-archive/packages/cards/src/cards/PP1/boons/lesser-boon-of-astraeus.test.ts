import { advanceToMain } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { gloriousPresence } from "../../HVN/phantasias/glorious-presence.ts";
import { aquamirageWhisper } from "../../P25/weapons/aquamirage-whisper.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { jewelOfEnlightenment } from "../../DOA/items/jewel-of-enlightenment.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfAstraeus } from "./lesser-boon-of-astraeus.ts";
import { it, expect } from "vitest";

/** @covers 4ZpWIJAmSC-a1 */
for (const chosen of [woodlandSquirrels, jewelOfEnlightenment, trainingSword])
  it(`suppresses ${chosen.slug} as a Spell once and returns it at the next end phase`, () => {
    const { game, p, q, hero, object, boon, pay, pass, bestow } = pantheon(lesserBoonOfAstraeus, {
      reserve: 8,
      second: { field: [chosen, aquamirageWhisper, gloriousPresence] },
    });
    const selected = q.card(chosen, { zone: "field" }),
      incarnation = object(selected).incarnation;
    bestow(2);
    const use = (ref: typeof hero) =>
      p.activateAbility(boon, "4ZpWIJAmSC-a1", {
        reservePayment: pay(3),
        targets: { "target-1": [ref.objectId] },
      });
    for (const invalid of [hero, q.card(aquamirageWhisper), q.card(gloriousPresence)])
      expect(() => use(invalid)).toThrow();
    use(selected);
    expect(object(selected).zone).toBe("field");
    pass();
    expect(object(selected).zone).toBe("banishment");
    advanceToMain(game, q.id);
    expect(object(selected)).toMatchObject({
      controllerId: q.id,
      zone: "field",
      incarnation: incarnation + 2,
    });
    advanceToMain(game, p.id);
    expect(() => use(selected)).toThrow();
  });
