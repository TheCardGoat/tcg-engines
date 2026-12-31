import { it, expect } from "vite-plus/test";
import { getCard, clashCard, accessory, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { abilitiesForActivation, effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  black,
  white,
  triggers,
  roundTrip,
  resolve,
  select,
  spent,
} from "./nexus-helpers.ts";
const gourd = getCard("ac-ac6-097"),
  molten = getCard("ac-ac7-066"),
  horn = getCard("ac-ac7-067"),
  lunar = getCard("ac-ac7-098"),
  violent = getCard("ac-ac7-135");
const zephyrion = gallery("vtd2-001");
const drake = clashCard({
  id: "drake",
  name: "Drake",
  attack: 3,
  defense: 7,
  affiliation: "dragon",
  colors: ["green"],
  cost: { total: 6 },
});
const pilot = clashCard({
  ...drake,
  id: "pilot",
  name: "Pilot",
  planet: "Mecha Drailia",
  affiliation: "rogue",
});
const rogue = clashCard({
  ...drake,
  id: "rogue",
  name: "Rogue",
  planet: "Earth",
  affiliation: "rogue",
});
const hunter = clashCard({
  ...drake,
  id: "hunter",
  name: "Hunter",
  planet: "Earth",
  affiliation: "alpha-hunter",
});
const foe = clashCard({
  ...drake,
  id: "enemy",
  name: "Foe",
  affiliation: "rogue",
  attack: 2,
  defense: 6,
});
const victor = clashCard({
  ...drake,
  id: "victor",
  name: "Victor",
  planet: "Eldralore",
  affiliation: "alpha",
  attack: 8,
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "victory" },
      text: "Victory. Draw.",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
const boost = action({
  id: "boost",
  name: "Quick",
  colors: ["white"],
  subtype: "quick",
  counterTags: ["counter-play"],
  cost: { total: 1, pips: { white: 1 } },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const relic = accessory({
  id: "relic",
  name: "Stone",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [],
});
const open = action({
  id: "open",
  name: "Open",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const definitions = [
  open,
  ...stagedCardData,
  drake,
  pilot,
  rogue,
  hunter,
  foe,
  victor,
  boost,
  relic,
];
it.each([
  [gourd, drake],
  [horn, rogue],
  [lunar, hunter],
  [violent, rogue],
])("%s refuses a mismatched host before spending", (weapon, wrong) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [wrong],
      resource: [blue, blue, green, green, green, white, white, white],
      accessory: [weapon],
    },
  });
  expect(
    g.playerOne.attachFail(weapon, weapon === gourd ? g.playerOne.contender() : wrong),
  ).toMatch(/host/i);
  expect(spent(g)).toHaveLength(0);
});
it.each([5, 6])("AC6-097 lets Master Zephyrion engage to heal at %i", (health) => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { contender: zephyrion, health, accessory: [gourd], resource: [white] },
  });
  g.playerOne.attach(gourd, g.playerOne.contender());
  triggers(g);
  g = roundTrip(g);
  const a = g.playerOne;
  a.activate(a.contender(), abilitiesForActivation(g.state, a.contender().instanceId).length - 1);
  triggers(g);
  expect(a.health()).toBe(7);
  expect(a.contender().ready).toBe(false);
  expect(a.at(gourd, "accessory").attachedTo).toBe(a.contender().instanceId);
});
it("AC6-097 detaches after actual clash damage to its own Contender", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: zephyrion,
      health: 25,
      resource: [white],
      accessory: [gourd],
      deck: [green],
    },
    playerTwo: { clash: [foe], deck: [blue, red] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attach(gourd, a.contender());
  triggers(g);
  a.endTurn();
  triggers(g);
  b.pass();
  triggers(g);
  b.attack(foe, a.contender());
  triggers(g);
  g.clashToDamage();
  triggers(g);
  expect(a.health()).toBeLessThan(25);
  expect(a.at(gourd, "accessory").attachedTo).toBeUndefined();
});
it.each([pilot, hunter])(
  "AC7-135 accepts each alternative on $name and marks only the declared opponent",
  (host) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [host], accessory: [violent], resource: [blue, blue] },
      playerTwo: { clash: [foe] },
    });
    g.playerOne.attach(violent, host);
    triggers(g);
    g = roundTrip(g);
    expect(g.playerOne.atk(host)).toBe(5);
    expect(g.playerOne.dfn(host)).toBe(9);
    expect(spent(g)).toHaveLength(2);
    g.playerOne.attack(host, g.playerTwo.contender());
    triggers(g);
    expect(g.playerTwo.at(foe, "clash").counters.bounty).toBe(1);
    expect(g.playerOne.at(host, "clash").counters.bounty).toBeUndefined();
  },
);
it("AC7-066 draws on attachment and grants a temporary attack increase and opposing damage", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      accessory: [molten],
      clash: [drake],
      resource: [green, green, green],
      deck: [blue, red],
    },
    playerTwo: { clash: [foe, hunter] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attach(molten, a.contender());
  triggers(g);
  expect(a.hand(blue)).toBeDefined();
  const before = a.atk(a.contender());
  a.attack(a.contender(), b.contender());
  triggers(g);
  expect(a.atk(a.contender())).toBe(before + 1);
  expect(a.dfn(drake)).toBe(7);
  expect(b.dfn(foe)).toBe(5);
  expect(b.dfn(hunter)).toBe(6);
  g.clashToDamage();
  triggers(g);
  expect(a.atk(a.contender())).toBe(before);
});
it.each(["accept", "decline"])(
  "AC7-067 attaches through Wrath, then Tempers only if attached (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [drake],
        accessory: [relic, relic],
        resource: [green, green, green, green],
        hand: [horn, drake],
      },
    });
    g.playerOne.play(horn);
    triggers(g);
    g = roundTrip(g);
    select(g, mode === "accept" ? drake.name : "Decline");
    triggers(g);
    const a = g.playerOne;
    expect(a.at(horn, mode === "accept" ? "clash" : "accessory").counters.temper ?? 0).toBe(
      mode === "accept" ? 1 : 0,
    );
    // 119.2e.1 adds another +1/+0 for the Temper Counter.
    expect(a.atk(a.at(drake, "clash"))).toBe(mode === "accept" ? 6 : 3);
    expect(a.dfn(a.at(drake, "clash"))).toBe(mode === "accept" ? 9 : 7);
  },
);
it("AC7-098 reduces its own price only after Victory and only discounts Quick Actions while attached", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [victor],
      accessory: [lunar],
      hand: [boost],
      resource: [white],
      deck: [green, red, blue],
    },
    playerTwo: { clash: [{ card: foe, ready: false }], hand: [open], deck: [red, black, blue] },
  });
  expect(g.playerOne.attachFail(lunar, victor)).toBeTruthy();
  g.playerOne.attack(victor, foe);
  g.clashToDamage();
  triggers(g);
  g = roundTrip(g);
  const a = g.playerOne;
  expect(a.hand(green)).toBeDefined();
  a.attach(lunar, victor);
  triggers(g);
  expect(a.atk(victor)).toBe(11);
  expect(spent(g)).toHaveLength(1);
  a.endTurn();
  triggers(g);
  g.playerTwo.pass();
  triggers(g);
  g.playerTwo.play(open);
  a.respond(boost);
  triggers(g);
  expect(a.hand(red)).toBeDefined();
});

const fire = getCard("ac-ac6-163"),
  fang = gallery("ac7-040");
const ping = (retained: boolean) =>
  action({
    id: "ping" + retained,
    name: "Ping",
    colors: [],
    subtype: "basic",
    cost: { total: 0 },
    effects: [
      {
        type: "dealDamage",
        amount: 2,
        damageType: "non-clash",
        target: {
          type: "card",
          zones: ["clash"],
          controller: "opponent",
          cardTypes: ["clash"],
          chosen: true,
        },
        ...(retained ? { remainsUntilNextClashEnds: true } : {}),
      },
    ],
  });
const blast = ping(false),
  dual = ping(true);
it.each(["normal", "turn", "both"])(
  "AC6-163 carries the actual damage across phase changes once (%s)",
  (mode) => {
    const shot = mode === "both" ? dual : blast;
    let g = Spec.fromFixture({
      definitions: [...definitions, shot],
      playerOne: {
        contender: fang,
        clash: [drake],
        resource: [red, red],
        accessory: [fire],
        hand: [shot],
        deck: [blue, green, black],
      },
      playerTwo: { clash: [foe], deck: [white, black] },
    });
    const retained = mode !== "normal";
    if (retained) {
      g.playerOne.attach(fire, g.playerOne.contender());
      triggers(g);
    }
    g.playerOne.play(shot, foe);
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne,
      b = g.playerTwo;
    expect(b.dfn(foe)).toBe(4);
    expect(a.atk(drake)).toBe(3);
    a.attack(drake, b.contender());
    triggers(g);
    expect(a.atk(drake)).toBe(retained ? 4 : 3);
    expect(b.dfn(foe)).toBe(retained ? 4 : 6);
    g.clashToDamage();
    triggers(g);
    expect(b.dfn(foe)).toBe(retained ? 4 : 6);
    expect(a.atk(drake)).toBe(3);
    a.endTurn();
    triggers(g);
    expect(b.dfn(foe)).toBe(6);
  },
);
it("AC6-163 preserves the longer damage duration when a turn ends before the next clash", () => {
  const g = Spec.fromFixture({
    definitions: [...definitions, dual],
    playerOne: {
      contender: fang,
      clash: [drake],
      resource: [red, red],
      accessory: [fire],
      hand: [dual],
      deck: [blue, green, black],
    },
    playerTwo: { clash: [foe], deck: [white, black] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attach(fire, a.contender());
  triggers(g);
  a.play(dual, foe);
  triggers(g);
  a.endTurn();
  triggers(g);
  b.pass();
  triggers(g);
  expect(b.dfn(foe)).toBe(4);
  b.attack(b.contender(), a.contender());
  triggers(g);
  expect(b.dfn(foe)).toBe(4);
  g.clashToDamage();
  triggers(g);
  expect(b.dfn(foe)).toBe(6);
});
it.each(["accept", "decline", "no Dragon"])(
  "AC6-163 enters with optional Wrath and a restricted free attachment (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: mode === "no Dragon" ? zephyrion : fang,
        hand: [fire, drake],
        resource: [red, red, red, red],
        deck: [black],
      },
      playerTwo: { clash: [foe] },
    });
    g.playerOne.play(fire);
    triggers(g);
    g = roundTrip(g);
    select(g, mode === "decline" ? "Decline" : drake.name);
    triggers(g);
    expect(g.playerOne.at(fire, "accessory").attachedTo).toBe(
      mode === "accept" ? g.playerOne.contender().instanceId : undefined,
    );
    expect(g.playerTwo.dfn(foe)).toBe(mode === "decline" ? 6 : 1);
    expect(spent(g)).toHaveLength(4);
  },
);

const torture = getCard("ac-ac6-065"),
  blades = getCard("ac-ac6-132"),
  suit = getCard("ac-ac6-133"),
  spear = getCard("ac-ac7-031");
const cadavros = gallery("ac6-040");
const thragor = clashCard({
  ...hunter,
  id: "thragor",
  name: "Thragor, the Large",
  characterName: "Thragor",
  affiliation: "alpha-hunter",
});
const send = action({
  ...open,
  id: "send",
  name: "Send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const doubleSend = action({
  ...open,
  id: "double-send",
  name: "Send both",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "friendly" },
    },
  ],
});
const mark = action({
  ...open,
  id: "mark",
  name: "Mark",
  effects: [
    {
      type: "addCounters",
      counter: "bounty",
      amount: 1,
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const ambush = {
  ...pilot,
  id: "ambush",
  name: "Unexpected",
  keywords: ["ambush"],
  counterTags: ["counter-play"],
  ambushCost: { default: { total: 0 } },
} as const;
const negate = action({
  ...open,
  id: "cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
});
const all = [...definitions, thragor, send, doubleSend, mark, ambush, negate];
it.each(["single", "prior", "together"])(
  "AC6-065 only heals on a qualifying first send, including simultaneous sends (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: all,
      playerOne: {
        contender: cadavros,
        health: 14,
        resource: [black, green],
        accessory: [torture],
        clash: [hunter, thragor],
        hand: [send, send, send, doubleSend],
      },
      playerTwo: { clash: [foe] },
    });
    if (mode === "prior") {
      g.playerOne.play(send, hunter);
      triggers(g);
    }
    const before = g.playerOne.atk(g.playerOne.contender());
    g.playerOne.attach(torture, g.playerOne.contender());
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne,
      keywords = () => effectiveKeywords(g.state, a.contender().instanceId);
    expect(a.atk(a.contender())).toBe(before + 1);
    expect(keywords()).toContain("necrotic");
    a.play(send, foe);
    triggers(g);
    expect(a.health()).toBe(14);
    if (mode === "together") {
      a.play(doubleSend);
      triggers(g);
    } else {
      a.play(send, thragor);
      triggers(g);
      if (mode === "single") {
        expect(a.health()).toBe(15);
        a.play(send, hunter);
        triggers(g);
      }
    }
    expect(keywords()).not.toContain("necrotic");
    expect(a.health()).toBe(mode === "prior" ? 14 : 15);
  },
);
it.each(["opposing", "own", "decline"])(
  "AC6-132 watches a Bounty placed on an opposing Clash and grants Superspeed (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: all,
      playerOne: { clash: [pilot, rogue], accessory: [blades], hand: [mark] },
      playerTwo: { clash: [{ card: foe, ready: false }] },
    });
    g.playerOne.play(mark, mode === "own" ? rogue : foe);
    triggers(g);
    g = roundTrip(g);
    if (mode !== "own") {
      select(g, mode === "decline" ? "Do not attach" : pilot.name);
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    const a = g.playerOne;
    expect(a.atk(pilot)).toBe(mode === "opposing" ? 5 : 3);
    a.attack(pilot, foe);
    triggers(g);
    expect(effectiveKeywords(g.state, a.at(pilot, "clash").instanceId).includes("superspeed")).toBe(
      mode === "opposing",
    );
  },
);
it.each(["resolve", "negate", "decline"])(
  "AC6-133 responds to a successful friendly Ambush (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: all,
      playerOne: { hand: [open, negate], deck: [red, green] },
      playerTwo: { accessory: [suit, { card: ambush, faceDown: true }], clash: [hunter] },
    });
    g.playerOne.play(open);
    g.playerTwo.respond(ambush);
    if (mode === "negate") g.playerOne.respond(negate);
    triggers(g);
    g = roundTrip(g);
    if (mode !== "negate") {
      select(g, mode === "resolve" ? hunter.name : "Do not attach");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.atk(hunter)).toBe(mode === "resolve" ? 4 : 3);
    expect(g.playerTwo.dfn(hunter)).toBe(mode === "resolve" ? 8 : 7);
  },
);
it("AC6-133 checks the host and discounts only the blue price", () => {
  const g = Spec.fromFixture({
    definitions: all,
    playerOne: { clash: [drake, pilot], accessory: [suit], hand: [mark] },
    playerTwo: { clash: [foe] },
  });
  const a = g.playerOne;
  expect(a.attachFail(suit, pilot, "alternate")).toBeTruthy();
  a.play(mark, foe);
  triggers(g);
  expect(a.attachFail(suit, pilot, "main")).toBeTruthy();
  expect(a.attachFail(suit, drake, "alternate")).toMatch(/host/i);
  a.attach(suit, pilot, "alternate");
  triggers(g);
  expect(a.atk(pilot)).toBe(4);
});
it.each([9, 10])(
  "AC7-031 at Magnitude %i reclaims a cheap Accessory even from the opposing Oblivion",
  (count) => {
    const g = Spec.fromFixture({
      definitions: all,
      playerOne: {
        clash: [victor],
        accessory: [spear],
        resource: [black],
        oblivion: Array.from({ length: count }, () => red),
      },
      playerTwo: { oblivion: [relic] },
    });
    const a = g.playerOne,
      b = g.playerTwo,
      captured = b.at(relic, "oblivion").instanceId;
    a.attach(spear, victor);
    triggers(g);
    expect(a.atk(victor)).toBe(9);
    expect(a.dfn(victor)).toBe(8);
    a.attack(victor, b.contender());
    g.clashToDamage();
    triggers(g);
    expect(g.state.cards[captured].zone).toBe(count === 10 ? "accessory" : "oblivion");
    expect(g.state.cards[captured].controller).toBe(count === 10 ? "player-one" : "player-two");
  },
);

const suitOfArmor = getCard("ac-ac6-174"),
  piston = gallery("ac6-001"),
  axe = getCard("ac-ac6-031"),
  leader = gallery("ac6-002");
it.each(["send", "pay", "protected"])(
  "AC6-031 chooses exactly one Thragor to pay or the printed price (%s)",
  (mode) => {
    const protectedThragor = clashCard({
      ...thragor,
      id: "protected",
      name: "Protected",
      characterName: "Thragor",
      affiliation: "alpha-hunter",
      abilities: [{ kind: "static", text: "Cannot leave play.", cannotLeavePlay: true }],
    });
    const use = mode === "protected" ? protectedThragor : thragor;
    let g = Spec.fromFixture({
      definitions: [...all, protectedThragor],
      playerOne: {
        contender: leader,
        health: 25,
        clash: [use],
        resource: [black, black],
        accessory: [axe],
        deck: [red, green, blue],
      },
    });
    const a = g.playerOne,
      weaponId = a.at(axe, "accessory").instanceId,
      targetId = a.contender().instanceId;
    const cmd = { type: "attachWeapon", playerId: "player-one", weaponId, targetId } as const;
    const before = structuredClone(g.state);
    expect(g.fail({ ...cmd, sendForAttachId: targetId })).toBeTruthy();
    expect(g.state).toEqual(before);
    if (mode === "protected") {
      expect(g.fail({ ...cmd, sendForAttachId: a.at(use, "clash").instanceId })).toBeTruthy();
      expect(g.state).toEqual(before);
      return;
    }
    g.run({
      ...cmd,
      ...(mode === "send" ? { sendForAttachId: a.at(use, "clash").instanceId } : {}),
    });
    triggers(g);
    g = roundTrip(g);
    const p = g.playerOne,
      base = p.atk(p.contender());
    expect(spent(g)).toHaveLength(mode === "pay" ? 2 : 0);
    expect(p.zone(use)).toBe(mode === "send" ? "oblivion" : "clash");
    p.attack(p.contender(), g.playerTwo.contender());
    triggers(g);
    expect(p.atk(p.contender())).toBe(base + 2);
    expect(effectiveKeywords(g.state, p.contender().instanceId).includes("torment")).toBe(
      mode === "send",
    );
  },
);
it.each(["Detach", "Keep attached"])(
  "AC6-031 offers a detach or two lost health at the next start of turn (%s)",
  (label) => {
    const g = Spec.fromFixture({
      definitions: all,
      playerOne: {
        contender: leader,
        health: 25,
        accessory: [axe],
        resource: [black, black],
        deck: [green, red],
      },
      playerTwo: { deck: [red, blue] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attach(axe, a.contender());
    triggers(g);
    a.endTurn();
    triggers(g);
    b.pass();
    triggers(g);
    b.endTurn();
    triggers(g);
    select(g, label);
    triggers(g);
    expect(a.health()).toBe(label === "Detach" ? 25 : 23);
    expect(a.at(axe, "accessory").attachedTo).toBe(
      label === "Detach" ? undefined : a.contender().instanceId,
    );
  },
);
const hit = action({
  ...open,
  id: "hit",
  name: "Hit",
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "contender", controller: "friendly" },
    },
  ],
});
it.each(["pay", "diminish", "short"])(
  "AC6-174 prevents and diminishes exactly the incoming damage after attachment (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions: [...all, hit],
      playerOne: {
        contender: piston,
        health: 20,
        hand: [hit],
        resource: [black, black],
        accessory: [suitOfArmor],
        deck: mode === "short" ? [black, red] : [black, red, blue, green, white, red, blue],
      },
    });
    const a = g.playerOne,
      cmd = {
        type: "attachWeapon",
        playerId: "player-one",
        targetId: a.contender().instanceId,
        weaponId: a.at(suitOfArmor, "accessory").instanceId,
      } as const,
      before = structuredClone(g.state);
    expect(g.fail({ ...cmd, diminishForAttach: 2 })).toBeTruthy();
    expect(g.state).toEqual(before);
    if (mode === "short") {
      expect(g.fail({ ...cmd, diminishForAttach: 3 })).toBeTruthy();
      expect(g.state).toEqual(before);
      return;
    }
    g.run({ ...cmd, ...(mode === "pay" ? {} : { diminishForAttach: 3 }) });
    triggers(g);
    g = roundTrip(g);
    const afterAttach = mode === "pay" ? 7 : 4;
    expect(g.state.deckOrder["player-one"]).toHaveLength(afterAttach);
    expect(spent(g)).toHaveLength(mode === "pay" ? 2 : 0);
    g.playerOne.play(hit);
    triggers(g);
    expect(g.playerOne.health()).toBe(20);
    expect(g.state.deckOrder["player-one"]).toHaveLength(afterAttach - 2);
  },
);
