import { it, expect } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { gallery, red, blue, green, triggers, roundTrip, select, spent } from "./nexus-helpers.ts";
const master = gallery("ac7-107"),
  weapon = gallery("ac7-203");
const bug = clashCard({
  id: "bug",
  name: "Beetle",
  cost: { total: 0 },
  colors: [],
  affiliation: "rogue",
  attack: 5,
  defense: 6,
});
const ally = clashCard({ ...bug, id: "ally", name: "Wasp", affiliation: "rogue" });
const foe = clashCard({ ...bug, id: "foe", name: "Spider", affiliation: "rogue" });
const slay = action({
  id: "slay",
  name: "Slay",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const bounce = action({
  ...slay,
  id: "return",
  name: "Return",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "friendly" },
    },
  ],
});
const recover = action({
  ...slay,
  id: "recover",
  name: "Recover",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["oblivion"], cardTypes: ["clash"], controller: "friendly" },
    },
  ],
});
const definitions = [...stagedCardData, bug, ally, foe, slay, bounce, recover];
it.each(["own", "other", "oblivion", "above threshold"])(
  "AC7-107 grants one mark per batch of Clash cards returned from play (%s)",
  (mode) => {
    const owner = {
      contender: master,
      health: mode === "above threshold" ? 21 : 20,
      hand: [bounce, recover],
      clash: [bug, ally],
      oblivion: [bug],
    };
    const opponent = { clash: [foe], hand: [bounce] };
    const g = Spec.fromFixture({
      definitions,
      playerOne: mode === "other" ? opponent : owner,
      playerTwo: mode === "other" ? owner : opponent,
    });
    g.playerOne.play(mode === "oblivion" ? recover : bounce);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    if (mode === "other") {
      expect(g.playerOne.at(foe, "hand").counters.scarab).toBeUndefined();
      return;
    }
    if (mode !== "oblivion") {
      expect(g.playerOne.at(bug, "hand")).toBeTruthy();
      expect(g.playerOne.zone(ally)).toBe("hand");
    }
    const count = mode === "own" ? 1 : 0;
    expect(g.playerTwo.at(foe, "clash").counters.scarab ?? 0).toBe(count);
    expect(g.playerTwo.atk(foe)).toBe(5 - count);
  },
);
it.each([2, 3])(
  "AC7-107 removes exactly three Scarabs from opposing Clash cards only (total %i)",
  (count) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: master,
        health: 17,
        deck: [green, red],
        clash: [{ card: foe, counters: { scarab: 3 } }],
      },
      playerTwo: {
        clash: [
          { card: bug, counters: { scarab: 1 } },
          { card: ally, counters: { scarab: count - 1, streak: 1 } },
        ],
      },
    });
    if (count < 3) {
      expect(g.playerOne.activateFail(g.playerOne.contender(), 2)).toBeTruthy();
      return;
    }
    g.playerOne.activate(g.playerOne.contender(), 2);
    triggers(g);
    for (const target of [ally, bug, ally]) {
      select(g, target.name);
      triggers(g);
      g = roundTrip(g);
    }
    expect(g.playerOne.zone(green)).toBe("hand");
    expect(g.playerOne.zone(red)).toBe("deck");
    expect(g.playerTwo.at(ally, "clash").counters).toMatchObject({ scarab: 0, streak: 1 });
    expect(g.playerTwo.atk(bug)).toBe(5);
    expect(g.playerOne.at(foe, "clash").counters.scarab).toBe(3);
  },
);
it.each([
  [10, true],
  [10, false],
  [11, true],
] as const)(
  "AC7-107 the defeated card's controller transfers its Scarabs only under an open Portal at 10 or less (%i, %s)",
  (health, portalOpen) => {
    let g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerOne: { contender: master, health, hand: [slay], clash: [foe] },
      playerTwo: { clash: [{ card: bug, counters: { scarab: 2 } }, ally] },
    });
    g.playerOne.play(slay, bug);
    triggers(g);
    const applies = portalOpen && health === 10;
    if (applies) {
      g = roundTrip(g);
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
      select(g, ally.name);
      triggers(g);
    }
    expect(g.playerTwo.zone(bug)).toBe("oblivion");
    expect(g.playerTwo.at(ally, "clash").counters.scarab ?? 0).toBe(applies ? 2 : 0);
    expect(g.playerTwo.atk(ally)).toBe(applies ? 3 : 5);
  },
);
it("AC7-203 counts only opposing Clash Scarabs, marks, detaches and snapshots the attack bonus", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: master,
      health: 20,
      accessory: [weapon],
      resource: [blue, blue],
      clash: [{ card: bug, counters: { scarab: 2 } }],
      deck: [green, blue],
    },
    playerTwo: { clash: [{ card: foe, counters: { scarab: 2 } }], deck: [green, red] },
  });
  const a = g.playerOne;
  expect(a.activateFail(weapon, 0, foe)).toBeTruthy();
  a.attach(weapon, a.contender());
  triggers(g);
  expect(spent(g)).toHaveLength(2);
  expect(a.atk(a.contender())).toBe(1);
  expect(a.dfn(a.contender())).toBe(2);
  a.activate(weapon, 0, foe);
  triggers(g);
  expect(g.playerTwo.atk(foe)).toBe(2);
  expect(a.activateFail(weapon, 0, foe)).toBeTruthy();
  a.attack(a.contender(), g.playerTwo.contender());
  triggers(g);
  g = roundTrip(g);
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(1);
  g.clashToDamage();
  triggers(g);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(3);
  g.playerTwo.endTurn();
  triggers(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(0);
});
