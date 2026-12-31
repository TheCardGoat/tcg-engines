import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import {
  staged,
  red,
  blue,
  green,
  select,
  resolve,
  roundTrip,
  triggers,
  settle,
  spent,
} from "./nexus-helpers.ts";
const improvise = staged(147),
  collateral = staged(150),
  boost = staged(171),
  terror = staged(175),
  queen = staged(152),
  city = staged(146),
  veil = getCard("ac-ac3-048"),
  dragon = staged(151);
const tiny = clashCard({
  id: "tiny",
  name: "Tiny",
  cost: { total: 1 },
  colors: [],
  attack: 1,
  defense: 2,
  affiliation: "alpha",
});
const weak = clashCard({ ...tiny, id: "weak", name: "Weak", affiliation: "alpha", defense: 1 });
const defender = clashCard({
  ...tiny,
  id: "defender",
  name: "Defender",
  affiliation: "alpha",
  defense: 4,
});
const big = clashCard({
  ...tiny,
  id: "big",
  name: "Big",
  affiliation: "dragon",
  cost: { total: 7 },
});
const same = clashCard({
  ...tiny,
  id: "same",
  name: "Same",
  affiliation: "dragon",
  cost: { total: 4 },
});
const attacker = clashCard({
  ...tiny,
  id: "attacker",
  name: "Attacker",
  affiliation: "alpha",
  defense: 6,
});
const blank = action({
  id: "blank",
  name: "Blank",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const definitions = [...stagedCardData, tiny, weak, big, same, defender, attacker, blank];
it.each([true, false])(
  "147 replaces the defender's assigned damage with live defense, Conquer=%s",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [attacker] },
      playerTwo: {
        hand: [improvise],
        clashground: conquer ? [city] : [],
        clash: [{ card: defender, ready: false }],
        resource: [red],
        deck: [blue],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attack(attacker, b.at(defender, "clash"));
    b.passRound();
    b.passRound();
    a.pass();
    expect(g.state.clash?.step).toBe("defenderBuff");
    b.play(improvise, defender);
    triggers(g);
    expect(b.atk(defender)).toBe(2);
    expect(b.dfn(defender)).toBe(conquer ? 7 : 5);
    expect(b.handCount()).toBe(Number(conquer));
    g.clashToDamage();
    triggers(g);
    expect(a.zone(attacker)).toBe(conquer ? "oblivion" : "clash");
    expect(b.dfn(defender)).toBe(conquer ? 4 : 5);
  },
);
it("147 requires an attached ready Contender Weapon as Manifest payment", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [improvise], clash: [attacker], resource: [green], accessory: [veil, veil] },
  });
  const a = g.playerOne;
  const [paid, loose] = a.instances(veil).filter((c) => c.zone === "accessory");
  a.attach(paid, a.contender());
  triggers(g);
  a.attack(attacker, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const play = {
    type: "playCard",
    playerId: "player-one",
    cardId: a.hand(improvise).instanceId,
    manifest: true,
    targetId: a.at(attacker, "clash").instanceId,
  } as const;
  expect(g.fail({ ...play, manifestCardIds: [loose.instanceId] })).toMatch(/Manifest/);
  g.run({ ...play, manifestCardIds: [paid.instanceId] });
  triggers(g);
  expect(g.state.cards[paid.instanceId].ready).toBe(false);
  expect(g.state.cards[loose.instanceId].ready).toBe(true);
  expect(a.atk(attacker)).toBe(2);
});
it.each([
  [false, false],
  [false, true],
  [true, true],
])(
  "150 Wrath chooses the player, then only draws at two defeats (boost=%s, two=%s)",
  (bonus, two) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [collateral, weak],
        accessory: bonus ? [boost] : [],
        hand: [same, queen],
        deck: [blue],
      },
      playerTwo: { clash: two ? [tiny, weak, defender] : [tiny, defender] },
    });
    g.playerOne.attack(collateral, g.playerTwo.contender());
    settle(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "target") throw Error("Expected declared player");
    expect([...p.candidates].sort()).toEqual(["player-one", "player-two"]);
    resolve(g, "player-two");
    const wr = g.state.pendingChoices[0];
    if (wr?.kind !== "modal") throw Error("Expected Wrath");
    expect(wr.options.some((o) => o.label === same.name)).toBe(bonus);
    g = roundTrip(g);
    select(g, bonus ? same.name : queen.name);
    triggers(g);
    expect(g.playerTwo.zone(tiny)).toBe("oblivion");
    expect(g.playerOne.zone(weak)).toBe("clash");
    expect(g.playerTwo.dfn(defender)).toBe(2);
    expect(g.playerOne.handCount()).toBe(two ? 2 : 1);
    expect(g.playerOne.zone(bonus ? same : queen)).toBe("deck");
  },
);
it.each([true, false])("171 Dragon discount applies once per payment (%s)", (own) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [boost], resource: [red, red], clash: own ? [dragon] : [] },
    playerTwo: { clash: [dragon] },
  });
  g.playerOne.play(boost);
  triggers(g);
  expect(spent(g)).toHaveLength(own ? 1 : 2);
});
it.each(["attack", "play"])(
  "171 Counter - %s schedules a single red reduction for the next Trap activation",
  (kind) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [blank], clash: [hawk] },
      playerTwo: { accessory: [boost] },
    });
    if (kind === "attack") g.playerOne.attack(hawk, g.playerTwo.contender());
    else g.playerOne.play(blank);
    g.playerTwo.activate(boost, kind === "attack" ? 1 : 2);
    triggers(g);
    expect(g.state.nextReduction["player-two"]).toMatchObject([
      { scope: "trapActivation", amount: 1, color: "red" },
    ]);
    expect(g.playerTwo.ready(boost)).toBe(false);
  },
);
it.each(["hit", "send", "decline", "wrath"])(
  "175 opponent chooses unless Wrath replaces that choice (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [tiny],
        hand: ["decline", "wrath"].includes(mode) ? [terror, big] : [terror],
        resource: Array.from({ length: 6 }, () => red),
        clashground: [city],
      },
      playerTwo: { clash: [tiny, weak] },
    });
    const base = g.playerTwo.health();
    g.playerOne.play(terror);
    triggers(g);
    if (mode === "decline" || mode === "wrath") select(g, mode === "wrath" ? big.name : "Decline");
    if (mode !== "wrath") {
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
      g = roundTrip(g);
      select(g, mode === "send" ? "Send" : "Take");
    }
    triggers(g);
    expect(g.playerOne.zone(tiny)).toBe("clash");
    // 117.2: Warden has one defense.
    expect(g.playerTwo.health()).toBe(base - (mode === "send" ? 0 : 4));
    for (const card of [tiny, weak])
      expect(g.playerTwo.zone(card)).toBe(["send", "wrath"].includes(mode) ? "oblivion" : "clash");
  },
);
it("175 refuses to start without Conquer even if Wrath could apply", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [terror, big], resource: Array.from({ length: 6 }, () => red) },
    playerTwo: { clashground: [city] },
  });
  expect(g.playerOne.playFail(terror)).toMatch(/Clashground/);
  expect(spent(g)).toHaveLength(0);
});
