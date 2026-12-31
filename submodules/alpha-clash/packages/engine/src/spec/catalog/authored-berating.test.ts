import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const berating = getCard("ac-ac5-123");
const hero: AcContenderCard = {
  id: "berating-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 0,
  defense: 0,
};
const host: AcClashCard = {
  id: "berating-host",
  name: "Host",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 1,
};
const body: AcClashCard = { ...host, id: "berating-body", name: "Body", defense: 8 };
const enemy: AcClashCard = { ...body, id: "berating-enemy", name: "Enemy", attack: 2, defense: 3 };
const idle: AcClashCard = { ...body, id: "berating-idle", name: "Idle" };
const blue: AcActionCard = {
  id: "berating-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const chosen = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const send: AcActionCard = {
  ...blue,
  id: "berating-send",
  name: "Send",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const defeat: AcActionCard = {
  ...blue,
  id: "berating-defeat",
  name: "Defeat",
  effects: [{ type: "defeat", target: chosen }],
};
const quickDefeat: AcActionCard = {
  ...defeat,
  id: "berating-quick-defeat",
  name: "Quick Defeat",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const bounce: AcActionCard = {
  ...blue,
  id: "berating-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const reenter: AcActionCard = {
  ...bounce,
  id: "berating-reenter",
  name: "Reenter",
  effects: [
    { type: "returnToHand", target: chosen },
    {
      type: "tutor",
      controller: "any",
      target: { type: "card", zones: ["hand"], exactNames: ["Host"] },
      destination: "clash",
    },
  ],
};
const steal: AcActionCard = {
  ...bounce,
  id: "berating-steal",
  name: "Steal",
  effects: [{ type: "takeControl", target: chosen }],
};
const negate: AcActionCard = {
  ...bounce,
  id: "berating-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const buff: AcActionCard = { ...blue, id: "berating-buff", name: "Buff", subtype: "clash-buff" };
function fixture(actualHero = hero, actualEnemy = enemy, actualHost = host, attackHost = true) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      actualHero,
      actualHost,
      body,
      actualEnemy,
      idle,
      blue,
      send,
      defeat,
      quickDefeat,
      bounce,
      reenter,
      steal,
      negate,
      buff,
    ],
    playerOne: {
      contender: actualHero,
      clash: [actualHost, body, idle],
      hand: [berating, send, defeat, quickDefeat],
      resource: [],
      deck: [blue, blue],
    },
    playerTwo: {
      contender: actualHero,
      clash: [actualEnemy, idle],
      hand: [berating, buff, bounce, reenter, steal, negate],
      deck: [blue, blue],
    },
  });
  g.playerOne.attack(attackHost ? actualHost : body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([actualEnemy]);
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function grant(g: Spec, card = host) {
  g.playerOne.play(berating, g.playerOne.at(card, "clash"));
  settle(g);
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected triggered target declaration");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it("uses the printed zero-cost Clash Buff and red Contender restriction", () => {
  expect(berating).toMatchObject({ cardType: "action", subtype: "clash-buff", cost: { total: 0 } });
  expect(berating.text).toContain("Until end of turn");
});
it("grants an ability without changing stats or selecting its future target", () => {
  const g = fixture();
  grant(g);
  expect(g.playerOne.atk(host)).toBe(0);
  expect(g.playerOne.dfn(host)).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(berating, "oblivion")).toBeDefined();
  expect(g.playerOne.at(host, "clash").temporaryMods).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        expires: "endOfTurn",
        grantedAbility: expect.objectContaining({ trigger: { event: "defeated" } }),
      }),
    ]),
  );
});
it("triggers before the source moves to Oblivion and defeats the defending Clash with three damage", () => {
  const g = fixture();
  grant(g);
  g.clashToDamage();
  const c = g.state.pendingChoices[0];
  expect(c).toMatchObject({ kind: "target", playerId: "player-one" });
  expect(g.playerOne.at(host, "clash")).toBeDefined();
  const target = g.playerTwo.at(enemy, "clash").instanceId;
  choose(g, target);
  expect(g.playerOne.at(host, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(enemy, "oblivion")).toBeDefined();
  expect(g.state.moveLog.some((e) => e.type === "effect.damage" && e.message.includes("3"))).toBe(
    true,
  );
});
it("excludes idle Clashes and Contenders from the Defeat trigger's candidates", () => {
  const g = fixture();
  grant(g);
  g.clashToDamage();
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).toContain(g.playerTwo.at(enemy, "clash").instanceId);
  expect(c.candidates).not.toContain(g.playerOne.at(idle, "clash").instanceId);
  expect(c.candidates).not.toContain(g.playerTwo.at(idle, "clash").instanceId);
  expect(c.candidates).not.toContain(g.playerTwo.contender().instanceId);
});
it("allows the defender to grant its own Clash and damage the attacking Clash", () => {
  const fragile: AcClashCard = { ...enemy, attack: 0, defense: 1 };
  const attacker: AcClashCard = { ...host, attack: 2, defense: 3 };
  const g = fixture(hero, fragile, attacker);
  g.playerOne.passRound();
  g.playerTwo.play(berating, g.playerTwo.at(fragile, "clash"));
  settle(g);
  g.clashToDamage();
  choose(g, g.playerOne.at(attacker, "clash").instanceId);
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(fragile, "oblivion")).toBeDefined();
});
it("does not trigger when the buffed card wins and survives", () => {
  const strong: AcClashCard = { ...host, attack: 3, defense: 8 };
  const weak: AcClashCard = { ...enemy, attack: 0, defense: 1 };
  const g = fixture(hero, weak, strong);
  grant(g, strong);
  g.clashToDamage();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(strong, "clash")).toBeDefined();
  expect(g.playerTwo.at(weak, "oblivion")).toBeDefined();
});
it("does not grant to an opposing Clash or a Contender", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(berating, g.playerTwo.at(enemy, "clash"));
  expect(g.state).toEqual(before);
  g.playerOne.playFail(berating, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("rejects a non-red Contender before payment", () => {
  const wrong: AcContenderCard = { ...hero, colors: ["blue"] };
  const g = fixture(wrong);
  const before = structuredClone(g.state);
  g.playerOne.playFail(berating, g.playerOne.at(host, "clash"));
  expect(g.state).toEqual(before);
});
it.each(["gone", "new-object", "stolen", "negated"] as const)(
  "does not grant after the target is %s",
  (change) => {
    const g = fixture();
    g.playerOne.play(berating, g.playerOne.at(host, "clash"));
    g.playerTwo.respond(
      { gone: bounce, "new-object": reenter, stolen: steal, negated: negate }[change],
      g.playerOne.at(host, "clash"),
    );
    settle(g);
    expect(
      Object.values(g.state.cards).filter((c) => c.temporaryMods.some((m) => m.grantedAbility)),
    ).toHaveLength(0);
    expect(g.playerOne.at(berating, "oblivion")).toBeDefined();
  },
);
it("keeps the grant after the first Clash ends but expires it at turn end", () => {
  const safe: AcClashCard = { ...host, defense: 8 };
  const g = fixture(hero, enemy, safe);
  grant(g, safe);
  g.clashToDamage();
  expect(g.playerOne.at(safe, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(true);
  g.playerOne.endTurn();
  expect(g.playerOne.at(safe, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(false);
});
it("does not trigger when the card is sent to Oblivion", () => {
  const safe: AcClashCard = { ...host, defense: 8 };
  const g = fixture(hero, enemy, safe);
  grant(g, safe);
  g.clashToDamage();
  g.playerOne.play(send, g.playerOne.at(safe, "clash"));
  settle(g);
  expect(g.playerOne.at(safe, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.dfn(enemy)).toBe(3);
});
it("has no legal damage target when the granted card is defeated outside a Clash", () => {
  const safe: AcClashCard = { ...host, defense: 8 };
  const g = fixture(hero, enemy, safe);
  grant(g, safe);
  g.clashToDamage();
  g.playerOne.play(defeat, g.playerOne.at(safe, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(safe, "oblivion")).toBeDefined();
  expect(g.playerTwo.dfn(enemy)).toBe(3);
});
it("keeps the triggered declaration through saved combat state", () => {
  const g = fixture();
  grant(g);
  g.clashToDamage();
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, saved.playerTwo.at(enemy, "clash").instanceId);
  expect(saved.playerTwo.at(enemy, "oblivion")).toBeDefined();
  expect(saved.playerOne.at(host, "oblivion")).toBeDefined();
});
it("rejects an idle trigger target and wrong actor without mutation", () => {
  const g = fixture();
  grant(g);
  g.clashToDamage();
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.playerOne.at(idle, "clash").instanceId,
  });
  expect(g.state).toEqual(before);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: c.id,
    optionId: g.playerTwo.at(enemy, "clash").instanceId,
  });
  expect(g.state).toEqual(before);
});

it("treats the granted damage as non-clash damage subject to prevention", () => {
  const protectedEnemy: AcClashCard = {
    ...enemy,
    abilities: [
      {
        kind: "static",
        text: "Prevent non-clash damage.",
        preventDamage: { target: { type: "self" }, damageType: "non-clash" },
      },
    ],
  };
  const g = fixture(hero, protectedEnemy);
  grant(g);
  g.clashToDamage();
  choose(g, g.playerTwo.at(protectedEnemy, "clash").instanceId);
  expect(g.playerTwo.dfn(protectedEnemy)).toBe(3);
  expect(g.playerOne.at(host, "oblivion")).toBeDefined();
});
it("respects Safeguard and can target the dying attacker without retriggering", () => {
  const protectedEnemy: AcClashCard = { ...enemy, keywords: ["safeguard"] };
  const g = fixture(hero, protectedEnemy);
  grant(g);
  g.clashToDamage();
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).not.toContain(g.playerTwo.at(protectedEnemy, "clash").instanceId);
  choose(g, g.playerOne.at(host, "clash").instanceId);
  expect(g.playerOne.at(host, "oblivion")).toBeDefined();
  expect(g.playerTwo.dfn(protectedEnemy)).toBe(3);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("selects an attacking card when an idle granted Clash is defeated by an effect", () => {
  const g = fixture(hero, enemy, host, false);
  grant(g);
  g.playerTwo.play(buff);
  g.playerOne.respond(quickDefeat, g.playerOne.at(host, "clash"));
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).not.toContain(g.playerOne.at(host, "clash").instanceId);
  choose(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerOne.dfn(body)).toBe(5);
  expect(g.playerOne.at(host, "oblivion")).toBeDefined();
});

it("triggers in a second Clash during the same turn", () => {
  const g = fixture(hero, enemy, host, false);
  grant(g);
  g.clashToDamage();
  expect(g.playerOne.at(host, "clash").ready).toBe(true);
  g.playerOne.attack(host, g.playerTwo.at(enemy, "clash"));
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.clashToDamage();
  choose(g, g.playerTwo.at(enemy, "clash").instanceId);
  expect(g.playerOne.at(host, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(enemy, "oblivion")).toBeDefined();
});
