import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const poleax = getCard("ac-ac5-083");
const white: AcActionCard = {
  id: "poleax-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...white, id: "poleax-red", name: "Red", colors: ["red"] };
const attacker: AcClashCard = {
  id: "poleax-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 0 },
  attack: 5,
  defense: 3,
};
const defender: AcClashCard = {
  ...attacker,
  id: "poleax-defender",
  name: "Defender",
  attack: 3,
  defense: 5,
};
const safe: AcClashCard = { ...attacker, id: "poleax-safe", name: "Safe", keywords: ["safeguard"] };
const target = { type: "card", zones: ["clash", "accessory"], chosen: true } as const;
const bounce: AcActionCard = {
  ...white,
  id: "poleax-bounce",
  subtype: "quick",
  counterTags: ["counter-play", "counter-attack"],
  effects: [{ type: "returnToHand", target }],
};
const detach: AcActionCard = {
  ...bounce,
  id: "poleax-detach",
  effects: [{ type: "detach", target }],
};
const guard: AcActionCard = {
  ...bounce,
  id: "poleax-guard",
  effects: [{ type: "preventSendingToOblivion", target, duration: "endOfTurn" }],
};
const suppress: AcActionCard = {
  ...bounce,
  id: "poleax-suppress",
  effects: [{ type: "suppressAbilities", target }],
};
const negate: AcActionCard = { ...bounce, id: "poleax-negate", effects: [{ type: "negate" }] };
function fixture(attach = true, resources: readonly AcActionCard[] = [white, white]) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [white, red, attacker, defender, safe, bounce, detach, guard, suppress, negate],
    playerOne: {
      clash: [attacker, safe],
      hand: [white, bounce, detach, guard, suppress, negate],
      deck: [white, white, white],
    },
    playerTwo: {
      clash: [defender],
      accessory: [poleax],
      resource: resources,
      hand: [white],
      deck: [white, white, white],
    },
  });
  if (attach) g.playerTwo.attach(poleax, g.playerTwo.at(defender, "clash"));
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, activate = true, enemy = false) {
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
  if (activate)
    g.playerTwo.activate(
      poleax,
      1,
      enemy ? g.playerOne.at(attacker, "clash") : g.playerTwo.at(defender, "clash"),
    );
}
function choose(g: Spec, id = "yes") {
  const c = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function speedy(g: Spec, enemy = false) {
  return effectiveKeywords(
    g.state,
    enemy
      ? g.playerOne.at(attacker, "clash").instanceId
      : g.playerTwo.at(defender, "clash").instanceId,
  ).includes("superspeed");
}
it("is a one-white Weapon with a two-white attach cost, not a Trap", () => {
  expect(poleax.cardType).toBe("accessory");
  if (poleax.cardType !== "accessory") throw new Error("Expected Accessory");
  expect(poleax.subtype).toBe("weapon");
  expect(poleax.cost).toEqual({ total: 1, pips: { white: 1 } });
  expect(poleax.attachCost).toEqual({ white: 2 });
});
it("its public attachment grants only the host one attack and costs two white", () => {
  const g = fixture();
  expect(g.playerTwo.atk(g.playerTwo.at(defender, "clash"))).toBe(4);
  expect(g.playerTwo.dfn(g.playerTwo.at(defender, "clash"))).toBe(5);
  expect(
    Object.values(g.state.cards)
      .filter((c) => c.controller === "player-two" && c.zone === "resource")
      .every((c) => !c.ready),
  ).toBe(true);
});
it("unattached Weapon grants no bonus and cannot activate", () => {
  const g = fixture(false);
  expect(g.playerTwo.atk(g.playerTwo.at(defender, "clash"))).toBe(3);
  start(g, false);
  expect(g.playerTwo.activateFail(poleax, 1, g.playerTwo.at(defender, "clash"))).toContain(
    "condition",
  );
});
it("cannot attach to a Contender", () => {
  const g = fixture(false);
  expect(g.playerTwo.attachFail(poleax, g.playerTwo.contender())).toBeTruthy();
});
for (const resources of [[white], [white, red]])
  it("rejects insufficient total or white attach payment", () => {
    const g = fixture(false, resources);
    expect(g.playerTwo.attachFail(poleax, g.playerTwo.at(defender, "clash"))).toBeTruthy();
    expect(g.playerTwo.at(poleax, "accessory").attachedTo).toBeUndefined();
  });
it("the Counter requires an attack window even while attached", () => {
  const g = fixture();
  expect(g.playerTwo.activateFail(poleax, 1, g.playerTwo.at(defender, "clash"))).toContain(
    "matching response",
  );
});
it("accepting sends the Weapon itself, removes its host bonus, and grants Superspeed without engaging resources", () => {
  const g = fixture();
  start(g);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(1);
  choose(g);
  expect(g.playerTwo.at(poleax, "oblivion")).toBeDefined();
  expect(g.playerTwo.atk(g.playerTwo.at(defender, "clash"))).toBe(3);
  expect(speedy(g)).toBe(true);
  expect(g.zone(g.playerTwo.at(defender, "clash"))).toBe("clash");
});
it("declining retains the Weapon and its bonus and grants no keyword", () => {
  const g = fixture();
  start(g);
  settle(g);
  choose(g, "no");
  expect(g.playerTwo.at(poleax, "clash").attachedTo).toBe(
    g.playerTwo.at(defender, "clash").instanceId,
  );
  expect(speedy(g)).toBe(false);
  expect(g.playerTwo.atk(g.playerTwo.at(defender, "clash"))).toBe(4);
});
it("can target an opposing Clash card", () => {
  const g = fixture();
  start(g, true, true);
  settle(g);
  choose(g);
  expect(speedy(g, true)).toBe(true);
});
it("requires a target and rejects a Contender or opposing Safeguard", () => {
  const g = fixture();
  start(g, false);
  expect(g.playerTwo.activateFail(poleax, 1)).toContain("not legal");
  expect(g.playerTwo.activateFail(poleax, 1, g.playerOne.contender())).toContain("not legal");
  expect(g.playerTwo.activateFail(poleax, 1, g.playerOne.at(safe, "clash"))).toContain("not legal");
});
it("a detached source before resolution offers no optional send or keyword", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(detach, g.playerTwo.at(poleax, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(poleax, "accessory")).toBeDefined();
  expect(speedy(g)).toBe(false);
});
it("a bounced source before resolution grants no keyword", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(bounce, g.playerTwo.at(poleax, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(poleax, "hand")).toBeDefined();
  expect(speedy(g)).toBe(false);
});
it("a lost declared target leaves the attached source intact", () => {
  const g = fixture();
  start(g, true, true);
  g.playerOne.respond(bounce, g.playerOne.at(attacker, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(poleax, "clash").attachedTo).toBeDefined();
  expect(g.playerOne.at(attacker, "hand")).toBeDefined();
});
it("cannot-send protection makes the optional send fail and prevents the keyword", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(guard, g.playerTwo.at(poleax, "clash"));
  settle(g);
  choose(g);
  expect(g.playerTwo.at(poleax, "clash").attachedTo).toBeDefined();
  expect(speedy(g)).toBe(false);
});
it("negating the activation leaves the Weapon attached and grants nothing", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(poleax, "clash").attachedTo).toBeDefined();
  expect(speedy(g)).toBe(false);
});
it("saved optional choice preserves the source and target", () => {
  const g = fixture();
  start(g);
  settle(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  choose(resumed);
  expect(resumed.playerTwo.at(poleax, "oblivion")).toBeDefined();
  expect(speedy(resumed)).toBe(true);
});
it("the granted Superspeed lets the obstructor defeat the attacker before its damage", () => {
  const g = fixture();
  start(g);
  settle(g);
  choose(g);
  g.playerTwo.obstruct([g.playerTwo.at(defender, "clash")]);
  g.clashToDamage();
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(defender, "clash")).toBeDefined();
  expect(speedy(g)).toBe(true);
  g.playerOne.endTurn();
  expect(speedy(g)).toBe(false);
});

it("cannot answer a Counter-Play window with the Counter-Attack ability", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.play(white);
  expect(g.playerTwo.activateFail(poleax, 1, g.playerTwo.at(defender, "clash"))).toContain(
    "cannot answer",
  );
});
it("suppressing the source after activation does not cancel the ability already in Standby", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(suppress, g.playerTwo.at(poleax, "clash"));
  settle(g);
  expect(g.playerTwo.atk(g.playerTwo.at(defender, "clash"))).toBe(3);
  choose(g);
  expect(g.playerTwo.at(poleax, "oblivion")).toBeDefined();
  expect(speedy(g)).toBe(true);
});
it("saved Standby resolves into the send choice and retains its declared target", () => {
  const g = fixture();
  start(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  choose(resumed);
  expect(resumed.playerTwo.at(poleax, "oblivion")).toBeDefined();
  expect(speedy(resumed)).toBe(true);
});
