import { expect, it } from "vite-plus/test";
import { getCard, hawk, titan, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, getDefinition } from "../index.ts";
import {
  staged,
  white,
  red,
  green,
  black,
  blue,
  settle,
  select,
  triggers,
  roundTrip,
  resolve,
  spent,
} from "./nexus-helpers.ts";

const indulge = staged(32),
  guard = staged(33),
  arrow = staged(70),
  explosive = staged(107),
  haste = staged(143),
  fling = staged(178),
  mark = staged("ac-ac7-139");
const rock = getCard("ac-ac2-088"),
  wings = staged(100),
  entity = staged(42),
  forming = staged(41),
  close = staged(112),
  swarm = staged(190),
  garden = getCard("ac-ac3-058");
const clash = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const defeat = action({
  id: "defeat",
  name: "Test Defeat",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "defeat", target: clash }],
});
const displace = action({
  id: "displace",
  name: "Test displacement",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash"], cardTypes: ["action"] } },
  ],
});
const damage = action({
  id: "injure",
  name: "Test damage",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "dealDamage", amount: 2, damageType: "non-clash", target: clash }],
});
const protect = action({
  id: "safe",
  name: "Test shield",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "grantProtection", target: clash, damageType: "any", duration: "endOfTurn" }],
});
const relicOnly = action({
  id: "relicOnly",
  name: "Test Relic",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "addCounters",
      counter: "collection",
      amount: 1,
      target: {
        type: "card",
        zones: ["clash", "accessory"],
        cardTypes: ["accessory"],
        subtypes: ["relic"],
        chosen: true,
      },
    },
  ],
});
const mecha = { ...titan, id: "mecha", name: "Mecha Drailia, Test" };
const defs = [...stagedCardData, defeat, displace, damage, protect, relicOnly, mecha];
it.each(["clash", "weapon", "relic"])(
  "311.4-5 attaches after Standby, uses no Weapon slot and discards on host departure (%s)",
  (kind) => {
    let g = Spec.fromFixture({
      definitions: defs,
      playerOne: {
        hand: [indulge, displace, defeat],
        resource: [black, white],
        accessory: [wings, rock],
        clash: [entity],
      },
      playerTwo: { hand: [green, red] },
    });
    const host = kind === "clash" ? entity : kind === "weapon" ? wings : rock;
    const id = g.playerOne.play(indulge, host).instanceId;
    expect(g.state.cards[id].zone).toBe("standby");
    expect(g.state.cards[id].attachedTo).toBeUndefined();
    g = roundTrip(g);
    triggers(g);
    const holder = g.playerOne.at(host, kind === "clash" ? "clash" : "accessory").instanceId;
    expect(g.state.cards[id].attachedTo).toBe(holder);
    g.playerOne.play(displace);
    triggers(g);
    expect(g.state.cards[id].attachedTo).toBe(holder);
    g.playerOne.attach(wings, entity);
    expect(g.playerOne.at(wings, "clash").attachedTo).toBe(
      g.playerOne.at(entity, "clash").instanceId,
    );
    g.playerOne.play(defeat, entity);
    settle(g);
    if (kind === "clash") {
      expect(g.state.cards[id].zone).toBe("oblivion");
      resolve(g, "player-two");
      triggers(g);
      expect(g.playerTwo.handCount()).toBe(1);
    } else {
      expect(g.state.cards[id].attachedTo).toBe(holder);
      expect(g.playerTwo.handCount()).toBe(2);
    }
  },
);
it("33 animates a Relic, retains its Accessory selectors and returns it on Defeat", () => {
  let g = Spec.fromFixture({
    definitions: defs,
    playerOne: { hand: [guard, relicOnly, defeat], accessory: [rock], resource: [black, black] },
  });
  const id = g.playerOne.at(rock, "accessory").instanceId;
  g.playerOne.play(guard);
  settle(g);
  select(g, rock.name);
  triggers(g);
  g = roundTrip(g);
  expect(getDefinition(g.state, id).cardType).toBe("clash");
  expect(g.playerOne.atk(rock)).toBe(2);
  expect(g.playerOne.dfn(rock)).toBe(2);
  g.playerOne.play(relicOnly, rock);
  triggers(g);
  expect(g.playerOne.atk(rock)).toBe(3);
  g.playerOne.play(defeat, rock);
  triggers(g);
  expect(g.playerOne.zone(rock)).toBe("hand");
  expect(getDefinition(g.state, id).cardType).toBe("accessory");
  expect(g.playerOne.zone(guard)).toBe("oblivion");
});
it("70 doubles only incoming Clash damage, never non-clash damage or outgoing combat", () => {
  const adapt = staged(39);
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: { hand: [arrow, damage], clash: [swarm], resource: [green] },
    playerTwo: { clash: [{ card: adapt, ready: false }] },
  });
  g.playerOne.play(arrow);
  settle(g);
  select(g, adapt.name);
  triggers(g);
  g.playerOne.play(damage, adapt);
  triggers(g);
  expect(g.playerTwo.dfn(adapt)).toBe(3);
  const first = g.state.moveLog.length;
  g.playerOne.attack(swarm, adapt);
  g.clashToDamage();
  triggers(g);
  // Primary phase damage has expired. Four points alone cannot defeat a 5 DEF card.
  expect(
    g.state.moveLog
      .slice(first)
      .flatMap((m) => (m.damage ? [m.damage.amount] : []))
      .sort(),
  ).toEqual([4, 8]);
  expect(g.playerOne.zone(swarm)).toBe("clash");
  expect(g.playerTwo.zone(adapt)).toBe("oblivion");
});
it.each([true, false])(
  "107 requires a Weapon, blocks keyword grants and may recover only on defeat (%s)",
  (take) => {
    const denied = Spec.fromFixture({
      definitions: defs,
      playerOne: { hand: [explosive], resource: [white], clash: [forming] },
    });
    expect(denied.playerOne.playFail(explosive, forming)).toBeTruthy();
    const g = Spec.fromFixture({
      definitions: defs,
      playerOne: {
        hand: [explosive, defeat],
        accessory: [wings],
        resource: [white, white, white],
        clash: [forming],
      },
    });
    const id = g.playerOne.at(forming, "clash").instanceId;
    g.playerOne.play(explosive, forming);
    triggers(g);
    expect(effectiveKeywords(g.state, id)).toEqual([]);
    g.playerOne.attach(wings, forming);
    triggers(g);
    expect(effectiveKeywords(g.state, id)).toEqual([]);
    g.playerOne.play(defeat, forming);
    triggers(g);
    resolve(g, take ? "yes" : "no");
    triggers(g);
    expect(g.playerOne.zone(explosive)).toBe(take ? "hand" : "oblivion");
    expect(g.playerOne.zone(forming)).toBe("oblivion");
    expect(spent(g)).toHaveLength(take ? 3 : 2);
  },
);
it.each([true, false])("143 may move to another friendly Clash card on Defeat (%s)", (move) => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: { hand: [haste, defeat], resource: [blue, blue], clash: [entity, forming] },
  });
  const id = g.playerOne.play(haste).instanceId;
  settle(g);
  select(g, entity.name);
  triggers(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(entity, "clash").instanceId)).toContain(
    "superspeed",
  );
  g.playerOne.play(defeat, entity);
  triggers(g);
  select(g, move ? forming.name : "Done");
  triggers(g);
  const destination = g.playerOne.at(forming, "clash").instanceId;
  expect(g.state.cards[id].attachedTo).toBe(move ? destination : undefined);
  expect(effectiveKeywords(g.state, destination).includes("superspeed")).toBe(move);
  expect(g.playerOne.zone(entity)).toBe("oblivion");
});
it("178 the attached card's controller must play a Clashground, prevention does not absorb its five damage", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: { hand: [fling, garden], resource: [red, white] },
    playerTwo: { hand: [garden, protect, damage], clash: [swarm], resource: [white] },
  });
  g.playerOne.play(fling, swarm);
  triggers(g);
  g.playerOne.play(garden);
  triggers(g);
  expect(g.playerTwo.dfn(swarm)).toBe(7);
  g.playerTwo.turn();
  g.playerTwo.play(protect, swarm);
  triggers(g);
  g.playerTwo.play(garden);
  triggers(g);
  expect(g.playerTwo.dfn(swarm)).toBe(2);
  g.playerTwo.play(damage, swarm);
  triggers(g);
  expect(g.playerTwo.dfn(swarm)).toBe(2);
});
it.each([true, false])(
  "AC7 Target Acquired grants its Defeat ability only under Mecha Drailia (%s)",
  (enabled) => {
    const g = Spec.fromFixture({
      definitions: defs,
      playerOne: {
        contender: enabled ? mecha : titan,
        clash: [entity, close],
        hand: [mark, defeat],
        resource: [blue, blue],
      },
    });
    g.playerOne.play(mark, entity);
    triggers(g);
    const id = g.playerOne.at(entity, "clash").instanceId;
    expect(g.playerOne.atk(entity)).toBe(1);
    expect(effectiveKeywords(g.state, id)).toContain("daunting");
    g.playerOne.play(defeat, entity);
    settle(g);
    if (enabled) resolve(g, g.playerOne.at(close, "clash").instanceId);
    triggers(g);
    expect(g.playerOne.at(close, "clash").counters.bounty ?? 0).toBe(enabled ? 1 : 0);
    expect(g.playerOne.zone(mark)).toBe(enabled ? "hand" : "oblivion");
  },
);
