import { it, expect } from "vite-plus/test";
import { getCard, accessory, clashCard, contender, action } from "@tcg/alpha-clash-cards";
import { effectiveKeywords, keywordValue, abilitiesForActivation } from "../state.ts";
import { Spec } from "../testing/index.ts";
import {
  white,
  red,
  black,
  blue,
  green,
  roundTrip,
  resolve,
  select,
  spent,
  triggers,
  settle,
} from "./nexus-helpers.ts";
const grip = getCard("ac-sotv-025"),
  choice = getCard("ac-sotv-033");
const conquest = {
  ...contender({
    id: "conquest-test",
    name: "Conquest, Raider",
    attack: 3,
    defense: 0,
    colors: ["white"],
    affiliation: "rogue",
    health: 30,
  }),
  characterName: "Conquest",
};
const ally = clashCard({
  id: "ally-test",
  name: "Conquest, Scout",
  characterName: "Conquest",
  attack: 2,
  defense: 3,
  colors: [],
  affiliation: "alpha",
  cost: { total: 1 },
});
const blocker = clashCard({
  id: "blocker-test",
  name: "Blocker",
  attack: 1,
  defense: 3,
  colors: [],
  affiliation: "alpha",
  cost: { total: 1 },
});
const weak = clashCard({
  ...blocker,
  id: "weak-test",
  name: "Weak",
  defense: 2,
  affiliation: "alpha",
});
const spare = accessory({
  id: "spare",
  name: "Spare",
  colors: [],
  subtype: "contender-weapon",
  cost: { total: 0 },
  attachCost: {},
});
const definitions = [conquest, ally, blocker, weak, spare];
function raid(enemy: boolean) {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: conquest,
      accessory: [grip, spare, choice],
      resource: [white, white, blue],
      clash: [ally],
      deck: [red, black],
    },
    playerTwo: { health: 22, clash: enemy ? [{ card: blocker, ready: false }] : [] },
  });
  g.playerOne.attach(grip, g.playerOne.contender());
  triggers(g);
  return g;
}
it("SotV-025 restricts the host, grants a second slot and adds +1/+1", () => {
  const invalid = Spec.fromFixture({ playerOne: { accessory: [grip], resource: [white, white] } });
  expect(invalid.playerOne.attachFail(grip, invalid.playerOne.contender())).toBeTruthy();
  const g = raid(false),
    a = g.playerOne;
  expect(a.atk(a.contender())).toBe(4);
  expect(a.dfn(a.contender())).toBe(1);
  a.attach(spare, a.contender());
  triggers(g);
  expect(a.at(spare, "accessory").attachedTo).toBe(a.contender().instanceId);
  expect(a.attachFail(choice, a.contender())).toBeTruthy();
});
it.each([false, true])(
  "611.2a–d makes Titan’s Grip attack first and again if a Clash remains (enemy=%s)",
  (enemy) => {
    const g = raid(enemy),
      a = g.playerOne,
      b = g.playerTwo;
    expect(a.endTurnFail()).toContain("attack");
    expect(a.attackFail(ally, b.contender())).toContain("first");
    a.attack(a.contender(), b.contender());
    g.clashToDamage();
    triggers(g);
    expect(a.contender().ready).toBe(true);
    expect(a.attackFail(a.contender(), b.contender())).toContain("prevents");
    if (enemy) {
      expect(a.endTurnFail()).toContain("attack");
      expect(a.attackFail(ally, b.contender())).toContain("first");
      const draw = g.state.deckOrder["player-one"][0];
      a.attack(a.contender(), blocker);
      g.clashToDamage();
      triggers(g);
      expect(g.state.cards[draw].zone).toBe("hand");
      expect(a.atk(ally)).toBe(3);
      expect(a.dfn(ally)).toBe(4);
      expect(a.at(grip, "accessory").attachedTo).toBeUndefined();
    }
    a.endTurn();
    triggers(g);
    if (enemy) {
      b.pass();
      triggers(g);
      expect(a.atk(ally)).toBe(3);
      b.endTurn();
      triggers(g);
      a.pass();
      triggers(g);
      expect(a.atk(ally)).toBe(2);
    }
  },
);
it("SotV-033 Attack only excludes Clash defenders at three or higher for that Clash", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: conquest, accessory: [choice], resource: [blue] },
    playerTwo: { clash: [blocker, weak] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attach(choice, a.contender());
  triggers(g);
  a.attack(a.contender(), b.contender());
  triggers(g);
  expect(a.atk(a.contender())).toBe(4);
  if (g.state.clash?.step === "counter") b.pass();
  expect(b.obstructFail([blocker])).toContain("obstruct");
  b.obstruct([weak]);
  g.clashToDamage();
  triggers(g);
  expect(a.atk(a.contender())).toBe(3);
});
it("SotV-033 Counter sends itself and marks the actual attacking Clash", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [blocker, weak] },
    playerTwo: { accessory: [choice] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attack(blocker, b.contender());
  expect(b.activateFail(choice, 1, weak)).toBeTruthy();
  b.activate(choice, 1, blocker);
  triggers(g);
  expect(b.at(choice, "oblivion")).toBeTruthy();
  expect(a.at(blocker, "clash").counters.bounty).toBe(1);
});

const blade = getCard("ac-sotv-046"),
  blades = getCard("ac-ac5-028");
const death = {
  ...conquest,
  id: "death-test",
  name: "Death, Raider",
  characterName: "Death",
  colors: ["black"] as const,
};
const clarity = {
  ...conquest,
  id: "clarity-test",
  name: "Clarity, Scout",
  characterName: "Clarity",
};
const dark = clashCard({
  ...ally,
  id: "dark-test",
  name: "Death, Scout",
  characterName: "Death",
  cost: { total: 5 },
  affiliation: "alpha",
  keywords: ["flight", "enrage"],
  keywordValues: { enrage: 2 },
});
const large = clashCard({
  ...dark,
  id: "large-test",
  name: "Death, Knight",
  attack: 6,
  cost: { total: 6 },
  affiliation: "alpha",
  keywords: [],
});
const untouchable = clashCard({
  ...dark,
  id: "untouchable",
  name: "Undisputed",
  affiliation: "alpha",
  keywords: ["flight", "undisputed"],
});
const more = [...definitions, clarity, death, dark, large, untouchable];
it.each([1, 2])("SotV-046 counts %s different Death names in your own Oblivion", (count) => {
  const g = Spec.fromFixture({
    definitions: more,
    playerOne: {
      contender: death,
      accessory: [blade],
      resource: [black, black, black, black],
      oblivion: [dark, dark, ally, ...(count === 2 ? [large] : [])],
    },
    playerTwo: { oblivion: [large] },
  });
  g.playerOne.attach(blade, g.playerOne.contender());
  triggers(g);
  expect(spent(g)).toHaveLength(4 - count);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(1);
});
it.each([false, true])(
  "SotV-046 snapshots effective attack and numbered keywords only on a successful defeat (Undisputed=%s)",
  (protectedCard) => {
    const chosen = protectedCard ? untouchable : dark;
    const g = Spec.fromFixture({
      definitions: more,
      playerOne: {
        contender: death,
        accessory: [blade],
        resource: [black, black, black, black],
        clash: [chosen, weak],
      },
    });
    const a = g.playerOne,
      host = a.contender();
    a.attach(blade, host);
    triggers(g);
    a.attack(host, g.playerTwo.contender());
    triggers(g);
    select(g, chosen.name);
    triggers(g);
    expect(a.zone(chosen)).toBe(protectedCard ? "clash" : "oblivion");
    expect(a.atk(host)).toBe(protectedCard ? 3 : 5);
    expect(effectiveKeywords(g.state, host.instanceId).includes("flight")).toBe(!protectedCard);
    expect(keywordValue(g.state, host.instanceId, "enrage")).toBe(protectedCard ? 0 : 2);
    g.clashToDamage();
    triggers(g);
    expect(a.atk(host)).toBe(3);
    expect(effectiveKeywords(g.state, host.instanceId).includes("flight")).toBe(!protectedCard);
    a.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, host.instanceId)).not.toContain("flight");
  },
);
it("AC5-028 only grants black the mandatory attack engagement and Necrotic", () => {
  const g = Spec.fromFixture({
    definitions: more,
    playerOne: { contender: death, accessory: [blades], resource: [black] },
  });
  const a = g.playerOne;
  a.attach(blades, a.contender());
  triggers(g);
  expect(abilitiesForActivation(g.state, a.contender().instanceId)).toHaveLength(0);
  a.attack(a.contender(), g.playerTwo.contender());
  triggers(g);
  if (g.state.pendingChoices.length) select(g, blades.name);
  triggers(g);
  expect(a.at(blades, "accessory").ready).toBe(false);
  expect(effectiveKeywords(g.state, a.contender().instanceId)).toContain("necrotic");
  g.clashToDamage();
  triggers(g);
  a.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, a.contender().instanceId)).not.toContain("necrotic");
});
it.each([true, false])(
  "AC5-028 engages the granting Weapon and allows a legal send or no card (send=%s)",
  (send) => {
    let g = Spec.fromFixture({
      definitions: more,
      playerOne: {
        health: 15,
        contender: clarity,
        accessory: [blades],
        resource: [black],
        clash: [dark, large],
      },
    });
    g.playerOne.attach(blades, g.playerOne.contender());
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne,
      host = a.contender();
    expect(a.activateFail(host, 0, large)).toBeTruthy();
    expect(a.at(blades, "accessory").ready).toBe(true);
    a.activate(host, 0, send ? dark : undefined);
    triggers(g);
    expect(a.at(blades, "accessory").ready).toBe(false);
    expect(a.contender().ready).toBe(true);
    expect(a.zone(dark)).toBe(send ? "oblivion" : "clash");
    expect(a.health()).toBe(send ? 20 : 15);
    expect(a.activateFail(host, 0)).toBeTruthy();
  },
);
it("AC5-028 rejects any Contender other than Clarity or Death", () => {
  const g = Spec.fromFixture({
    definitions: more,
    playerOne: { contender: conquest, accessory: [blades], resource: [black] },
  });
  expect(g.playerOne.attachFail(blades, g.playerOne.contender())).toBeTruthy();
});

const fuel = getCard("ac-ac7-169");
const rally = action({
  id: "rally",
  name: "Rally",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      token: { name: "Fuel token", cardType: "clash", attack: 1, defense: 2, colors: [] },
      amount: 4,
    },
  ],
});
it.each(["no counter", "one counter", "three counters", "no token", "two tokens", "three tokens"])(
  "AC7-169 counts exactly the chosen successful payments (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: [...definitions, rally],
      playerOne: {
        contender: conquest,
        hand: [rally],
        accessory: [fuel],
        resource: [red],
        clash: [
          { card: blocker, counters: { bounty: 3, streak: 1 } },
          { card: weak, counters: { bounty: 3 } },
        ],
      },
      playerTwo: { clash: [{ card: ally, counters: { bounty: 1 } }] },
    });
    g.playerOne.play(rally);
    triggers(g);
    g.playerOne.attach(fuel, g.playerOne.contender());
    triggers(g);
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    settle(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "target" || !p.optional) throw Error("Expected optional counter target");
    const target = g.playerOne.at(blocker, "clash").instanceId;
    expect(p.candidates).toContain(target);
    expect(p.candidates).not.toContain(g.playerTwo.at(ally, "clash").instanceId);
    const counters = mode.includes("counter"),
      n = mode.startsWith("one")
        ? 1
        : mode.startsWith("two")
          ? 2
          : mode.startsWith("three")
            ? 3
            : 0;
    g.run({
      type: "resolveChoice",
      choiceId: p.id,
      playerId: p.playerId,
      optionId: counters ? target : undefined,
    });
    triggers(g);
    for (let i = 0; i < n; i++) {
      g = roundTrip(g);
      select(g, counters ? (i ? "Remove bounty" : "Remove streak") : "Fuel token");
    }
    if (n < 3) select(g, counters ? "Finish removing" : "Done");
    triggers(g);
    const a = g.playerOne;
    expect(a.atk(a.contender())).toBe(3 + n);
    expect(a.zone(fuel)).toBe(n ? "oblivion" : "accessory");
    expect(a.at(weak, "clash").counters.bounty).toBe(3);
    expect(Object.values(g.state.cards[target].counters).reduce((a, b) => a + b, 0)).toBe(
      counters ? 4 - n : 4,
    );
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.isToken && !c.tokenLeftPlay && c.zone === "clash",
      ),
    ).toHaveLength(counters ? 4 : 4 - n);
    g.clashToDamage();
    triggers(g);
    expect(a.atk(a.contender())).toBe(3 + n);
    a.endTurn();
    triggers(g);
    expect(a.atk(a.contender())).toBe(3);
  },
);

const hammer = getCard("ac-sotv-048"),
  transfusion = getCard("ac-sotv-047");
const pest = {
  ...conquest,
  id: "pest-test",
  name: "Pestilence",
  characterName: "Pestilence",
  colors: ["green"] as const,
};
const win = clashCard({
  ...blocker,
  id: "winner",
  name: "Winner",
  affiliation: "alpha",
  attack: 5,
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "victory" },
      text: "Victory",
      effects: [{ type: "gainHealth", amount: 1, controller: "friendly" }],
    },
  ],
});
const fast = clashCard({
  ...blocker,
  id: "quick",
  name: "Quick",
  affiliation: "alpha",
  keywords: ["flight", "superspeed", "interception"],
});
const throwOut = action({
  ...rally,
  id: "throw",
  name: "Throw",
  effects: [
    { type: "sendToOblivion", target: { type: "card", zones: ["clash"], cardTypes: ["clash"] } },
  ],
});
const bounce = action({
  ...rally,
  id: "bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const final = [...more, win, fast, pest, throwOut, bounce];
it.each([0, 1, 2])("SotV-048 permits %i distinct Enter targets", (n) => {
  const g = Spec.fromFixture({
    definitions: final,
    playerOne: { hand: [hammer], resource: [white, white, white, white], clash: [ally] },
    playerTwo: { clash: [blocker] },
  });
  g.playerOne.play(hammer);
  settle(g);
  const targets = [g.playerOne.at(ally, "clash"), g.playerTwo.at(blocker, "clash")];
  for (let i = 0; i < 2; i++) {
    const choice = g.state.pendingChoices[0];
    if (choice?.kind !== "target") break;
    expect(choice.optional).toBe(true);
    if (i && n) expect(choice.candidates).not.toContain(targets[0].instanceId);
    g.run({
      type: "resolveChoice",
      choiceId: choice.id,
      playerId: choice.playerId,
      optionId: i < n ? targets[i].instanceId : undefined,
    });
    settle(g);
  }
  triggers(g);
  expect(targets.map((c) => g.state.cards[c.instanceId].ready)).toEqual([n < 1, n < 2]);
});
it("SotV-048 grants and strips the specified keywords only while attached", () => {
  const g = Spec.fromFixture({
    definitions: final,
    playerOne: {
      contender: conquest,
      accessory: [hammer],
      clash: [ally, blocker],
      resource: Array(8).fill(white),
    },
    playerTwo: { clash: [fast] },
  });
  const a = g.playerOne,
    b = g.playerTwo,
    foe = b.at(fast, "clash").instanceId;
  expect(effectiveKeywords(g.state, foe)).toHaveLength(3);
  a.attach(hammer, a.contender());
  triggers(g);
  expect(a.atk(a.contender())).toBe(5);
  expect(effectiveKeywords(g.state, a.at(ally, "clash").instanceId)).toContain("undisputed");
  expect(effectiveKeywords(g.state, a.at(blocker, "clash").instanceId)).not.toContain("undisputed");
  expect(effectiveKeywords(g.state, foe)).toHaveLength(0);
  a.detach(hammer);
  triggers(g);
  expect(a.atk(a.contender())).toBe(3);
  expect(effectiveKeywords(g.state, foe)).toHaveLength(3);
  expect(effectiveKeywords(g.state, a.at(ally, "clash").instanceId)).not.toContain("undisputed");
});
it("SotV-048 counts actual Victory triggers, not ordinary wins", () => {
  const g = Spec.fromFixture({
    definitions: final,
    playerOne: {
      contender: conquest,
      clash: [win, ally],
      accessory: [hammer],
      resource: [white, white],
    },
    playerTwo: {
      clash: [
        { card: blocker, ready: false },
        { card: weak, ready: false },
      ],
    },
  });
  const a = g.playerOne;
  expect(a.attachFail(hammer, a.contender())).toBeTruthy();
  a.attack(ally, weak);
  g.clashToDamage();
  triggers(g);
  expect(a.attachFail(hammer, a.contender())).toBeTruthy();
  a.attack(win, blocker);
  g.clashToDamage();
  triggers(g);
  expect(g.state.victoryTriggersThisTurn?.["player-one"]).toBe(1);
  a.attach(hammer, a.contender());
  triggers(g);
  expect(spent(g)).toHaveLength(2);
  a.endTurn();
  triggers(g);
  expect(g.state.victoryTriggersThisTurn?.["player-one"]).toBeUndefined();
});
it("SotV-048 engages to exhaust an attacker only", () => {
  const g = Spec.fromFixture({
    definitions: final,
    playerOne: { clash: [blocker, weak] },
    playerTwo: { accessory: [hammer] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attack(blocker, b.contender());
  expect(b.activateFail(hammer, 6, weak)).toBeTruthy();
  b.activate(hammer, 6, blocker);
  triggers(g);
  expect(b.at(hammer, "accessory").ready).toBe(false);
  expect(a.at(blocker, "clash").exhausted).toBe(true);
});
it.each([true, false])(
  "SotV-047 collects the opponent’s Toxic Counters once per departing card and spends two (draw=%s)",
  (draw) => {
    let g = Spec.fromFixture({
      definitions: final,
      playerOne: {
        contender: pest,
        hand: [bounce],
        clash: [{ card: blocker, counters: { toxic: 1 } }, ally],
        accessory: [transfusion],
        resource: [green, green],
        deck: [red, black],
      },
      playerTwo: { clash: [{ card: weak, counters: { toxic: 3, bounty: 1 } }] },
    });
    g.playerOne.attach(transfusion, g.playerOne.contender());
    triggers(g);
    expect(spent(g)).toHaveLength(2);
    g.playerOne.play(bounce, weak);
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne,
      host = a.contender();
    expect(a.dfn(host)).toBe(1);
    expect(a.at(transfusion, "accessory").counters).toMatchObject({ toxic: 3 });
    expect(a.at(transfusion, "accessory").counters.bounty).toBeUndefined();
    const top = g.state.deckOrder["player-one"][0];
    a.activate(transfusion, 1, draw ? undefined : ally);
    triggers(g);
    expect(a.at(transfusion, "accessory").counters.toxic).toBe(1);
    expect(g.state.cards[top].zone).toBe(draw ? "hand" : "deck");
    expect(a.dfn(ally)).toBe(draw ? 3 : 1);
    a.endTurn();
    triggers(g);
    expect(a.dfn(host)).toBe(0);
  },
);
it("SotV-047 collects simultaneous departures and saves undeclared counters when detached", () => {
  const g = Spec.fromFixture({
    definitions: final,
    playerOne: {
      contender: pest,
      hand: [throwOut],
      accessory: [transfusion],
      clash: [{ card: weak, counters: { toxic: 2 } }],
      resource: [green],
    },
    playerTwo: { clash: [{ card: blocker, counters: { toxic: 2 } }] },
  });
  const a = g.playerOne;
  a.play(throwOut);
  triggers(g);
  expect(a.at(transfusion, "accessory").counters.toxic).toBe(4);
  expect(a.activateFail(transfusion, 1)).toBeTruthy();
  expect(a.dfn(a.contender())).toBe(0);
  a.attach(transfusion, a.contender());
  triggers(g);
  expect(spent(g)).toEqual([]);
});

const dual = getCard("ac-vtd1-011-p-black");
const brute = clashCard({
  ...blocker,
  id: "brute",
  name: "Brute",
  defense: 2,
  attack: 5,
  affiliation: "alpha",
});
it.each([false, true])("VTD1-011 only takes the Portal discount while open (%s)", (portalOpen) => {
  const g = Spec.fromFixture({
    definitions: final,
    portalOpen,
    playerOne: { contender: clarity, accessory: [dual], resource: [black, black] },
  });
  const a = g.playerOne;
  a.attach(dual, a.contender());
  triggers(g);
  expect(spent(g)).toHaveLength(portalOpen ? 1 : 2);
});
it.each([false, true])(
  "504.2f and Appendix B. Dual Weaponry can remove an obstructor before assignment (transfer=%s)",
  (transfer) => {
    let g = Spec.fromFixture({
      definitions: [...final, brute],
      playerOne: { contender: death, health: 25, accessory: [dual], resource: [black, black] },
      playerTwo: { health: 22, clash: [brute, blocker] },
    });
    g.playerOne.attach(dual, g.playerOne.contender());
    triggers(g);
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.playerTwo.pass();
    g.playerTwo.obstruct([brute]);
    g.clashToDamage();
    triggers(g);
    expect(g.state.clash?.step).toBe("beforeDamage");
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("No transfer");
    expect(p.options.map((o) => o.label)).toEqual(["Dual Weaponry to Brute", "Do not attach"]);
    g = roundTrip(g);
    select(g, transfer ? "Brute" : "Do not attach");
    triggers(g);
    if (g.state.clash) g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.zone(brute)).toBe("oblivion");
    expect(g.playerOne.health()).toBe(transfer ? 25 : 20);
    expect(g.playerTwo.health()).toBe(22);
    expect(g.playerOne.at(dual, "accessory").attachedTo).toBe(
      transfer ? undefined : g.playerOne.contender().instanceId,
    );
  },
);
it("VTD1-011 charges no new cost and the opposing host sends Dual Weaponry and detaches its other Weapon on its own turn", () => {
  const g = Spec.fromFixture({
    definitions: final,
    playerOne: { contender: clarity, accessory: [dual], resource: [black, black] },
    playerTwo: { contender: conquest, health: 20, accessory: [spare] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attach(dual, a.contender());
  triggers(g);
  a.attack(a.contender(), b.contender());
  g.clashToDamage();
  triggers(g);
  select(g, "Conquest");
  triggers(g);
  expect(b.dfn(b.contender())).toBe(-2);
  g.clashToDamage();
  triggers(g);
  a.endTurn();
  triggers(g);
  b.pass();
  triggers(g);
  expect(a.at(dual, "accessory").attachedTo).toBe(b.contender().instanceId);
  b.attach(spare, b.contender());
  triggers(g);
  expect(b.at(spare, "accessory").attachedTo).toBe(b.contender().instanceId);
  b.endTurn();
  triggers(g);
  if (g.state.pendingChoices.length) select(g, dual.name);
  triggers(g);
  expect(a.zone(dual)).toBe("oblivion");
  expect(b.at(spare, "accessory").attachedTo).toBeUndefined();
});
