import { pantheon } from "../../../testing/pantheon.ts";
import { sharedFervor } from "./shared-fervor.ts";
import { it, expect } from "vitest";

/** @covers RnUpMoSb4w-a1 */
for (const four of [true, false])
  it(`draws for each player into their own memory and gives Favor only to the activator, four=${four}`, () => {
    const { p, players, object, pay, pass, hasFavor } = pantheon(sharedFervor, {
      reserve: 1,
      zones: { hand: [sharedFervor] },
      fourth: four ? {} : undefined,
    });
    const top = players.map((actor) => actor.zone("main-deck")[0]!);
    p.activate(sharedFervor, { reservePayment: pay(1) });
    expect(hasFavor()).toBe(false);
    pass();
    for (const [index, actor] of players.entries()) {
      expect(object(top[index]!)).toMatchObject({ zone: "memory", ownerId: actor.id });
      expect(actor.zone("memory")).toHaveLength(actor.id === p.id ? 2 : 1);
      expect(hasFavor(actor)).toBe(actor.id === p.id);
    }
  });
