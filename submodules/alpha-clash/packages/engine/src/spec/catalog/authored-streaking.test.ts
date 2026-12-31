import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const streaking = getCard("ac-ac5-095");
const blue: AcActionCard = {
  id: "streaking-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "streaking-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 3,
  defense: 0,
};
const red: AcContenderCard = { ...hero, id: "streaking-red", colors: ["red"] };
const body: AcClashCard = {
  id: "streaking-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const original: AcClashCard = { ...body, id: "streaking-original", name: "Original" };
const other: AcClashCard = { ...body, id: "streaking-other", name: "Other" };
const bounce: AcActionCard = {
  ...blue,
  id: "streaking-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const steal: AcActionCard = {
  ...bounce,
  id: "streaking-steal",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "streaking-negate", effects: [{ type: "negate" }] };
const seed: AcActionCard = {
  ...blue,
  id: "streaking-seed",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "streak",
      amount: 2,
    },
  ],
};
const aura: AcAccessoryCard = {
  id: "streaking-aura",
  name: "Aura",
  cardType: "accessory",
  subtype: "relic",
  colors: ["blue"],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Friendly attacking or defending Clash cards get +1/+0.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "friendly",
          attackingOrDefending: true,
        },
        comparison: { operator: "gte", value: 1 },
      },
      statMod: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "friendly",
          attackingOrDefending: true,
        },
        attack: 1,
        defense: 0,
      },
    },
  ],
};
function fixture(caster = hero, withAura = false) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, red, blue, body, original, other, bounce, steal, negate, seed, aura],
    playerOne: {
      contender: caster,
      clash: [body, other],
      hand: [streaking, bounce, steal, negate, seed],
      deck: [blue, blue],
    },
    playerTwo: {
      contender: caster,
      clash: [{ card: original, ready: false }, other],
      accessory: withAura ? [aura] : [],
      hand: [streaking, bounce, steal, negate],
      deck: [blue, blue],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function prepare(g: Spec, defending = false, obstruct = false, contender = false) {
  g.playerOne.attack(
    contender ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
    g.playerTwo.at(original, "clash"),
  );
  g.playerTwo.passRound();
  if (obstruct) g.playerTwo.obstruct([g.playerTwo.at(other, "clash")]);
  else g.playerTwo.passRound();
  if (defending) g.playerOne.passRound();
}
it("zero-cost attacker buff adds one persistent Streak Counter and +1/+0 until end of turn", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "clash").counters.streak).toBe(1);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(20);
  expect(g.playerOne.at(streaking, "oblivion")).toBeDefined();
});
it("the unobstructed attack target is a legal defender even though it is not an obstructor", () => {
  const g = fixture();
  prepare(g, true);
  g.playerTwo.play(streaking, g.playerTwo.at(original, "clash"));
  settle(g);
  expect(g.playerTwo.at(original, "clash").counters.streak).toBe(1);
  expect(g.playerTwo.atk(g.playerTwo.at(original, "clash"))).toBe(3);
});
it("a declared obstructor is a legal defending target", () => {
  const g = fixture();
  prepare(g, true, true);
  g.playerTwo.play(streaking, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.playerTwo.at(other, "clash").counters.streak).toBe(1);
  expect(g.playerTwo.at(original, "clash").counters.streak ?? 0).toBe(0);
});
it("once obstructed, the original target is no longer a defending target", () => {
  const g = fixture();
  prepare(g, true, true);
  expect(g.playerTwo.playFail(streaking, g.playerTwo.at(original, "clash"))).toContain("legal");
});
for (const defending of [false, true])
  it(`rejects a friendly Clash outside this clash at the ${defending ? "defender" : "attacker"} buff step`, () => {
    const g = fixture();
    prepare(g, defending);
    expect(
      g
        .asPlayer(defending ? "player-two" : "player-one")
        .playFail(
          streaking,
          g.asPlayer(defending ? "player-two" : "player-one").at(other, "clash"),
        ),
    ).toContain("legal");
  });
it("cannot target an opposing defender", () => {
  const g = fixture();
  prepare(g);
  expect(g.playerOne.playFail(streaking, g.playerTwo.at(original, "clash"))).toContain("legal");
});
it("cannot target an attacking Contender", () => {
  const g = fixture();
  prepare(g, false, false, true);
  expect(g.playerOne.playFail(streaking, g.playerOne.contender())).toContain("legal");
});
it("requires a blue Contender", () => {
  const g = fixture(red);
  prepare(g);
  expect(g.playerOne.playFail(streaking, g.playerOne.at(body, "clash"))).toContain("blue");
});
it("requires the target before entering Standby", () => {
  const g = fixture();
  prepare(g);
  expect(g.playerOne.playFail(streaking)).toContain("legal");
  expect(g.playerOne.at(streaking, "hand")).toBeDefined();
});
it("adds to existing Streak Counters rather than replacing them", () => {
  const g = fixture();
  g.playerOne.play(seed, g.playerOne.at(body, "clash"));
  settle(g);
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "clash").counters.streak).toBe(3);
});
it("the buff survives clash end while its Streak Counter survives turn end", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  settle(g);
  g.clashToDamage();
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  expect(g.playerOne.at(body, "clash").counters.streak).toBe(1);
});
it("saved Standby retains the attacking target", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerOne.at(body, "clash").counters.streak).toBe(1);
  expect(resumed.playerOne.atk(resumed.playerOne.at(body, "clash"))).toBe(3);
});
it("negation grants neither counter nor stats", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(body, "clash").counters.streak ?? 0).toBe(0);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
});
it("a lost target gets neither counter nor stats", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "hand").counters.streak ?? 0).toBe(0);
  expect(g.playerOne.at(body, "hand").temporaryMods).toHaveLength(0);
});
it("a target becoming enemy before resolution gets neither effect", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(streaking, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(steal, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "clash").counters.streak ?? 0).toBe(0);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(2);
});
it("a defending target ceases to be legal when its obstructor leaves the clash", () => {
  const g = fixture();
  prepare(g, true, true);
  g.playerTwo.play(streaking, g.playerTwo.at(other, "clash"));
  g.playerOne.respond(bounce, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.playerTwo.at(other, "hand").counters.streak ?? 0).toBe(0);
});

it("continuous selector conditions and stat effects track the current defenders after obstruction", () => {
  const g = fixture(hero, true);
  expect(g.playerTwo.atk(g.playerTwo.at(original, "clash"))).toBe(2);
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.at(original, "clash"));
  expect(g.playerTwo.atk(g.playerTwo.at(original, "clash"))).toBe(3);
  expect(g.playerTwo.atk(g.playerTwo.at(other, "clash"))).toBe(2);
  g.playerTwo.passRound();
  g.playerTwo.obstruct([g.playerTwo.at(other, "clash")]);
  expect(g.playerTwo.atk(g.playerTwo.at(original, "clash"))).toBe(2);
  expect(g.playerTwo.atk(g.playerTwo.at(other, "clash"))).toBe(3);
});
