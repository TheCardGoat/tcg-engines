import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const vengeance = getCard("ac-ac5-038");
const green: AcActionCard = {
  id: "vengeance-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "vengeance-red", colors: ["red"] };
const hero: AcContenderCard = {
  id: "vengeance-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  affiliation: "rogue",
  health: 30,
  attack: 3,
  defense: 0,
};
const blue: AcContenderCard = { ...hero, id: "vengeance-blue", colors: ["blue"] };
const hunter: AcContenderCard = { ...hero, id: "vengeance-hunter", affiliation: "alpha-hunter" };
const shield: AcContenderCard = { ...hero, id: "vengeance-shield", defense: 10 };
const body: AcClashCard = {
  id: "vengeance-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
  abilities: [
    {
      kind: "activated",
      text: "Deal one damage to any Contender.",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "any", chosen: true },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
};
const other: AcClashCard = { ...body, id: "vengeance-other", name: "Other" };
const safe: AcClashCard = { ...body, id: "vengeance-safe", keywords: ["safeguard"] };
const bounce: AcActionCard = {
  ...green,
  id: "vengeance-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const back: AcActionCard = {
  ...bounce,
  id: "vengeance-back",
  subtype: "basic",
  counterTags: undefined,
};
const negate: AcActionCard = { ...bounce, id: "vengeance-negate", effects: [{ type: "negate" }] };
const block: AcActionCard = {
  ...bounce,
  id: "vengeance-block",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 20,
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
};
const watch: AcActionCard = {
  ...bounce,
  id: "vengeance-watch",
  effects: [
    {
      type: "watchDamageToContender",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      duration: "endOfTurn",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function fixture(caster = hero, opponent = hero, resource = green, deck = 4) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      blue,
      hunter,
      shield,
      green,
      red,
      body,
      other,
      safe,
      bounce,
      back,
      negate,
      block,
      watch,
    ],
    playerOne: {
      contender: caster,
      clash: [body, other, safe],
      hand: [vengeance, bounce, back, negate],
      resource: [resource],
      deck,
    },
    playerTwo: {
      contender: opponent,
      clash: [{ card: other, ready: false }],
      hand: [vengeance, bounce, negate, block, watch],
      resource: [green],
      deck: 4,
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && g.state.phase.name !== "complete")
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function prepare(
  g: Spec,
  defender = false,
  contender = false,
  clashTarget = false,
  safeAttacker = false,
) {
  g.playerOne.attack(
    contender ? g.playerOne.contender() : g.playerOne.at(safeAttacker ? safe : body, "clash"),
    clashTarget ? g.playerTwo.at(other, "clash") : g.playerTwo.contender(),
  );
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  if (defender) g.playerOne.passRound();
}
function play(g: Spec, defender = false, contender = false) {
  g.asPlayer(defender ? "player-two" : "player-one").play(
    vengeance,
    contender ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
  );
  settle(g);
}
it("buffs the targeted attacking Clash +2/+1 and draws only after it damages a Contender", () => {
  const g = fixture();
  prepare(g);
  play(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(11);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.health()).toBe(25);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.playerOne.at(vengeance, "oblivion")).toBeDefined();
});
it("also buffs an attacking Contender and draws for its later damage", () => {
  const g = fixture();
  prepare(g, false, true);
  play(g, false, true);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(5);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(1);
  g.clashToDamage();
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("the defending caster can buff an opposing attacker and keeps the delayed draw", () => {
  const g = fixture();
  prepare(g, true);
  play(g, true);
  g.clashToDamage();
  settle(g);
  expect(g.state.drawnThisTurn["player-two"]).toBe(1);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
for (const caster of [blue, hunter])
  it(`requires both green and Rogue on the caster Contender (${caster.id})`, () => {
    const g = fixture(caster);
    prepare(g);
    expect(g.playerOne.playFail(vengeance, g.playerOne.at(body, "clash"))).toContain("green Rogue");
  });
it("rejects non-attacking Clash cards and the non-attacking Contender", () => {
  const g = fixture();
  prepare(g);
  for (const target of [g.playerOne.at(other, "clash"), g.playerTwo.contender()])
    expect(g.playerOne.playFail(vengeance, target)).toContain("legal");
});
it("requires a declared attacker target", () => {
  const g = fixture();
  prepare(g);
  expect(g.playerOne.playFail(vengeance)).toContain("legal");
});
it("opposing Safeguard prevents the defender from targeting the attacker", () => {
  const g = fixture();
  prepare(g, true, false, false, true);
  expect(g.playerTwo.playFail(vengeance, g.playerOne.at(safe, "clash"))).toContain("legal");
});
it("failed green payment does not grant stats or register the delayed effect", () => {
  const g = fixture(hero, hero, red);
  prepare(g);
  expect(g.playerOne.playFail(vengeance, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
});
it("negation prevents both the buff and delayed draw", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(vengeance, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  g.clashToDamage();
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
});
it("losing the attacker before resolution registers no watch", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(vengeance, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "hand")).toBeDefined();
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
});
it("damage prevented by Contender defense does not draw", () => {
  const g = fixture(hero, shield);
  prepare(g);
  play(g);
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("fully prevented damage does not draw", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(vengeance, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(block, g.playerTwo.contender());
  settle(g);
  g.clashToDamage();
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("damage to a Clash card does not draw, but later non-clash Contender damage does", () => {
  const g = fixture();
  prepare(g, false, false, true);
  play(g);
  g.clashToDamage();
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  g.playerOne.activate(g.playerOne.at(body, "clash"), 0, g.playerTwo.contender());
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("the one-shot watch draws only once even when the target deals damage again", () => {
  const g = fixture();
  prepare(g);
  play(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.activate(g.playerOne.at(body, "clash"), 0, g.playerTwo.contender());
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
});
it("damage by another card does not satisfy the watch", () => {
  const g = fixture();
  prepare(g, false, false, true);
  play(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.activate(g.playerOne.at(other, "clash"), 0, g.playerTwo.contender());
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("damage to the caster's own Contender also satisfies the unrestricted Contender condition", () => {
  const g = fixture();
  prepare(g, false, false, true);
  play(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.activate(g.playerOne.at(body, "clash"), 0, g.playerOne.contender());
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("a saved resolved watch preserves the caster and watched object", () => {
  const g = fixture();
  prepare(g, true);
  play(g, true);
  const resumed = Spec.fromState(structuredClone(g.state));
  resumed.clashToDamage();
  settle(resumed);
  expect(resumed.state.drawnThisTurn["player-two"]).toBe(1);
});
it("stats and an unused watch expire at the turn boundary", () => {
  const g = fixture();
  prepare(g, false, false, true);
  play(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
});
it("required delayed draw from an empty deck loses the game", () => {
  const g = fixture(hero, hero, green, 0);
  prepare(g);
  play(g);
  g.clashToDamage();
  settle(g);
  expect(g.state.phase.name).toBe("complete");
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two" });
});

it("leaving and reentering play does not retain the old object's delayed watch", () => {
  const g = fixture();
  prepare(g, false, false, true);
  play(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.play(back, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
  g.playerOne.play(body);
  settle(g);
  g.playerOne.activate(g.playerOne.at(body, "clash"), 0, g.playerTwo.contender());
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("two casters' independent watches both trigger once on the same damage event", () => {
  const g = fixture();
  prepare(g);
  g.playerOne.play(vengeance, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(watch, g.playerOne.at(body, "clash"));
  settle(g);
  g.clashToDamage();
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.state.drawnThisTurn["player-two"]).toBe(1);
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
});
