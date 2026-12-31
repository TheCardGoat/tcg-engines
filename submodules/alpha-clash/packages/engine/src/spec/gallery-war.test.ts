import { it, expect } from "vite-plus/test";
import { getCard, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  triggers,
  roundTrip,
  spent,
  settle,
  resolve,
  select,
  tokens,
} from "./nexus-helpers.ts";
const war = gallery("sotv-054"),
  sniper = gallery("st3-011"),
  fire = gallery("st4-007"),
  gravity = gallery("st4-008"),
  madness = gallery("st4-009"),
  tyrant = gallery("st4-010");
const legion = getCard("ac-ac2-098");
const soldier = clashCard({
  id: "soldier",
  name: "Soldier",
  attack: 2,
  defense: 9,
  affiliation: "rogue",
  colors: [],
  cost: { total: 0 },
});
const second = clashCard({ ...soldier, id: "second", name: "Second", affiliation: "rogue" });
const flyer = clashCard({
  ...soldier,
  id: "flyer",
  name: "Flyer",
  affiliation: "rogue",
  keywords: ["flight"],
});
const target = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const kill = action({
  id: "kill",
  name: "Defeat",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "defeat", target }],
});
const engage = action({
  ...kill,
  id: "engage",
  name: "Engage",
  effects: [{ type: "engage", target }],
});
const muster = action({
  ...kill,
  id: "muster",
  name: "Muster",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "War Minion",
        cardType: "clash",
        attack: 1,
        defense: 1,
        colors: ["red"],
        affiliation: "harbinger",
      },
      amount: 2,
    },
  ],
});
const definitions = [...stagedCardData, soldier, second, flyer, kill, engage, muster];
const resource = [red, red, red, red, green, blue];
const allies = (g: Spec) => tokens(g, "War Minion");
it.each([sniper, fire, gravity])("$name can only attach to War", (weapon) => {
  const g = Spec.fromFixture({ definitions, playerOne: { resource, accessory: [weapon] } });
  expect(g.playerOne.attachFail(weapon, g.playerOne.contender())).toBeTruthy();
  expect(spent(g)).toHaveLength(0);
});
it.each(["flight", "ground", "decline", "no target"])(
  "ST3-011 uses the declared Clash and detaches only on acceptance (%s)",
  (mode) => {
    const victim = mode === "flight" ? flyer : soldier;
    let g = Spec.fromFixture({
      definitions,
      playerOne: { contender: legion, resource, accessory: [sniper] },
      playerTwo: { clash: mode === "no target" ? [] : [victim] },
    });
    const a = g.playerOne;
    a.attach(sniper, a.contender());
    triggers(g);
    expect(spent(g)).toHaveLength(1);
    a.attack(a.contender(), g.playerTwo.contender());
    triggers(g);
    g = roundTrip(g);
    if (mode !== "no target") {
      resolve(g, mode === "decline" ? "no" : "yes");
      triggers(g);
      expect(g.playerTwo.dfn(victim)).toBe(mode === "decline" ? 9 : mode === "flight" ? 5 : 7);
    }
    expect(g.playerOne.at(sniper, "accessory").attachedTo !== undefined).toBe(
      mode === "decline" || mode === "no target",
    );
  },
);
it.each(["one", "both", "engaged", "decline"])(
  "ST4-008 requires two distinct obstructors for the current and next attack (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: legion,
        resource,
        accessory: [gravity],
        clash: [second, flyer],
        hand: [engage],
      },
      playerTwo: { clash: mode === "one" ? [soldier] : [soldier, second] },
    });
    g.playerOne.attach(gravity, g.playerOne.contender());
    triggers(g);
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    settle(g);
    const id = g.playerTwo.at(soldier, "clash").instanceId;
    if (g.state.pendingChoices.length) resolve(g, id);
    if (mode === "one") {
      triggers(g);
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.at(gravity, "accessory").attachedTo).toBeTruthy();
      return;
    }
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "target") throw Error("Expected second target");
    expect(p.candidates).not.toContain(id);
    const other = g.playerTwo.at(second, "clash").instanceId;
    resolve(g, other);
    triggers(g);
    resolve(g, mode === "decline" ? "no" : "yes");
    triggers(g);
    if (mode === "decline") {
      expect(g.playerOne.at(gravity, "accessory").attachedTo).toBeTruthy();
      return;
    }
    g = roundTrip(g);
    expect(g.state.clash?.step).toBe("obstruct");
    expect(g.playerTwo.obstructFail([soldier])).toBeTruthy();
    expect(g.playerTwo.obstructFail([g.playerTwo.at(second, "clash")])).toBeTruthy();
    g.clashToDamage();
    triggers(g);
    if (mode === "engaged") {
      g.playerOne.play(engage, soldier);
      triggers(g);
    }
    g.playerOne.attack(g.playerOne.at(second, "clash"), g.playerTwo.contender());
    triggers(g);
    expect(g.state.clash?.step).toBe("obstruct");
    g.playerTwo.obstruct([]);
    expect(g.state.clash?.obstructors.slice().sort()).toEqual(
      (mode === "engaged" ? [other] : [id, other]).sort(),
    );
    g.clashToDamage();
    triggers(g);
    g.playerOne.attack(flyer, g.playerTwo.contender());
    triggers(g);
    expect(g.state.clash?.requiredObstructorIds).toHaveLength(0);
  },
);
it("SotV-054 and ST4-007 create one minion, transfer its Defeat, and detach for a draw at turn end", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: war,
      health: 25,
      resource,
      hand: [kill],
      deck: [blue, green],
      accessory: [fire, fire],
    },
    playerTwo: { clash: [soldier] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  const lance = Object.values(g.state.cards).find(
    (c) => c.zone === "accessory" && c.definitionId === fire.id,
  );
  if (!lance) throw Error("No Fire Javelin");
  a.attach(lance, a.contender());
  triggers(g);
  expect(a.atk(a.contender())).toBe(2);
  expect(a.dfn(a.contender())).toBe(1);
  a.attack(a.contender(), b.contender());
  triggers(g);
  expect(allies(g)).toHaveLength(1);
  g.clashToDamage();
  triggers(g);
  a.play(kill, allies(g)[0]);
  settle(g);
  resolve(g, b.at(soldier, "clash").instanceId);
  triggers(g);
  expect(b.dfn(soldier)).toBe(8);
  expect(allies(g)).toHaveLength(0);
  a.endTurn();
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.state.cards[lance.instanceId].attachedTo).toBeUndefined();
  expect(a.at(blue, "hand")).toBeTruthy();
});
it.each([10, 11])(
  "SotV-054 gives an existing War Minion +1/+1 only at the lower threshold (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: war, health, resource, hand: [muster], accessory: [sniper] },
    });
    const a = g.playerOne;
    a.attach(sniper, a.contender());
    a.play(muster);
    triggers(g);
    g.playerTwo.turn();
    a.turn();
    triggers(g);
    expect(a.atk(allies(g)[0])).toBe(health === 10 ? 2 : 1);
    expect(a.dfn(allies(g)[0])).toBe(health === 10 ? 2 : 1);
  },
);
it("ST4-009 sends one War Minion, reveals the searched Javelin, then counts send and defeat on Attack", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [muster, madness, kill],
      resource,
      deck: [green, gravity, blue, black, white],
    },
  });
  g.playerOne.play(muster);
  triggers(g);
  g.playerOne.play(madness);
  triggers(g);
  select(g, "War Minion");
  triggers(g);
  g = roundTrip(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("No search");
  expect(p.options.map((o) => o.label)).toEqual([gravity.name, "Done"]);
  select(g, gravity.name);
  triggers(g);
  const a = g.playerOne;
  expect(
    g.state.moveLog.some(
      (z) => z.type === "effect.reveal" && z.public && z.message.includes(gravity.name),
    ),
  ).toBe(true);
  expect(g.state.deckOrder["player-one"][0]).toBe(a.at(gravity, "deck").instanceId);
  expect(allies(g)).toHaveLength(1);
  a.play(kill, allies(g)[0]);
  triggers(g);
  expect(g.state.defeatedOrSentClashTokensThisTurn).toEqual(["War Minion", "War Minion"]);
});
it("ST4-009 counts only this turn's War Minions on Attack", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [madness], hand: [muster, kill], resource },
  });
  const a = g.playerOne;
  a.play(muster);
  triggers(g);
  a.play(kill, allies(g)[0]);
  triggers(g);
  a.attack(madness, g.playerTwo.contender());
  triggers(g);
  expect(a.atk(madness)).toBe(4);
  expect(effectiveKeywords(g.state, a.at(madness, "clash").instanceId)).toContain("breakthrough");
  g.clashToDamage();
  triggers(g);
  g.playerTwo.turn();
  a.turn();
  a.attack(madness, g.playerTwo.contender());
  triggers(g);
  expect(a.atk(madness)).toBe(3);
});
it("ST4-010 grants defense to tokens present on entry only", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [muster, tyrant, muster], resource, clash: [soldier] },
  });
  const a = g.playerOne;
  a.play(muster);
  triggers(g);
  a.play(tyrant);
  triggers(g);
  a.play(muster);
  triggers(g);
  expect(
    allies(g)
      .map((c) => a.dfn(c))
      .sort(),
  ).toEqual([1, 1, 2, 2]);
  expect(a.dfn(soldier)).toBe(9);
  expect(effectiveKeywords(g.state, a.at(tyrant, "clash").instanceId)).toContain("observant");
});

const force = getCard("ac-ac5-144"),
  godslayer = getCard("ac-tp1-035");
const special = clashCard({
  ...soldier,
  id: "special",
  name: "Special",
  affiliation: "rogue",
  keywords: ["exclusive"],
});
it("AC5-144 detaches only on acceptance and boosts existing War Minions", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: legion, resource, accessory: [force], hand: [muster] },
    playerTwo: { clash: [soldier] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attach(force, a.contender());
  a.play(muster);
  triggers(g);
  expect(a.dfn(a.contender())).toBe(1);
  a.attack(a.contender(), b.contender());
  settle(g);
  resolve(g, b.at(soldier, "clash").instanceId);
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(a.at(force, "accessory").attachedTo).toBeUndefined();
  expect(b.ready(soldier)).toBe(false);
  expect(allies(g).map((c) => a.atk(c))).toEqual([2, 2]);
});
it.each(["exclusive", "ordinary", "no target", "decline"])(
  "TP1-035 honors the optional target and the Exclusive bonus (%s)",
  (mode) => {
    const victim = mode === "exclusive" ? special : soldier;
    const g = Spec.fromFixture({
      definitions: [...definitions, special],
      playerOne: { contender: legion, resource, accessory: [godslayer] },
      playerTwo: { clash: mode === "no target" ? [] : [victim] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    const hp = a.health();
    a.attach(godslayer, a.contender());
    triggers(g);
    a.attack(a.contender(), b.contender());
    settle(g);
    if (mode !== "no target") {
      resolve(g, b.at(victim, "clash").instanceId);
      triggers(g);
    }
    resolve(g, mode === "decline" ? "no" : "yes");
    triggers(g);
    expect(a.health()).toBe(hp - (mode === "decline" ? 0 : 2));
    expect(a.dfn(a.contender())).toBe(mode === "exclusive" ? 2 : 0);
    expect(a.at(godslayer, "accessory").attachedTo !== undefined).toBe(mode === "decline");
    if (mode !== "no target")
      expect(b.zone(victim)).toBe(mode === "decline" ? "clash" : "oblivion");
  },
);
it("TP1-035 accepts Torque but not unrelated Contenders", () => {
  for (const contender of [getCard("ac-ac1-096"), gallery("ac7-071")]) {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender, resource, accessory: [godslayer] },
    });
    const a = g.playerOne;
    if (contender.id === "ac-ac1-096") {
      a.attach(godslayer, a.contender());
      triggers(g);
      expect(a.at(godslayer, "accessory").attachedTo).toBe(a.contender().instanceId);
    } else expect(a.attachFail(godslayer, a.contender())).toBeTruthy();
  }
});
