import { it, expect } from "vite-plus/test";
import { getCard, accessory, clashCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import {
  black,
  white,
  red,
  blue,
  green,
  triggers,
  roundTrip,
  resolve,
  select,
  spent,
} from "./nexus-helpers.ts";
const weapon = accessory({
  id: "weapon",
  name: "Sword",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: { black: 1 },
  abilities: [],
});
const relic = accessory({
  id: "relic",
  name: "Stone",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [],
});
const candidate = clashCard({
  id: "candidate",
  name: "Courier",
  attack: 1,
  defense: 3,
  affiliation: "rogue",
  colors: [],
  cost: { total: 5 },
});
const costly = clashCard({
  ...candidate,
  id: "large",
  name: "Heavy",
  affiliation: "alpha",
  cost: { total: 6 },
});
const definitions = [weapon, relic, candidate, costly];
for (const card of [getCard("ac-ac1-004"), getCard("ac-ac6-180")]) {
  it.each(["loose", "attached", "relic", "opponent", "decline"])(
    card.id + " requires a friendly Weapon on entry (%s)",
    (mode) => {
      let g = Spec.fromFixture({
        definitions,
        playerOne: {
          hand: [card],
          clash: [candidate],
          resource: [black, black],
          accessory: mode === "opponent" ? [] : [mode === "relic" ? relic : weapon],
          deck: [red, green],
        },
        playerTwo: { accessory: [weapon] },
      });
      if (mode === "attached") {
        g.playerOne.attach(weapon, candidate);
        triggers(g);
      }
      g.playerOne.play(card);
      triggers(g);
      g = roundTrip(g);
      if (mode !== "relic" && mode !== "opponent") {
        resolve(g, mode === "decline" ? "no" : "yes");
        triggers(g);
      }
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.handCount()).toBe(mode === "loose" || mode === "attached" ? 1 : 0);
    },
  );
}
for (const card of [getCard("ac-ac1-049"), getCard("ac-vtd2-002-p-white")]) {
  it.each(["pick", "decline", "miss"])(
    card.id + " searches for an eligible Clash and puts it into hand (%s)",
    (mode) => {
      let g = Spec.fromFixture({
        definitions,
        playerOne: {
          hand: [card],
          resource: [white, blue, red],
          deck: [costly, candidate, weapon],
          clash: [candidate],
        },
        playerTwo: { clash: [costly] },
      });
      g.playerOne.play(card);
      triggers(g);
      resolve(g, mode === "decline" ? "no" : "yes");
      triggers(g);
      g = roundTrip(g);
      if (mode !== "decline") {
        const pending = g.state.pendingChoices[0];
        if (pending.kind !== "modal") throw new Error("Missing deck selection");
        expect(pending.options.map((o) => o.label)).toEqual([candidate.name, "Done"]);
        select(g, mode === "pick" ? candidate.name : "Done");
        triggers(g);
      }
      expect(g.playerOne.dfn(g.playerOne.at(candidate, "clash"))).toBe(5);
      expect(g.playerTwo.dfn(g.playerTwo.at(costly, "clash"))).toBe(5);
      expect(g.playerOne.handCount()).toBe(mode === "pick" ? 1 : 0);
      const logs = g.state.moveLog.filter(
        (m) => m.public && (m.type === "effect.shuffle" || m.type === "effect.reveal"),
      );
      expect(logs.map((m) => m.type)).toEqual(
        mode === "pick"
          ? ["effect.reveal", "effect.shuffle"]
          : mode === "miss"
            ? ["effect.shuffle"]
            : [],
      );
      if (mode === "pick") {
        expect(g.playerOne.hand(candidate)).toBeDefined();
        expect(logs[0].message).toContain(candidate.name);
      }
    },
  );
}
for (const card of [getCard("ac-ac4-030"), getCard("ac-vtd1-016-p-black")]) {
  it.each(["pay", "discount", "short", "color"])(
    card.id + " costs three with two black pips before Death (%s)",
    (mode) => {
      const g = Spec.fromFixture({
        definitions,
        playerOne: {
          contender: mode === "discount" ? getCard("ac-ac2-001") : undefined,
          hand: [card],
          resource:
            mode === "pay"
              ? [black, black, blue]
              : mode === "discount"
                ? [black, blue]
                : mode === "short"
                  ? [black, black]
                  : [black, red, blue],
          clash: [candidate],
        },
        playerTwo: { clash: [costly] },
      });
      const a = g.playerOne;
      if (mode === "color" || mode === "short") {
        expect(a.playFail(card, candidate, undefined, [costly])).toBeTruthy();
        expect(spent(g)).toHaveLength(0);
        expect(a.zone(candidate)).toBe("clash");
      } else {
        a.play(card, candidate, undefined, [costly]);
        triggers(g);
        expect(spent(g)).toHaveLength(mode === "pay" ? 3 : 2);
        expect(a.zone(candidate)).toBe("oblivion");
        expect(g.playerTwo.zone(costly)).toBe("oblivion");
      }
    },
  );
}
