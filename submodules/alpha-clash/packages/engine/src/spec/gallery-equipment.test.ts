import { it, expect } from "vite-plus/test";
import { getCard, clashCard, accessory, action, contender } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../state.ts";
import { Spec } from "../testing/index.ts";
import {
  red,
  black,
  blue,
  green,
  white,
  roundTrip,
  resolve,
  select,
  spent,
  triggers,
} from "./nexus-helpers.ts";

const shackle = getCard("ac-ac4-056"),
  quiver = getCard("ac-ac5-055"),
  tray = getCard("ac-ac5-145"),
  rocket = getCard("ac-ac6-030"),
  tech = getCard("ac-ac7-136"),
  tempest = getCard("ac-ac7-032"),
  launcher = getCard("ac-ac4-025");
const host = (name: string) =>
  contender({
    id: name.toLowerCase().replaceAll(" ", "-"),
    name,
    attack: 4,
    defense: 0,
    colors: [],
    affiliation: "rogue",
    health: 30,
  });
const pest = host("Pestilence"),
  archer = host("Avenging Guy"),
  paul = contender({
    id: "paul",
    name: "Paul",
    attack: 3,
    defense: 0,
    colors: ["red"],
    affiliation: "alpha",
    health: 30,
    abilities: [{ kind: "static", text: "Can obstruct", canObstructAsContender: true }],
  });
const unit = clashCard({
  id: "guard",
  name: "Guard",
  attack: 3,
  defense: 9,
  affiliation: "alpha",
  colors: ["black"],
  cost: { total: 3 },
});
const rival = clashCard({
  ...unit,
  id: "rival",
  name: "Rival",
  affiliation: "alpha",
  cost: { total: 1 },
});
const gem = accessory({ id: "gem", name: "Gem", subtype: "relic", colors: [], cost: { total: 0 } });
const arrow = action({
  id: "arrow",
  name: "Steel Arrow",
  cost: { total: 0 },
  colors: ["red"],
  subtype: "basic",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const buff = action({
  id: "buff",
  name: "Boost",
  cost: { total: 0 },
  colors: [],
  subtype: "clash-buff",
  effects: [
    {
      type: "modifyStats",
      attack: 3,
      duration: "endOfClash",
      target: { type: "contender", controller: "any", chosen: true },
    },
  ],
});
const definitions = [unit, rival, gem, arrow, buff, pest, archer, paul];
it.each([quiver, shackle, tray])("$name checks the Contender name before paying", (weapon) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [weapon], resource: [red, green, green] },
  });
  expect(g.playerOne.attachFail(weapon, g.playerOne.contender())).toBeTruthy();
  expect(spent(g)).toHaveLength(0);
});
it.each([0, 2])(
  "AC4-056 draws before choosing to discard %s cards and guards against targeted buffs",
  (n) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: pest,
        accessory: [shackle],
        resource: [green, green],
        hand: [arrow, buff],
        deck: [blue, green],
      },
      playerTwo: { hand: [buff] },
    });
    const a = g.playerOne;
    a.attach(shackle, a.contender());
    a.attack(a.contender(), g.playerTwo.contender());
    triggers(g);
    expect(a.at(blue, "hand").zone).toBe("hand");
    if (n) {
      select(g, arrow.name);
      g = roundTrip(g);
      select(g, blue.name);
    }
    select(g, "Done");
    triggers(g);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(4 + n);
    if (g.state.clash?.step === "counter") g.playerTwo.pass();
    g.playerTwo.obstruct([]);
    expect(g.playerOne.playFail(buff, g.playerOne.contender())).toContain("target");
    g.playerOne.pass();
    expect(g.playerTwo.playFail(buff, g.playerOne.contender())).toContain("target");
    g.playerTwo.play(buff, g.playerTwo.contender());
    triggers(g);
    expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(5);
    g.clashToDamage();
    triggers(g);
    g.playerOne.endTurn();
    triggers(g);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(4);
  },
);
it("AC5-055 grants one more slot, engages the Quiver, and may retrieve an Arrow discarded for the cost", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: archer,
      accessory: [quiver, launcher, tech],
      resource: [green, black, blue],
      hand: [arrow],
      oblivion: [gem],
    },
  });
  const a = g.playerOne;
  a.attach(quiver, a.contender());
  a.attach(launcher, a.contender());
  expect(a.attachFail(tech, a.contender())).toBeTruthy();
  const weapon = a.at(quiver, "accessory"),
    id = a.at(arrow, "hand").instanceId;
  expect(a.activateFail(weapon, 1)).toContain("discard");
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: weapon.instanceId,
    abilityIndex: 1,
    discardCostIds: [id],
  });
  triggers(g);
  g = roundTrip(g);
  select(g, arrow.name);
  triggers(g);
  expect(g.state.cards[id].zone).toBe("hand");
  expect(g.state.cards[weapon.instanceId].ready).toBe(false);
  expect(g.playerOne.contender().ready).toBe(true);
  expect(g.playerOne.at(gem, "oblivion").zone).toBe("oblivion");
});
it.each([true, false])(
  "AC5-145 reveals once on Attach, takes an optional Weapon (%s) and detaches when Paul obstructs",
  (take) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: paul,
        accessory: [tray],
        resource: [red, red, red],
        deck: [rocket, launcher, blue],
        clash: [{ card: unit, ready: false }],
      },
      playerTwo: { clash: [rival] },
    });
    g.playerOne.attach(tray, g.playerOne.contender());
    triggers(g);
    select(g, take ? launcher.name : "Take no card");
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne;
    expect(a.at(rocket, "oblivion").zone).toBe("oblivion");
    expect(a.at(launcher, take ? "hand" : "oblivion").zone).toBe(take ? "hand" : "oblivion");
    a.detach(tray);
    a.attach(tray, a.contender());
    triggers(g);
    expect(g.state.deckOrder["player-one"]).toHaveLength(1);
    a.endTurn();
    triggers(g);
    g.playerTwo.pass();
    g.playerTwo.attack(rival, a.at(unit, "clash"));
    a.pass();
    a.obstruct([a.contender()]);
    triggers(g);
    expect(a.at(tray, "accessory").attachedTo).toBeUndefined();
  },
);
it.each([true, false])(
  "AC6-030 diminishes then deals the initial cost, sending the attachment only at three (%s)",
  (heavy) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        accessory: [rocket],
        clash: [unit],
        resource: [black],
        deck: [heavy ? unit : rival, red],
      },
      playerTwo: { clash: [rival] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attach(rocket, a.at(unit, "clash"));
    a.attack(a.at(unit, "clash"), b.contender());
    triggers(g);
    expect(b.at(rival, "clash").phaseDamage).toBe(heavy ? 3 : 1);
    expect(a.at(heavy ? unit : rival, "oblivion").zone).toBe("oblivion");
    expect(a.at(rocket, heavy ? "oblivion" : "clash").zone).toBe(heavy ? "oblivion" : "clash");
  },
);
it.each([true, false])(
  "AC7-032 only diminishes on Challenge (%s) and bottoms the same opposing card",
  (challenge) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { accessory: [tempest], clash: [unit], resource: [black, black] },
      playerTwo: { clash: [{ card: rival, ready: false }], deck: [arrow, blue, red] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attach(tempest, unit);
    expect([a.atk(unit), a.dfn(unit)]).toEqual([4, 11]);
    const order = g.state.deckOrder["player-two"].slice();
    a.attack(unit, challenge ? b.contender() : b.at(rival, "clash"));
    g.clashToDamage();
    triggers(g);
    expect(g.state.deckOrder["player-two"]).toEqual(
      challenge ? [order[1], order[2], order[0]] : order,
    );
  },
);
it.each(["tied", "ahead", "unattached"])(
  "AC7-136 counts face-up non-Traps at end of your own turn (%s)",
  (mode) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { accessory: [tech, gem], resource: [blue], deck: [arrow, red] },
      playerTwo: { accessory: [gem, mode === "tied" ? gem : { card: launcher, faceDown: true }] },
    });
    const a = g.playerOne;
    if (mode !== "unattached") a.attach(tech, a.contender());
    a.endTurn();
    triggers(g);
    expect(a.at(arrow, mode === "ahead" ? "hand" : "deck").zone).toBe(
      mode === "ahead" ? "hand" : "deck",
    );
  },
);

const hunger = getCard("ac-ac7-030"),
  mace = getCard("ac-ac6-095"),
  metal = getCard("ac-st2-010"),
  style = getCard("ac-ac7-100"),
  goggles = getCard("ac-ac7-168");
const restore = action({
  ...arrow,
  id: "restore",
  name: "Restore",
  effects: [
    {
      type: "tutor",
      target: {
        type: "card",
        zones: ["oblivion"],
        controller: "friendly",
        cardTypes: ["accessory"],
      },
      destination: "accessoryZone",
      controller: "friendly",
      amount: 1,
    },
  ],
});
const discover = action({
  ...arrow,
  id: "mill",
  name: "Mill",
  effects: [{ type: "diminish", amount: 1, controller: "friendly" }],
});
const reattach = action({
  ...arrow,
  id: "move",
  name: "Move",
  effects: [
    {
      type: "attach",
      weapon: { type: "card", zones: ["clash"], cardTypes: ["accessory"], controller: "friendly" },
      host: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        controller: "friendly",
        exactNames: ["Rival"],
      },
    },
  ],
});
const send = action({
  ...arrow,
  id: "send",
  name: "Send",
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        zones: ["clash", "accessory"],
        controller: "friendly",
        cardTypes: ["accessory"],
      },
    },
  ],
});
const cog = clashCard({
  ...unit,
  id: "cog",
  name: "Cog",
  affiliation: "rogue",
  planet: "Cogheim",
  keywords: ["observant"],
});
const kit = [...definitions, restore, discover, reattach, send, cog];
it.each([mace, metal])(
  "703.14 checks restrictions when an effect puts $name into play",
  (weapon) => {
    const g = Spec.fromFixture({
      definitions: kit,
      playerOne: { hand: [restore], oblivion: [weapon] },
    });
    g.playerOne.play(restore);
    triggers(g);
    const where = weapon === mace ? "oblivion" : "accessory";
    expect(g.playerOne.at(weapon, where).zone).toBe(where);
  },
);
it("Solar Mace can be played normally, grants Breakthrough and detaches on Challenge", () => {
  const g = Spec.fromFixture({
    definitions: kit,
    playerOne: {
      hand: [mace],
      health: 17,
      clash: [unit],
      resource: Array.from({ length: 8 }, () => white),
    },
  });
  const a = g.playerOne;
  a.play(mace);
  triggers(g);
  a.attach(mace, unit);
  const host = a.at(unit, "clash");
  expect(a.atk(host)).toBe(7);
  expect(effectiveKeywords(g.state, host.instanceId)).toContain("breakthrough");
  a.attack(host, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  select(g, mace.name);
  triggers(g);
  expect(a.health()).toBe(21);
  expect(a.at(mace, "accessory").attachedTo).toBeUndefined();
  expect(effectiveKeywords(g.state, host.instanceId)).not.toContain("breakthrough");
});
it.each(["accept", "decline", "no host"])(
  "Discover puts Gearwin's Goggles into play and checks planet, Temper and Observant (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: kit,
      playerOne: {
        clash: mode === "no host" ? [unit] : [unit, cog],
        hand: [discover],
        deck: [goggles, red, blue],
      },
    });
    g.playerOne.play(discover);
    triggers(g);
    g = roundTrip(g);
    resolve(g, mode === "decline" ? "no" : "yes");
    triggers(g);
    const a = g.playerOne;
    if (mode === "decline") {
      expect(a.at(goggles, "oblivion").zone).toBe("oblivion");
      return;
    }
    if (mode === "no host") {
      expect(a.at(goggles, "accessory").attachedTo).toBeUndefined();
      return;
    }
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw new Error("Missing host");
    expect(p.options).toHaveLength(1);
    select(g, cog.name);
    triggers(g);
    const id = a.at(cog, "clash").instanceId;
    expect(a.at(goggles, "clash").attachedTo).toBe(id);
    expect(a.at(goggles, "clash").counters.temper).toBe(1);
    expect(effectiveKeywords(g.state, id)).not.toContain("observant");
    a.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, id)).toContain("observant");
  },
);
it.each([true, false])(
  "The Consume attachment survives removal and locks to its host until end of turn (%s)",
  (pay) => {
    let g = Spec.fromFixture({
      definitions: kit,
      activePlayer: "player-two",
      playerOne: {
        accessory: [hunger],
        clash: [unit, rival],
        hand: [reattach, send],
        deck: [green, blue],
      },
    });
    g.playerTwo.endTurn();
    triggers(g);
    g = roundTrip(g);
    select(g, unit.name);
    triggers(g);
    const a = g.playerOne;
    a.pass();
    const host = a.at(unit, "clash");
    const weapon = a.at(hunger, "clash");
    expect(a.atk(host)).toBe(4);
    expect(effectiveKeywords(g.state, host.instanceId)).toContain("torment");
    expect(
      g.fail({ type: "detachWeapon", playerId: "player-one", weaponId: weapon.instanceId }),
    ).toBeTruthy();
    a.play(reattach);
    triggers(g);
    expect(g.state.cards[weapon.instanceId].attachedTo).toBe(host.instanceId);
    a.play(send);
    triggers(g);
    expect(g.state.cards[weapon.instanceId].zone).toBe("clash");
    const before = a.health();
    a.endTurn();
    triggers(g);
    select(g, pay ? "Lose two" : "Banish");
    triggers(g);
    expect(a.health()).toBe(before - (pay ? 2 : 0));
    expect(g.state.cards[host.instanceId].zone).toBe(pay ? "clash" : "banished");
    expect(a.at(hunger, "accessory").attachedTo).toBeUndefined();
  },
);
it.each(["accessory", "another type", "decline"])(
  "ST2-010 Heavy Metal reveals before resolving the %s branch",
  (mode) => {
    const g = Spec.fromFixture({
      definitions: kit,
      playerOne: {
        clash: [unit],
        accessory: [metal],
        resource: [red],
        deck: [mode === "accessory" ? gem : arrow, red],
      },
      playerTwo: { contender: pest },
    });
    const a = g.playerOne;
    a.attach(metal, unit);
    a.attack(unit, g.playerTwo.contender());
    triggers(g);
    resolve(g, mode === "decline" ? "no" : "yes");
    triggers(g);
    expect(g.playerTwo.health()).toBe(mode === "another type" ? 29 : 30);
    expect(a.at(metal, "clash").ready).toBe(mode === "decline");
    expect(a.handCount()).toBe(mode === "accessory" ? 1 : 0);
    if (mode !== "accessory")
      expect(g.state.deckOrder["player-one"][0]).toBe(a.at(arrow, "deck").instanceId);
  },
);
it.each([true, false])(
  "AC7-100 engages the Weapon, then only if attached discards and prevents printed pips (%s)",
  (attached) => {
    const two = action({
      ...arrow,
      id: "pips",
      name: "Pips",
      colors: ["red"],
      cost: { total: 5, pips: { red: 2 } },
    });
    let g = Spec.fromFixture({
      definitions: [...kit, two],
      activePlayer: "player-two",
      playerOne: { contender: pest, accessory: [style], resource: [white], hand: [two] },
      playerTwo: { clash: [unit], deck: [red, green] },
    });
    if (attached) {
      g = Spec.fromFixture({
        definitions: [...kit, two],
        playerOne: { contender: pest, accessory: [style], resource: [white], hand: [two] },
        playerTwo: { clash: [unit], deck: [red, green] },
      });
      g.playerOne.attach(style, g.playerOne.contender());
      g.playerOne.endTurn();
      triggers(g);
      g.playerTwo.pass();
    }
    g.playerTwo.attack(unit, g.playerOne.contender());
    g.playerOne.activate(style);
    triggers(g);
    g = roundTrip(g);
    if (attached) select(g, two.name);
    triggers(g);
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.health()).toBe(attached ? 29 : 27);
    expect(g.playerOne.at(style, "accessory").ready).toBe(false);
    expect(g.playerOne.handCount()).toBe(attached ? 0 : 1);
  },
);
