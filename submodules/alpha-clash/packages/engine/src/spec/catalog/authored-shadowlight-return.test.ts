import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const intervening = getCard("ac-ac4-071"),
  fighter = clashCard("ac-ac3-068"),
  equilibrium = getCard("ac-ac3-069");
if (fighter.cardType !== "clash") throw new Error("Expected Clash");
const hero: AcContenderCard = {
  id: "return-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "return-body",
  name: "Shadowlight Fixture",
  cardType: "clash",
  colors: [],
  attack: 3,
  defense: 20,
  cost: { total: 0 },
};
const other: AcClashCard = { ...body, id: "return-other", name: "Other" };
const resource: AcActionCard = {
  id: "return-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const damage: AcActionCard = {
  ...resource,
  id: "return-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "return-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const guarded: AcClashCard = {
  ...fighter,
  id: "return-guarded",
  abilities: [
    ...(fighter.abilities ?? []),
    {
      kind: "static",
      text: "Cannot return to hand",
      moveGuard: { target: { type: "self" }, destinations: ["hand"] },
    },
  ],
};
const replaced: AcClashCard = {
  ...fighter,
  id: "return-replaced",
  abilities: [
    ...(fighter.abilities ?? []),
    { kind: "static", text: "Banish on leave", banishOnLeave: { target: { type: "self" } } },
  ],
};
const defs = [hero, body, other, resource, damage, bounce, guarded, replaced];
function counterGame(engaged = false) {
  return Spec.fromFixture({
    definitions: defs,
    playerOne: {
      contender: hero,
      clash: [other],
      hand: [damage, damage],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [intervening, { card: intervening, ready: !engaged }, body, other],
      hand: [damage],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function option(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing options");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  answer(g, o.id);
}
it.each([false, true])(
  "Intervening can counter a play while already engaged=%s, returning only its own instance",
  (engaged) => {
    const g = counterGame(engaged);
    const sources = g.playerTwo.instances(intervening).filter((c) => c.zone === "clash");
    const selected = g.playerTwo.at(body, "clash");
    g.playerOne.play(damage, selected);
    g.playerTwo.activate(sources[1], 0, selected);
    settle(g);
    expect(sources[1].zone).toBe("hand");
    expect(sources[0].zone).toBe("clash");
    expect(selected.phaseDamage).toBe(0);
    g.playerOne.playAndResolve(damage, selected);
    expect(selected.phaseDamage).toBe(0);
  },
);
it("Intervening may target itself and the target leaves before protection applies", () => {
  const g = counterGame();
  const h = g.playerTwo.at(intervening, "clash");
  g.playerOne.play(damage, h);
  g.playerTwo.activate(h, 0, h);
  settle(g);
  expect(h.zone).toBe("hand");
  expect(h.temporaryMods).toHaveLength(0);
  expect(g.state.standby).toHaveLength(0);
});
it.each(["other", "opponent"])("Intervening cannot protect a %s target", (scope) => {
  const g = counterGame();
  const h = g.playerTwo.at(intervening, "clash");
  const good = g.playerTwo.at(body, "clash");
  g.playerOne.play(damage, good);
  const target = scope === "other" ? g.playerTwo.at(other, "clash") : g.playerOne.contender();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-two",
      cardId: h.instanceId,
      abilityIndex: 0,
      targetId: target.instanceId,
    }),
  ).toContain("target");
  expect(g.state).toEqual(before);
});
it("Intervening requires a Counter-Play window", () => {
  const g = counterGame();
  const h = g.playerTwo.at(intervening, "clash");
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-two",
      cardId: h.instanceId,
      abilityIndex: 0,
      targetId: g.playerTwo.at(body, "clash").instanceId,
    }),
  ).toContain("response window");
});
it("Intervening protection expires at turn end", () => {
  const g = counterGame();
  const h = g.playerTwo.at(intervening, "clash"),
    b = g.playerTwo.at(body, "clash");
  g.playerOne.play(damage, b);
  g.playerTwo.activate(h, 0, b);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.playAndResolve(damage, b);
  expect(b.phaseDamage).toBe(3);
});
it("Copied Intervening Standby activations resolve the same self-return and protection", () => {
  const g = counterGame();
  const h = g.playerTwo.at(intervening, "clash"),
    b = g.playerTwo.at(body, "clash");
  g.playerOne.play(damage, b);
  g.playerTwo.activate(h, 0, b);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(g);
  settle(copy);
  expect(copy.state).toEqual(g.state);
});
function fighterGame(source: AcClashCard = fighter) {
  return Spec.fromFixture({
    definitions: defs,
    playerOne: {
      contender: hero,
      clash: [fighter, source],
      hand: [fighter, body, other],
      deck: [resource, resource],
    },
    playerTwo: { contender: hero },
  });
}
function attack(g: Spec, source: AcClashCard = fighter) {
  const all = g.playerOne.instances(source).filter((c) => c.zone === "clash");
  const h = all[all.length - 1];
  g.playerOne.attack(h, g.playerTwo.contender());
  g.clashToDamage();
  return h;
}
it("Eclipsing Fighter returns the damaging instance, then the player chooses a different Shadowlight to enter engaged", () => {
  const g = fighterGame();
  const h = attack(g);
  answer(g, "yes");
  expect(h.zone).toBe("hand");
  const choices = g.state.pendingChoices[0];
  expect(choices?.kind).toBe("modal");
  option(g, body.name);
  expect(g.playerOne.at(body, "clash").ready).toBe(false);
  expect(g.playerOne.instances(fighter).filter((c) => c.zone === "clash")).toHaveLength(1);
  expect(g.playerOne.zone(other)).toBe("hand");
});
it("Eclipsing Fighter can decline the return", () => {
  const g = fighterGame();
  const h = attack(g);
  answer(g, "no");
  expect(h.zone).toBe("clash");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(body)).toBe("hand");
});
it("Eclipsing Fighter can fail to find a card in the hidden hand", () => {
  const g = fighterGame();
  const h = attack(g);
  answer(g, "yes");
  option(g, "Done");
  expect(h.zone).toBe("hand");
  expect(g.playerOne.zone(body)).toBe("hand");
});
it("Another Eclipsing Fighter and non-Shadowlight cards are not eligible entrants", () => {
  const g = fighterGame();
  attack(g);
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing entrant choice");
  expect(c.options.map((o) => o.label)).toEqual([body.name, "Done"]);
});
it.each([guarded, replaced])(
  "An unsuccessful return does not put a replacement Clash into play ($id)",
  (source) => {
    const g = fighterGame(source);
    const h = attack(g, source);
    answer(g, "yes");
    expect(h.zone).toBe(source === guarded ? "clash" : "banished");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(body)).toBe("hand");
  },
);
it("Copied Eclipsing Fighter entrant choices select the same card", () => {
  const g = fighterGame();
  attack(g);
  answer(g, "yes");
  const copy = Spec.fromState(structuredClone(g.state));
  option(g, body.name);
  option(copy, body.name);
  expect(copy.state).toEqual(g.state);
});
it("Finding Equilibrium counts once at Enter rather than updating after a Shadowlight leaves", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [equilibrium, bounce],
      resource: [resource, resource, resource],
      deck: [resource],
    },
    playerTwo: { contender: hero, clash: [other] },
  });
  const target = g.playerTwo.at(other, "clash");
  g.playerOne.playAndResolve(equilibrium, target);
  expect(g.playerTwo.atk(target)).toBe(1);
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  expect(g.playerTwo.atk(target)).toBe(1);
  g.playerOne.endTurn();
  expect(g.playerTwo.atk(target)).toBe(3);
});

function clashCard(id: string): AcClashCard {
  const card = getCard(id);
  if (card.cardType !== "clash") throw new Error("Expected Clash");
  return card;
}
it("Intervening protection does not prevent clash damage", () => {
  const g = counterGame();
  const h = g.playerTwo.at(intervening, "clash"),
    b = g.playerTwo.at(body, "clash");
  g.playerOne.play(damage, b);
  g.playerTwo.activate(h, 0, b);
  settle(g);
  g.playerOne.attack(g.playerOne.at(other, "clash"), g.playerTwo.contender());
  settle(g);
  g.playerTwo.obstruct([b]);
  g.clashToDamage();
  expect(
    g.state.moveLog.some(
      (entry) =>
        entry.type === "effect.damage" && entry.message === `${body.name} takes 3 clash damage.`,
    ),
  ).toBe(true);
});
