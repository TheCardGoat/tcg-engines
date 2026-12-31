import { expect, it } from "vite-plus/test";
import { getCard, hawk, clashCard, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { staged, red, roundTrip, resolve, triggers } from "./nexus-helpers.ts";
const head = staged(170),
  city = staged(146),
  smack = staged(176);
const guard = clashCard({
  id: "guard",
  name: "Guard",
  cost: { total: 1 },
  colors: [],
  affiliation: "alpha",
  attack: 1,
  defense: 10,
});
const dragon = clashCard({ ...guard, id: "dragon", name: "Test", affiliation: "dragon" });
const blast = action({
  id: "blast",
  name: "Blast",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ],
});
const zero = action({
  id: "zero",
  name: "Zero",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      amount: 0,
      damageType: "non-clash",
      target: { type: "contender", controller: "opponent" },
    },
  ],
});
const definitions = [...stagedCardData, guard, dragon, blast, zero];
it.each(["none", "clashground", "dragon", "both", "decline", "in hand"])(
  "170 the controller can increase an opponent's effect, source is %s",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [blast], clashground: mode === "none" ? [city] : [] },
      playerTwo: {
        accessory: [head],
        hand: mode === "in hand" ? [dragon] : [],
        clashground: ["clashground", "both"].includes(mode) ? [city] : [],
        clash: ["dragon", "both"].includes(mode) ? [guard, dragon] : [guard],
      },
    });
    g.playerOne.play(blast, guard);
    triggers(g);
    const p = g.state.pendingChoices[0];
    expect(p).toMatchObject({
      kind: "option",
      playerId: "player-two",
      sourceId: g.playerTwo.at(head, "accessory").instanceId,
    });
    expect(
      g.fail({ type: "resolveChoice", choiceId: p.id, playerId: "player-one", optionId: "yes" }),
    ).toBeTruthy();
    expect(g.playerTwo.dfn(guard)).toBe(10);
    expect(g.playerOne.handCount()).toBe(0);
    g = roundTrip(g);
    resolve(g, mode === "decline" ? "no" : "yes");
    triggers(g);
    expect(g.playerTwo.dfn(guard)).toBe(
      mode === "decline" ? 8 : ["none", "in hand"].includes(mode) ? 7 : 6,
    );
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.playerTwo.handCount()).toBe(mode === "in hand" ? 1 : 0);
    expect(g.playerTwo.zone(head)).toBe(mode === "decline" ? "accessory" : "oblivion");
    expect(g.playerOne.zone(blast)).toBe("oblivion");
  },
);
it("170 both seats choose once per event even when the damage cannot be prevented", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [head], hand: [smack], resource: [red, red] },
    playerTwo: { accessory: [head], clash: [guard] },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.hand(smack).instanceId,
    modeIndex: 1,
    targetId: g.playerTwo.at(guard, "clash").instanceId,
  });
  triggers(g);
  expect(g.state.pendingChoices[0].playerId).toBe("player-one");
  resolve(g, "no");
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  g = roundTrip(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.dfn(guard)).toBe(7);
  expect(g.playerOne.zone(head)).toBe("accessory");
  expect(g.playerTwo.zone(head)).toBe("oblivion");
});
it("170 neither zero nor ordinary Clash damage can be increased", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [head], hand: [zero], clash: [hawk] },
  });
  g.playerOne.play(zero);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.playerOne.attack(hawk, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(head)).toBe("accessory");
});
it("170 Barrage remains non-clash damage and resumes every allocation once", () => {
  const machina = getCard("ac-ac1-108");
  let g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [head], clash: [machina] },
    playerTwo: { clash: [guard, dragon] },
  });
  g.playerOne.attack(machina, g.playerTwo.contender(), {
    [g.playerTwo.at(guard, "clash").instanceId]: 2,
    [g.playerTwo.at(dragon, "clash").instanceId]: 4,
  });
  expect(g.state.pendingChoices[0].kind).toBe("option");
  g = roundTrip(g);
  resolve(g, "yes");
  expect(g.playerTwo.dfn(guard)).toBe(7);
  expect(g.playerTwo.dfn(dragon)).toBe(6);
  expect(g.playerOne.zone(head)).toBe("oblivion");
});
