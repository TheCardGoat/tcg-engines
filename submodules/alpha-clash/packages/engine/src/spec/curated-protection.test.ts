import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { hasKeyword } from "../index.ts";
import { Spec } from "../testing/index.ts";
const kick = getCard("ac-ac6-092"),
  sphere = getCard("ac-ac3-082"),
  white = getCard("ac-ac1-070"),
  red = getCard("ac-ac2-112");
const body = clashCard({
  id: "protection-body",
  name: "Attacker",
  colors: [],
  affiliation: "alpha",
  cost: { total: 0 },
  attack: 3,
  defense: 8,
  keywords: ["flight", "exclusive"],
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+0",
      statMod: { target: { type: "self" }, attack: 1 },
    },
  ],
});
const bystander = clashCard({
  ...body,
  id: "protection-bystander",
  name: "Bystander",
  affiliation: "alpha",
  abilities: [],
  keywords: [],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function kickGame(attacker = body, ready = true) {
  return Spec.fromFixture({
    definitions: [attacker, bystander],
    playerOne: { clash: [attacker, bystander], deck: [red, red] },
    playerTwo: { accessory: [{ card: kick, ready }], deck: [white, white] },
  });
}
it("Cleansing Whirlwind Kick suppresses effects and Flight, preserves Exclusive, and expires at turn end", () => {
  const g = kickGame();
  g.playerOne.attack(body, g.playerTwo.contender());
  expect(g.playerOne.atk(body)).toBe(4);
  g.playerTwo.activate(kick, 0, g.playerOne.at(body, "clash"));
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.playerTwo.ready(kick)).toBe(false);
  expect(saved.playerOne.atk(body)).toBe(3);
  expect(hasKeyword(saved.state, saved.playerOne.at(body, "clash").instanceId, "flight")).toBe(
    false,
  );
  expect(hasKeyword(saved.state, saved.playerOne.at(body, "clash").instanceId, "exclusive")).toBe(
    true,
  );
  saved.clashToDamage();
  saved.playerOne.endTurn();
  expect(saved.playerOne.atk(body)).toBe(4);
  expect(hasKeyword(saved.state, saved.playerOne.at(body, "clash").instanceId, "flight")).toBe(
    true,
  );
});
it.each(["bystander", "contender"])(
  "Cleansing Whirlwind Kick rejects a %s without engaging",
  (target) => {
    const g = kickGame();
    g.playerOne.attack(body, g.playerTwo.contender());
    const before = structuredClone(g.state);
    expect(
      g.playerTwo.activateFail(
        kick,
        0,
        target === "bystander" ? g.playerOne.at(bystander, "clash") : g.playerOne.contender(),
      ),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Cleansing Whirlwind Kick cannot target an opposing Safeguard attacker", () => {
  const safe = clashCard({
    ...body,
    id: "protection-safe",
    name: "Safe attacker",
    affiliation: "alpha",
    keywords: ["safeguard"],
  });
  const g = kickGame(safe);
  g.playerOne.attack(safe, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(g.playerTwo.activateFail(kick, 0, g.playerOne.at(safe, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Cleansing Whirlwind Kick cannot pay engagement twice", () => {
  const g = kickGame(body, false);
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(g.playerTwo.activateFail(kick, 0, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Cleansing Whirlwind Kick rejects a second Exclusive copy before payment", () => {
  const g = Spec.fromFixture({
    playerOne: { accessory: [kick], hand: [kick], resource: [white, white, white] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(kick)).toBeTruthy();
  expect(g.state).toEqual(before);
});
const ping = action({
  id: "protection-ping",
  name: "Damage",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
});
it("Sphere prevents subsequent damage without removing damage already marked, including after JSON restoration", () => {
  const g = Spec.fromFixture({
    definitions: [body, ping],
    playerOne: { hand: [ping, ping] },
    playerTwo: { clash: [body], hand: [sphere], resource: [white] },
  });
  const victim = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(ping, victim);
  settle(g);
  expect(victim.phaseDamage).toBe(3);
  g.playerOne.play(ping, victim);
  g.playerTwo.respond(sphere, victim);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);

  expect(saved.playerTwo.at(body, "clash").phaseDamage).toBe(3);
  expect(saved.playerTwo.dfn(body)).toBe(5);
});
it("Sphere requires a white resource and leaves the pending play unchanged on failed payment", () => {
  const g = Spec.fromFixture({
    definitions: [body, ping],
    playerOne: { hand: [ping] },
    playerTwo: { clash: [body], hand: [sphere], resource: [red] },
  });
  g.playerOne.play(ping, g.playerTwo.at(body, "clash"));
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(sphere, g.playerTwo.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
