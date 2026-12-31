import { it, expect } from "vite-plus/test";
import { warden, getCard, clashCard, accessory, action, contender } from "@tcg/alpha-clash-cards";
import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
import { abilitiesForActivation, effectiveKeywords } from "../state.ts";
import {
  red,
  black,
  blue,
  green,
  roundTrip,
  resolve,
  select,
  spent,
  triggers,
} from "./nexus-helpers.ts";

const sonic = getCard("ac-ac4-141"),
  smoke = getCard("ac-ac5-027"),
  fire = getCard("ac-ac5-142"),
  blast = getCard("ac-st3-004"),
  frag = getCard("ac-st3-005"),
  tank = getCard("ac-ac7-029"),
  launcher = getCard("ac-ac4-025"),
  embrace = getCard("ac-ac4-032");
const unit = clashCard({
  id: "unit",
  affiliation: "alpha",
  name: "Pilot",
  attack: 4,
  defense: 8,
  cost: { total: 3 },
  colors: ["black"],
});
const foe = clashCard({ ...unit, affiliation: "alpha", id: "foe", name: "Rival" });
const spare = clashCard({
  ...unit,
  affiliation: "alpha",
  id: "spare",
  name: "Observer",
  colors: ["red"],
});
const large = clashCard({
  ...unit,
  affiliation: "alpha",
  id: "large",
  name: "Leader",
  cost: { total: 4 },
});
const gem = accessory({ id: "gem", name: "Gem", subtype: "relic", cost: { total: 0 }, colors: [] });
const wake = action({
  id: "wake",
  name: "Wake",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [
    {
      type: "ready",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [unit, foe, spare, large, gem, wake];
function attackWith(card: AcCardDefinition, engaged = false) {
  const game = Spec.fromFixture({
    definitions,
    playerOne: { hand: [wake], clash: [unit], accessory: [card], resource: [black, red] },
    playerTwo: {
      clash: [{ card: foe, ready: !engaged }, spare],
      accessory: [gem],
      hand: [red, black],
      resource: [blue, green],
      deck: [green, blue],
    },
  });
  const a = game.playerOne;
  a.attach(card, unit);
  a.attack(unit, game.playerTwo.contender());
  return game;
}
function throwAtRival(card: AcCardDefinition, engaged = false) {
  let g = attackWith(card, engaged);
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
  resolve(g, g.playerTwo.at(foe, "clash").instanceId);
  g = roundTrip(g);
  resolve(g, "yes");
  expect(g.playerOne.at(card, "clash").attachedTo).toBe(g.playerTwo.at(foe, "clash").instanceId);
  return g;
}
it.each([sonic, smoke, fire, blast, frag, tank])(
  "$name can be declined or moved for free on attack",
  (card) => {
    const g = attackWith(card);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "target") throw new Error("Missing Toss targets");
    expect(p.candidates).toEqual([
      g.playerTwo.at(foe, "clash").instanceId,
      g.playerTwo.at(spare, "clash").instanceId,
    ]);
    resolve(g, p.candidates[1]);
    resolve(g, "no");
    expect(g.playerOne.at(card, "clash").attachedTo).toBe(g.playerOne.at(unit, "clash").instanceId);
    expect(spent(throwAtRival(card))).toHaveLength(1);
  },
);
function changeTurn(g: Spec) {
  if (g.state.clash) g.clashToDamage();
  triggers(g);
  g.playerOne.endTurn();
  triggers(g);
  if (g.state.phase.name === "expansion") g.playerTwo.pass();
  triggers(g);
  return roundTrip(g);
}
it("ST3-004 readies the host and places it on its owner's deck before the normal draw (502.2)", () => {
  const g = changeTurn(throwAtRival(blast, true));
  expect(g.playerTwo.at(foe, "hand").zone).toBe("hand");
  expect(g.playerOne.at(blast, "oblivion").zone).toBe("oblivion");
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
});
it("ST3-004 ignores a host already ready and another card readying", () => {
  const g = changeTurn(throwAtRival(blast));
  expect(g.playerOne.at(blast, "clash").attachedTo).toBe(g.playerTwo.at(foe, "clash").instanceId);
});
it("ST3-004 also triggers from an effect that readies the attached Clash card", () => {
  const g = throwAtRival(blast, true);
  g.clashToDamage();
  triggers(g);
  const host = g.playerTwo.at(foe, "clash");
  g.playerOne.play(wake, host);
  triggers(g);
  expect(g.state.deckOrder["player-two"][0]).toBe(host.instanceId);
  expect(g.playerOne.at(blast, "oblivion").zone).toBe("oblivion");
});
it.each([true, false])("AC5-142 damages only the obstructing host (%s)", (obstruct) => {
  const g = throwAtRival(fire);
  const b = g.playerTwo;
  if (g.state.clash?.step === "counter") b.pass();
  b.obstruct([obstruct ? foe : spare]);
  triggers(g);
  expect(b.at(foe, "clash").phaseDamage).toBe(obstruct ? 4 : 0);
  expect(g.playerOne.at(fire, obstruct ? "oblivion" : "clash").zone).toBe(
    obstruct ? "oblivion" : "clash",
  );
});
it.each([sonic, smoke])("$name only stops the opposing host from obstructing", (card) => {
  const g = throwAtRival(card);
  if (g.state.clash?.step === "counter") g.playerTwo.pass();
  expect(g.playerTwo.obstructFail([foe])).toContain("obstruct");
  g.playerTwo.obstruct([spare]);
});

it.each(["Attached Clash card", "Opposing Contender"])(
  "ST3-005 lets the Weapon controller choose %s",
  (choice) => {
    let g = changeTurn(throwAtRival(frag));
    const life = g.playerTwo.health();
    g.playerTwo.attack(foe, g.playerOne.contender());
    g = roundTrip(g);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
    select(g, choice);
    triggers(g);
    // The Warden prevents one of the three damage under 117.2b.
    expect(g.playerTwo.health()).toBe(life - (choice === "Opposing Contender" ? 2 : 0));
    expect(g.playerTwo.at(foe, "clash").phaseDamage).toBe(choice === "Opposing Contender" ? 0 : 3);
    expect(g.playerOne.at(frag, "oblivion").zone).toBe("oblivion");
  },
);
it("AC7-029 targets an Accessory of the attacking player only when its host attacks", () => {
  const g = changeTurn(throwAtRival(tank));
  const b = g.playerTwo;
  b.attack(spare, g.playerOne.contender());
  triggers(g);
  expect(g.playerOne.at(tank, "clash").attachedTo).toBe(b.at(foe, "clash").instanceId);
  g.clashToDamage();
  triggers(g);
  b.attack(foe, g.playerOne.contender());
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "target") throw new Error("Missing anti-tank target");
  expect(p.candidates).toEqual([b.at(gem, "accessory").instanceId]);
  resolve(g, p.candidates[0]);
  triggers(g);
  expect(b.at(gem, "oblivion").zone).toBe("oblivion");
  expect(g.playerOne.at(tank, "oblivion").zone).toBe("oblivion");
});
it("AC4-141 the opposing player pays two, then only their current Clash cards lose attack until their next turn", () => {
  let g = changeTurn(throwAtRival(sonic));
  const b = g.playerTwo;
  expect(b.attackFail(foe, g.playerOne.contender())).toContain("cannot attack");
  const host = b.at(foe, "clash");
  expect(abilitiesForActivation(g.state, host.instanceId)).toHaveLength(1);
  b.activate(host);
  g = roundTrip(g);
  triggers(g);
  expect(g.playerOne.at(sonic, "oblivion").zone).toBe("oblivion");
  expect(g.playerOne.atk(unit)).toBe(4);
  expect(g.playerTwo.atk(foe)).toBe(2);
  expect(g.playerTwo.atk(spare)).toBe(2);
  expect(abilitiesForActivation(g.state, host.instanceId)).toEqual([]);
  g.playerTwo.endTurn();
  triggers(g);
  g.playerOne.pass();
  expect(g.playerTwo.atk(spare)).toBe(2);
  g = changeTurn(g);
  expect(g.playerTwo.atk(spare)).toBe(4);
});
it("AC5-027 discards exactly one card from the opposing hand and restores stats", () => {
  let g = changeTurn(throwAtRival(smoke));
  const b = g.playerTwo;
  const host = b.at(foe, "clash");
  const id = b.at(red, "hand").instanceId;
  const cmd = {
    type: "activateAbility" as const,
    abilityIndex: 0,
    playerId: "player-two" as const,
    cardId: host.instanceId,
  };
  expect([b.atk(host), b.dfn(host)]).toEqual([2, 7]);
  expect(g.fail(cmd)).toContain("discard");
  expect(g.fail({ ...cmd, discardCostIds: [id, b.at(black, "hand").instanceId] })).toContain(
    "discard",
  );
  g.run({ ...cmd, discardCostIds: [id] });
  expect(g.state.cards[id].zone).toBe("oblivion");
  g = roundTrip(g);
  triggers(g);
  expect(g.playerOne.at(smoke, "oblivion").zone).toBe("oblivion");
  expect([g.playerTwo.atk(foe), g.playerTwo.dfn(foe)]).toEqual([4, 8]);
});
it.each([sonic, blast, frag])(
  "$name cannot target an occupied opposing host under 305.10",
  (card) => {
    // The launcher attaches the second Weapon without using a target.
    const test = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [unit],
        accessory: [launcher, card, smoke],
        resource: [black, red, black, black],
      },
      playerTwo: { clash: [foe, spare] },
    });
    test.playerOne.attach(launcher, test.playerOne.contender());
    test.playerOne.activate(launcher);
    triggers(test);
    const pair = test.state.pendingChoices[0];
    if (pair?.kind !== "modal") throw new Error("Missing launch options");
    const attach = pair.options.find(
      (o) => o.label.includes(smoke.name) && o.label.includes(foe.name),
    );
    if (!attach) throw new Error(pair.options.map((o) => o.label).join(" / "));
    resolve(test, attach.id);
    expect(test.playerOne.at(smoke, "clash").attachedTo).toBe(
      test.playerTwo.at(foe, "clash").instanceId,
    );
    test.playerOne.attach(card, unit);
    test.playerOne.attack(unit, test.playerTwo.contender());
    const p = test.state.pendingChoices[0];
    if (p?.kind !== "target") throw new Error("Missing target");
    expect(p.candidates).toEqual([test.playerTwo.at(spare, "clash").instanceId]);
  },
);
it.each([0, 1])("AC4-025 requires a Contender and accepts either B or R (%s)", (costIndex) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [unit],
      accessory: [launcher, blast],
      resource: [black, costIndex ? red : black],
    },
    playerTwo: { clash: [foe] },
  });
  const a = g.playerOne;
  expect(a.attachFail(launcher, unit)).toBeTruthy();
  expect(a.activateFail(launcher)).toBeTruthy();
  a.attach(launcher, a.contender());
  const cmd = {
    type: "activateAbility" as const,
    playerId: "player-one" as const,
    abilityIndex: 0,
    cardId: a.at(launcher, "accessory").instanceId,
  };
  expect(g.fail({ ...cmd, costIndex: 1 - costIndex })).toBeTruthy();
  g.run({ ...cmd, costIndex });
  triggers(g);
  select(g, foe.name);
  expect(a.at(blast, "clash").attachedTo).toBe(g.playerTwo.at(foe, "clash").instanceId);
  expect(spent(g)).toHaveLength(2);
});
it.each([smoke, fire])(
  "AC4-025 reduces a $name pip for an Alpha Hunter even while unattached",
  (card) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: warden, hand: [card], accessory: [launcher] },
    });
    g.playerOne.play(card);
    triggers(g);
    expect(g.playerOne.at(card, "accessory").zone).toBe("accessory");
    const other = Spec.fromFixture({
      definitions,
      playerOne: { hand: [card], accessory: [launcher] },
    });
    expect(other.playerOne.playFail(card)).toBeTruthy();
  },
);
it.each(["take", "decline", "too large"])(
  "AC4-032 is a Quick counter with an independent recovery instruction (%s)",
  (mode) => {
    const attacker = mode === "too large" ? large : unit;
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [attacker, spare] },
      playerTwo: {
        hand: [embrace],
        oblivion: [foe, large, spare],
        resource: [black, black, blue, green, red],
      },
    });
    g.playerOne.attack(attacker, g.playerTwo.contender());
    expect(g.playerTwo.respondFail(embrace, g.playerOne.at(spare, "clash"))).toBeTruthy();
    g.playerTwo.respond(embrace, g.playerOne.at(attacker, "clash"));
    g = roundTrip(g);
    triggers(g);
    expect(g.playerOne.at(attacker, "banished").zone).toBe("banished");
    if (mode !== "too large") {
      const p = g.state.pendingChoices[0];
      if (p?.kind !== "modal") throw new Error("Missing recovery: " + JSON.stringify(p));
      expect(p.options.map((o) => o.label)).toEqual([foe.name, "Done"]);
      select(g, mode === "take" ? foe.name : "Done");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.at(foe, mode === "take" ? "clash" : "oblivion").zone).toBe(
      mode === "take" ? "clash" : "oblivion",
    );
    expect(g.playerTwo.at(embrace, "oblivion").zone).toBe("oblivion");
  },
);

const armor = getCard("ac-tp1-031");
function hero(name: string) {
  return {
    ...contender({
      id: name.toLowerCase(),
      name,
      colors: ["black", "red"],
      affiliation: "alpha-hunter",
      attack: 3,
      defense: 0,
      health: 25,
    }),
    characterName: name,
  };
}
const webber = hero("Webber"),
  moxie = hero("Moxie");
const relic2 = accessory({
  cost: { total: 0 },
  colors: [],
  id: "relic2",
  name: "Second",
  subtype: "relic",
});
const weapons = Array.from({ length: 5 }, (_, i) =>
  accessory({
    id: "arm-" + i,
    name: "Attachment " + i,
    subtype: "contender-weapon",
    colors: [],
    attachCost: {},
    cost: { total: 0 },
  }),
);
const armorDefs = [...definitions, ...weapons, relic2, moxie, webber];
it.each([webber, moxie])(
  "TP1-031 offers itself on first entry and grants $name five distinct slots and a temporary attack bonus",
  (hero) => {
    const g = Spec.fromFixture({
      definitions: armorDefs,
      playerOne: {
        contender: hero,
        hand: [armor],
        resource: [black, red],
        accessory: [...weapons, weapons[0]],
      },
    });
    const a = g.playerOne,
      host = a.contender();
    a.play(armor);
    triggers(g);
    select(g, hero.name);
    triggers(g);
    expect(a.at(armor, "accessory").attachedTo).toBe(host.instanceId);
    expect([a.atk(host), a.dfn(host)]).toEqual([4, 1]);
    const [one, two] = g.instances(weapons[0]);
    a.attach(one, host);
    triggers(g);
    expect(a.attachFail(two, host)).toBeTruthy();
    for (const weapon of weapons.slice(1, 4)) {
      a.attach(weapon, host);
      triggers(g);
    }
    expect(a.attachFail(weapons[4], host)).toBeTruthy();
    a.attack(host, g.playerTwo.contender());
    triggers(g);
    expect([a.atk(host), a.dfn(host)]).toEqual([5, 2]);
    expect(effectiveKeywords(g.state, host.instanceId)).toContain("flight");
    g.clashToDamage();
    triggers(g);
    a.endTurn();
    triggers(g);
    expect(a.atk(host)).toBe(4);
    expect(effectiveKeywords(g.state, host.instanceId)).not.toContain("flight");
  },
);
it("TP1-031 counts the first Weapon, even when the offer is declined or enters before the Armor", () => {
  for (const already of [false, true]) {
    const g = Spec.fromFixture({
      definitions: armorDefs,
      playerOne: {
        contender: moxie,
        hand: [armor, ...weapons.slice(0, 2)],
        resource: [black, red],
      },
    });
    const a = g.playerOne;
    if (already) {
      a.play(weapons[0]);
      triggers(g);
    }
    a.play(armor);
    triggers(g);
    if (!already) select(g, "Do not attach");
    triggers(g);
    expect(a.at(armor, "accessory").attachedTo).toBeUndefined();
    a.play(weapons[1]);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
  }
});
it("TP1-031 Counter discards the Armor from hand for exactly one friendly Contender Weapon", () => {
  const g = Spec.fromFixture({
    definitions: armorDefs,
    playerOne: { hand: [gem], accessory: [weapons[1]] },
    playerTwo: { hand: [armor], accessory: [gem, weapons[0]] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.play(gem);
  expect(b.activateFail(armor, 3, weapons[1])).toBeTruthy();
  expect(b.activateFail(armor, 3, b.at(gem, "accessory"))).toBeTruthy();
  b.activate(armor, 3, weapons[0]);
  triggers(g);
  expect(b.at(armor, "oblivion")).toBeTruthy();
  expect(effectiveKeywords(g.state, b.at(weapons[0], "accessory").instanceId)).toContain(
    "safeguard",
  );
  a.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, b.at(weapons[0], "accessory").instanceId)).not.toContain(
    "safeguard",
  );
});
function armorToss(card: AcCardDefinition) {
  const g = Spec.fromFixture({
    definitions: armorDefs,
    playerOne: {
      contender: webber,
      clash: [unit],
      accessory: [card, armor],
      resource: [red, black, black, red],
    },
    playerTwo: { clash: [foe], accessory: [gem, relic2], deck: [green, blue] },
  });
  const a = g.playerOne;
  a.attach(armor, a.contender());
  a.attach(card, unit);
  a.attack(unit, g.playerTwo.contender());
  resolve(g, g.playerTwo.at(foe, "clash").instanceId);
  resolve(g, "yes");
  return g;
}
it.each([false, true])(
  "TP1-031 may copy a hostile Grenade trigger while preserving its original host (copy=%s)",
  (copy) => {
    let g = armorToss(fire);
    if (g.state.clash?.step === "counter") g.playerTwo.pass();
    g.playerTwo.obstruct([foe]);
    triggers(g);
    g = roundTrip(g);
    expect(g.state.pendingChoices[0]?.prompt).toContain("Copy");
    resolve(g, copy ? "yes" : "no");
    triggers(g);
    expect(g.playerOne.at(fire, "oblivion")).toBeTruthy();
    expect(g.playerTwo.zone(foe)).toBe(copy ? "oblivion" : "clash");
    if (!copy) expect(g.playerTwo.at(foe, "clash").phaseDamage).toBe(4);
  },
);
it("708.3b TP1-031 keeps the mode but permits a different target on the copy", () => {
  let g = changeTurn(armorToss(tank));
  g.playerTwo.attack(foe, g.playerOne.contender());
  resolve(g, g.playerTwo.at(gem, "accessory").instanceId);
  expect(g.state.pendingChoices[0]?.prompt).toContain("Copy");
  g = roundTrip(g);
  resolve(g, "yes");
  g = roundTrip(g);
  resolve(g, g.playerTwo.at(relic2, "accessory").instanceId);
  triggers(g);
  for (const c of [gem, relic2]) expect(g.playerTwo.at(c, "oblivion")).toBeTruthy();
  expect(g.playerOne.at(tank, "oblivion")).toBeTruthy();
});
it("708.3 TP1-031 copies the selected Frag Grenade mode without a second mode choice", () => {
  const g = changeTurn(armorToss(frag));
  const before = g.playerTwo.health();
  g.playerTwo.attack(foe, g.playerOne.contender());
  select(g, "Opposing Contender");
  triggers(g);
  expect(g.state.pendingChoices[0]?.prompt).toContain("Copy");
  resolve(g, "yes");
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  // 117.2. The Warden absorbs one point before its defense is spent.
  expect(g.playerTwo.health()).toBe(before - 5);
  expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(0);
});
