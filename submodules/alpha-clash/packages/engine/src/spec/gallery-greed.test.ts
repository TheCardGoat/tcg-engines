import { expect, it } from "vite-plus/test";
import { action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import {
  gallery,
  red,
  black,
  blue,
  green,
  roundTrip,
  select,
  resolve,
  triggers,
  settle,
  spent,
} from "./nexus-helpers.ts";
const iron = gallery("ac6-001"),
  greed = gallery("ac6-044"),
  teacher = gallery("ac6-072"),
  merciful = gallery("ac6-077"),
  master = gallery("ac6-110"),
  shield = gallery("ac6-128");
const rogue = clashCard({
  id: "rogue",
  name: "Rogue",
  colors: [],
  affiliation: "rogue",
  cost: { total: 0 },
  attack: 4,
  defense: 5,
});
const relic = accessory({
  id: "relic",
  name: "Relic",
  colors: [],
  subtype: "relic",
  cost: { total: 0 },
  abilities: [],
});
const draw = action({
  id: "draw",
  name: "Draw",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const both = action({
  ...draw,
  id: "both",
  name: "Draw both",
  effects: [{ type: "draw", controller: "any", amount: 1 }],
});
const buff = action({
  ...draw,
  id: "buff",
  name: "Buff",
  subtype: "clash-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
      attack: 2,
      duration: "endOfClash",
    },
  ],
});
const definitions = [...stagedCardData, rogue, relic, draw, both, buff];
it("AC6-001 recycles only the top card of Oblivion and can banish ten others to ready once", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: iron,
      health: 12,
      oblivion: [blue, ...Array.from({ length: 10 }, () => red)],
      deck: [black, green],
    },
  });
  const [top] = g.state.oblivionOrder["player-one"];
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  triggers(g);
  resolve(g, "yes");
  expect(g.state.deckOrder["player-one"].at(-1)).toBe(top);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
  g.clashToDamage();
  triggers(g);
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  for (let i = 0; i < 10; i++) {
    const choice = g.state.pendingChoices[0];
    if (choice?.kind !== "modal") throw Error("Missing card " + i);
    resolve(g, choice.options[0].id);
    if (i === 3) g = roundTrip(g);
  }
  triggers(g);
  expect(g.playerOne.ready(g.playerOne.contender())).toBe(true);
  expect(Object.values(g.state.cards).filter((c) => c.zone === "banished")).toHaveLength(10);
  expect(g.playerOne.activateFail(g.playerOne.contender(), 1)).toBeTruthy();
});
it("AC6-044 needs a strict Accessory advantage before committing a cost", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [greed, relic], resource: [green, green, green, green] },
  });
  expect(g.playerOne.playFail(greed)).toMatch(/Accessories/i);
  expect(spent(g)).toHaveLength(0);
  g.playerOne.play(relic);
  triggers(g);
  g.playerOne.play(greed);
  triggers(g);
  expect(g.playerOne.zone(greed)).toBe("clash");
});
it("AC6-044 stops both players drawing outside their own Draw Steps through the opponent's turn", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [greed],
      accessory: [relic],
      hand: [both, draw],
      deck: [red, green, black],
    },
    playerTwo: { hand: [both], deck: [green, red, black] },
  });
  g.playerOne.activate(greed, 0, relic);
  triggers(g);
  expect(g.playerOne.zone(relic)).toBe("banished");
  g.playerOne.play(both);
  triggers(g);
  expect(g.playerOne.zone(red)).toBe("deck");
  expect(g.playerTwo.zone(green)).toBe("deck");
  g = roundTrip(g);
  g.playerOne.endTurn();
  triggers(g);
  expect(g.playerTwo.zone(green)).toBe("hand");
  g.playerTwo.pass();
  g.playerTwo.play(both);
  triggers(g);
  expect(g.playerTwo.zone(red)).toBe("deck");
  expect(g.playerOne.zone(red)).toBe("deck");
  g.playerTwo.endTurn();
  triggers(g);
  expect(g.playerOne.zone(red)).toBe("hand");
  g.playerOne.pass();
  g.playerOne.play(draw);
  triggers(g);
  expect(g.playerOne.zone(green)).toBe("hand");
});
it.each([10, 11])(
  "AC6-072 taxes only the first Action on the opponent's turn at health %i",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [draw, both], resource: [red] },
      playerTwo: { contender: teacher, health },
    });
    g.playerOne.play(draw);
    triggers(g);
    expect(spent(g)).toHaveLength(health === 10 ? 1 : 0);
    g.playerOne.play(both);
    triggers(g);
    expect(spent(g)).toHaveLength(health === 10 ? 1 : 0);
  },
);
it("AC6-072 bars only the attacking player from playing a Clash Buff when attacking this Contender", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [buff], resource: [red], clash: [rogue] },
    playerTwo: { contender: teacher, health: 10 },
  });
  const a = g.playerOne;
  a.attack(rogue, g.playerTwo.contender());
  settle(g);
  g.playerTwo.obstruct([]);
  expect(a.playFail(buff, rogue)).toMatch(/prevents playing Clash Buffs/);
});
it("AC6-072 may engage after clash damage to engage a still ready target", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [rogue, master] },
    playerTwo: { contender: teacher, health: 20 },
  });
  g.playerOne.attack(rogue, g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  if (g.state.pendingChoices[0]?.kind === "target")
    resolve(g, g.playerOne.at(master, "clash").instanceId);
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerTwo.ready(g.playerTwo.contender())).toBe(false);
  expect(g.playerOne.ready(master)).toBe(false);
});
it.each([4, 5])("AC6-077 checks hand size before the normal draw (%i)", (amount) => {
  const g = Spec.fromFixture({
    definitions,
    playerTwo: { clash: [merciful], hand: Array.from({ length: amount }, () => blue), health: 12 },
  });
  g.playerOne.endTurn();
  settle(g);
  if (amount === 4) {
    resolve(g, g.playerTwo.contender().instanceId);
    triggers(g);
    resolve(g, "yes");
    triggers(g);
  }
  expect(g.playerTwo.health()).toBe(amount === 4 ? 13 : 12);
  expect(g.playerTwo.handCount()).toBe(amount + 1);
});
it.each([true, false])(
  "AC6-110 draws only on open entry and then may toggle the Portal for a non-Trap play (%s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerOne: { hand: [master, relic], resource: [blue, blue, green], deck: [black, red] },
    });
    const a = g.playerOne;
    a.play(master);
    triggers(g);
    if (portalOpen) resolve(g, "yes");
    expect(a.zone(black)).toBe(portalOpen ? "hand" : "deck");
    a.play(relic);
    triggers(g);
    resolve(g, "yes");
    triggers(g);
    expect(g.state.portalOpen).toBe(!portalOpen);
  },
);
it.each([true, false])(
  "AC6-128 uses the chosen cost only after both cards were diminished (%s)",
  (enough) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [rogue] },
      playerTwo: {
        contender: teacher,
        health: 20,
        accessory: [{ card: shield, faceDown: true }],
        resource: [blue],
        deck: enough ? [master, draw, green] : [master],
      },
    });
    const b = g.playerTwo;
    g.playerOne.attack(rogue, b.contender());
    b.respond(shield);
    triggers(g);
    if (enough) {
      select(g, master.name);
      triggers(g);
      expect(g.state.sharedDamageBarriers[0]?.remaining).toBe(3);
    }
    expect(b.zone(master)).toBe("oblivion");
    g.clashToDamage();
    triggers(g);
    if (g.state.pendingChoices[0]?.kind === "option") resolve(g, "no");
    expect(b.health()).toBe(enough ? 20 : 17);
    expect(g.state.sharedDamageBarriers).toHaveLength(0);
  },
);
