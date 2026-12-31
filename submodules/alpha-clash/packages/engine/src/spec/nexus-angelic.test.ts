import { expect, it } from "vite-plus/test";
import { getCard, hawk, action, clashCard, clashground } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec, HUNTERS_DECK } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../index.ts";
import { normalizeNamedCounters } from "../state.ts";
import { validateDeckForCatalog } from "../state.ts";
import {
  roundTrip,
  staged,
  white,
  blue,
  spent,
  triggers,
  select,
  resolve,
  settle,
} from "./nexus-helpers.ts";
const domain = staged(73),
  trials = staged(74),
  striker = staged(81),
  intercessor = staged(82),
  warden = staged(83),
  master = staged(88),
  hoof = staged(95),
  judgment = staged(99),
  wings = staged(100),
  guardian = staged(72),
  news = staged(101);
const ground = clashground({
  id: "simple-ground",
  name: "Simple Ground",
  colors: ["white"],
  cost: { total: 1, pips: { white: 1 } },
});
const kill = action({
  id: "defeat",
  name: "Defeat",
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
const arrow = action({
  id: "arrow",
  name: "Plain Arrow",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
});
const secondArrow = action({ ...arrow, id: "next", name: "Another Arrow" });
const weak = clashCard({
  id: "little",
  name: "Little",
  affiliation: "alpha",
  attack: 0,
  defense: 1,
  colors: [],
  cost: { total: 0 },
});
const blocker = { card: weak, ready: false };
const definitions = [...stagedCardData, ground, kill, arrow, secondArrow, weak];

it("73 applies Flight and the global keyword and attack rules only while the domain is in play", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [striker], hand: [domain, ground], resource: [white, white, white, white] },
    playerTwo: { clash: [hawk] },
  });
  const id = g.playerOne.at(striker, "clash").instanceId;
  expect(effectiveKeywords(g.state, id)).toContain("interception");
  g.playerOne.play(domain);
  settle(g);
  resolve(g, id);
  triggers(g);
  expect(effectiveKeywords(g.state, id)).toEqual(["flight"]);
  expect(g.playerOne.atk(striker)).toBe(5);
  expect(g.playerTwo.atk(hawk)).toBe(5);
  g.playerOne.play(ground);
  triggers(g);
  expect(g.playerOne.atk(striker)).toBe(3);
  expect(effectiveKeywords(g.state, id)).toContain("interception");
  expect(g.playerTwo.atk(hawk)).toBe(3);
  g.playerOne.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, id)).not.toContain("flight");
});
it("74 activates on both sides only with a defending Clash card and only the first Victory draws", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: guardian,
      hand: [trials],
      clash: [master, hoof],
      resource: [white],
      deck: [blue, white],
    },
    playerTwo: { clash: [blocker, blocker] },
  });
  g.playerOne.play(trials);
  triggers(g);
  expect(spent(g)).toHaveLength(1);
  for (const attacker of [master, hoof]) {
    const attack = g.playerOne.atk(attacker),
      defense = g.playerOne.dfn(attacker);
    g.playerOne.attack(attacker, g.playerTwo.at(weak, "clash"));
    triggers(g);
    expect(g.playerOne.atk(attacker)).toBe(attack + 1);
    expect(g.playerOne.dfn(attacker)).toBe(defense + 1);
    g.clashToDamage();
    triggers(g);
    g = roundTrip(g);
    expect(g.playerOne.zone(blue)).toBe("hand");
    expect(g.playerOne.at(white, "deck")).toBeTruthy();
    expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  }
  const opponent = Spec.fromFixture({
    definitions,
    playerOne: { clash: [hoof] },
    playerTwo: { clashground: [trials], clash: [blocker] },
  });
  opponent.playerOne.attack(hoof, opponent.playerTwo.at(weak, "clash"));
  expect(opponent.playerOne.atk(hoof)).toBe(4);
  const direct = Spec.fromFixture({
    definitions,
    playerOne: { clash: [hoof], clashground: [trials] },
  });
  direct.playerOne.attack(hoof, direct.playerTwo.contender());
  expect(direct.playerOne.atk(hoof)).toBe(3);
});
it.each([true, false])("81 Conquer swaps initial power for this clash only (%s)", (conquer) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [striker], clashground: conquer ? [ground] : [] },
  });
  g.playerOne.attack(striker, g.playerTwo.contender());
  triggers(g);
  expect([g.playerOne.atk(striker), g.playerOne.dfn(striker)]).toEqual(conquer ? [5, 3] : [3, 5]);
  g.clashToDamage();
  triggers(g);
  expect([g.playerOne.atk(striker), g.playerOne.dfn(striker)]).toEqual([3, 5]);
});
it.each([true, false])(
  "82 Counter - Attack plays from hand, checks Conquer and opens Counter - Play (%s)",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [hawk] },
      playerTwo: {
        hand: [intercessor],
        clashground: conquer ? [ground] : [],
        resource: [white, blue],
      },
    });
    g.playerOne.attack(hawk, g.playerTwo.contender());
    if (!conquer) {
      expect(g.playerTwo.respondFail(intercessor)).toBeTruthy();
      return;
    }
    g.playerTwo.respond(intercessor);
    expect(g.state.responseWindow?.kind).toBe("counter-play");
    triggers(g);
    const id = g.playerTwo.at(intercessor, "clash").instanceId;
    expect(keywordValue(g.state, id, "siege")).toBe(1);
    expect(effectiveKeywords(g.state, id)).toContain("flight");
  },
);
it.each([true, false])(
  "83 Obstruct trades only a Clashground for a draw if accepted (%s)",
  (accept) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [hoof] },
      playerTwo: { clash: [warden], hand: [ground, hawk], deck: [blue] },
    });
    g.playerOne.attack(hoof, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.obstruct([warden]);
    triggers(g);
    select(g, accept ? ground.name : "Done");
    triggers(g);
    expect(g.playerTwo.zone(ground)).toBe(accept ? "oblivion" : "hand");
    expect(g.playerTwo.zone(blue)).toBe(accept ? "hand" : "deck");
    expect(g.playerTwo.zone(hawk)).toBe("hand");
  },
);
it.each([true, false])(
  "83 returns a new engaged object only after paying with the Clashground on Defeat (%s)",
  (pay) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [kill] },
      playerTwo: { clashground: pay ? [ground] : [], clash: [warden] },
    });
    const victim = g.playerTwo.at(warden, "clash");
    g.playerOne.play(kill, victim);
    triggers(g);
    const card = g.state.cards[victim.instanceId];
    expect(card.zone).toBe(pay ? "clash" : "oblivion");
    if (pay) {
      expect(g.playerTwo.zone(ground)).toBe("oblivion");
      expect(card.ready).toBe(false);
      expect(card.objectVersion).toBeGreaterThanOrEqual(2);
    }
  },
);
it("88 waives the next white attach pip once", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [master, hoof, striker], accessory: [wings, wings] },
  });
  g.playerOne.attack(master, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  g.playerOne.attach(g.playerOne.at(wings, "accessory"), hoof);
  const remaining = Object.values(g.state.cards).find(
    (c) => c.definitionId === wings.id && !c.attachedTo && c.zone === "accessory",
  );
  if (!remaining) throw Error("Second Weapon missing");
  expect(g.playerOne.attachFail(remaining, striker)).toBeTruthy();
});
it("88 may Temper its own Weapon before detachment on Defeat", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [kill], clash: [master], resource: [white], accessory: [wings] },
  });
  g.playerOne.attach(wings, master);
  g.playerOne.play(kill, master);
  triggers(g);
  select(g, wings.name);
  triggers(g);
  expect(g.playerOne.zone(master)).toBe("oblivion");
  expect(g.playerOne.at(wings, "accessory").counters.temper).toBe(1);
});
it.each([true, false])(
  "95 offers Temper only on the first Arrow, counting other names (accept %s)",
  (accept) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [arrow, secondArrow], accessory: [wings], clash: [hoof] },
    });
    g.playerOne.play(arrow);
    triggers(g);
    select(g, accept ? wings.name : "Done");
    triggers(g);
    g.playerOne.play(secondArrow);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(wings, "accessory").counters.temper ?? 0).toBe(Number(accept));
  },
);
it.each([35, 72])("99 requires a Sentinel even for a Trap (Contender %i)", (n) => {
  const byId = Object.fromEntries(definitions.map((d) => [d.id, d]));
  const result = validateDeckForCatalog(
    {
      contenderId: staged(n).id,
      deckIds: HUNTERS_DECK.map((c) => c.id),
      sideboardIds: [judgment.id],
    },
    (id) => byId[id] ?? getCard(id),
  );
  if (n === 35) expect(result).toBeNull();
  else expect(result).toMatch(/100.2g/);
});
it.each([true, false])(
  "99 reduction applies on activation with Conquer, grants eight to the chosen Contender and draws two (%s)",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { health: 10, hand: [arrow] },
      playerTwo: {
        health: 10,
        clashground: conquer ? [ground] : [],
        accessory: [{ card: judgment, faceDown: true, setOnTurn: 1 }],
        resource: [blue, blue, white, white],
      },
    });
    g.playerOne.play(arrow);
    if (!conquer) {
      expect(g.playerTwo.respondFail(judgment, g.playerOne.contender())).toBeTruthy();
      return;
    }
    g.playerTwo.respond(judgment, g.playerOne.contender());
    triggers(g);
    expect(g.playerOne.health()).toBe(18);
    expect(g.playerTwo.health()).toBe(10);
    expect(g.playerTwo.handCount()).toBe(2);
  },
);
it("101 requires a played Clashground and forbids a second copy even on another target", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clashground: [trials],
      hand: [ground, news, news],
      resource: [white, white, white, white, white],
      clash: [{ card: hoof, ready: false }],
    },
  });
  expect(g.playerOne.playFail(news, hoof)).toMatch(/Clashground/);
  g.playerOne.play(ground);
  triggers(g);
  g.playerOne.play(news, hoof);
  triggers(g);
  expect(g.playerOne.ready(hoof)).toBe(true);
  expect(g.playerOne.playFail(news, g.playerOne.contender())).toMatch(/Breaking News/);
});

it("704.32c normalizes mixed-case legacy keys and caps Temper while combining other counters", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      accessory: [
        { card: wings, counters: { Temper: 1, temper: 1, Collection: 2, collection: 1 } },
      ],
    },
  });
  normalizeNamedCounters(g.state);
  normalizeNamedCounters(g.state);
  expect(g.playerOne.at(wings, "accessory").counters).toEqual({ temper: 1, collection: 3 });
});
it("704.32c applies the cap even to effects with different counter spelling", () => {
  const test = action({
    ...arrow,
    id: "add-temper",
    name: "Test counter",
    effects: [
      {
        type: "addCounters",
        counter: "Temper",
        amount: 1,
        target: { type: "card", zones: ["accessory"], controller: "friendly" },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, test],
    playerOne: { hand: [test], accessory: [{ card: wings, counters: { temper: 1 } }] },
  });
  g.playerOne.play(test);
  triggers(g);
  expect(g.playerOne.at(wings, "accessory").counters).toEqual({ temper: 1 });
});
