import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { getDefinition, initialAttack, initialDefense } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const darkness = getCard("ac-ac4-018");
const hero: AcContenderCard = {
  id: "initial-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 3,
  defense: 1,
};
const body: AcClashCard = {
  id: "initial-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 7,
  defense: 8,
  affiliation: "alpha",
};
const barrage: AcClashCard = {
  ...body,
  id: "initial-barrage",
  keywords: ["barrage"],
  keywordValues: { barrage: 1 },
};
const resource: AcActionCard = {
  id: "initial-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "initial-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const suppress: AcActionCard = {
  ...resource,
  id: "initial-suppress",
  effects: [
    {
      type: "suppressAbilities",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
    },
  ],
};
const buff: AcActionCard = {
  ...resource,
  id: "initial-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 1,
      defense: 2,
      duration: "endOfTurn",
    },
  ],
};
const initialDamage: AcClashCard = {
  ...body,
  id: "initial-dealer",
  abilities: [
    {
      kind: "activated",
      text: "Deal initial attack",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "opponent" },
          amount: { type: "sourceProperty", property: "initialAttack" },
          damageType: "non-clash",
        },
      ],
    },
  ],
};
const definitions = [hero, body, barrage, resource, bounce, suppress, buff, initialDamage];
function game(source = true) {
  return Spec.fromFixture({
    definitions,
    playerOne: {
      contender: hero,
      clash: [body, ...(source ? [darkness] : [])],
      hand: [darkness, bounce, suppress, buff],
      resource: [resource, resource, resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: { contender: hero, clash: [body], deck: [resource, resource] },
  });
}
it("Darkness changes both players' other Clash initial stats while preserving its own and Contenders", () => {
  const g = game();
  for (const p of [g.playerOne, g.playerTwo]) {
    const b = p.at(body, "clash");
    expect(initialAttack(g.state, b.instanceId)).toBe(2);
    expect(initialDefense(g.state, b.instanceId)).toBe(2);
    expect(p.atk(b)).toBe(2);
    expect(p.dfn(b)).toBe(2);
    expect(p.atk(p.contender())).toBe(3);
    expect(p.dfn(p.contender())).toBe(1);
  }
  expect(g.playerOne.atk(g.playerOne.at(darkness, "clash"))).toBe(2);
  expect(g.playerOne.dfn(g.playerOne.at(darkness, "clash"))).toBe(3);
});
it("Initial setting preserves printed metadata", () => {
  const g = game();
  const def = getDefinition(g.state, g.playerOne.at(body, "clash").instanceId);
  expect(def).toEqual(body);
});
it("A Darkness card in hand has no static effect", () => {
  const g = game(false);
  const b = g.playerOne.at(body, "clash");
  expect(initialAttack(g.state, b.instanceId)).toBe(7);
  expect(g.playerOne.dfn(b)).toBe(8);
});
it("Entering Darkness applies the setting to existing Clash", () => {
  const g = game(false);
  g.playerOne.playAndResolve(darkness);
  const b = g.playerTwo.at(body, "clash");
  expect(g.playerTwo.atk(b)).toBe(2);
  expect(g.playerTwo.dfn(b)).toBe(2);
});
it("Later entrants receive the current initial setting", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, clash: [darkness], hand: [body] },
    playerTwo: { contender: hero },
  });
  g.playerOne.playAndResolve(body);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(2);
});
it("Leaving Darkness restores the printed base and keeps independent temporary mods", () => {
  const g = game();
  const b = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(buff, b);
  expect(g.playerOne.atk(b)).toBe(3);
  expect(g.playerOne.dfn(b)).toBe(4);
  g.playerOne.playAndResolve(bounce, g.playerOne.at(darkness, "clash"));
  expect(g.playerOne.atk(b)).toBe(8);
  expect(g.playerOne.dfn(b)).toBe(10);
});
it("Continuing static buffs apply after the initial setting", () => {
  const park = getCard("ac-ac1-049");
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, clash: [darkness, body], clashground: [park] },
    playerTwo: { contender: hero, clash: [body] },
  });
  for (const p of [g.playerOne, g.playerTwo]) {
    const b = p.at(body, "clash");
    expect(initialDefense(g.state, b.instanceId)).toBe(2);
    expect(p.dfn(b)).toBe(4);
  }
});
it("Barrage uses the new initial attack instead of printed attack", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, clash: [darkness, barrage] },
    playerTwo: { contender: hero, clash: [body] },
  });
  g.playerOne.attack(barrage, g.playerTwo.contender(), "pending");
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "division") throw new Error("Missing Barrage division");
  expect(c.total).toBe(2);
  g.resolveDivision({});
});
it("Initial-attack effect amounts use the new base even with an attack buff", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, clash: [darkness, initialDamage], hand: [buff] },
    playerTwo: { contender: hero },
  });
  const b = g.playerOne.at(initialDamage, "clash");
  g.playerOne.playAndResolve(buff, b);
  g.playerOne.activate(b, 0);
  expect(g.playerTwo.health()).toBe(29);
});
it("Copied matches retain the same initial setting", () => {
  const g = game();
  const copy = Spec.fromState(structuredClone(g.state));
  const b = g.playerOne.at(body, "clash");
  expect(initialAttack(copy.state, b.instanceId)).toBe(2);
  g.playerOne.playAndResolve(bounce, g.playerOne.at(darkness, "clash"));
  copy.playerOne.playAndResolve(bounce, copy.playerOne.at(darkness, "clash"));
  expect(copy.state).toEqual(g.state);
});
it("Suppression temporarily disables the initial setting and it returns next turn", () => {
  const g = game();
  const source = g.playerOne.at(darkness, "clash"),
    b = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(suppress, source);
  expect(g.playerOne.atk(b)).toBe(7);
  expect(g.playerOne.dfn(b)).toBe(8);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(b)).toBe(2);
  expect(g.playerOne.dfn(b)).toBe(2);
});
it("An initial-attack obstruction restriction uses the modified base", () => {
  const guarded: AcClashCard = {
    ...body,
    id: "initial-guarded",
    abilities: [
      {
        kind: "static",
        text: "Cannot be obstructed by initial attack 2 or less",
        obstructionGuard: { target: { type: "self" }, attackerAttackAtMost: 2 },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, guarded],
    playerOne: { contender: hero, clash: [darkness, guarded] },
    playerTwo: { contender: hero, clash: [body] },
  });
  g.playerOne.attack(guarded, g.playerTwo.contender());
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.playerTwo.obstructFail([g.playerTwo.at(body, "clash")])).toContain("obstruct");
});
it("Radiant Agent compares obstructors against the new initial attack", () => {
  const radiant = getCard("ac-ac4-074");
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, clash: [darkness, radiant] },
    playerTwo: { contender: hero, clash: [body] },
  });
  g.playerOne.attack(radiant, g.playerTwo.contender());
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.playerTwo.obstruct([g.playerTwo.at(body, "clash")]);
  expect(g.state.clash?.obstructors).toContain(g.playerTwo.at(body, "clash").instanceId);
});

const returnDark: AcActionCard["effects"][number] = {
  type: "returnToHand",
  target: {
    type: "card",
    controller: "friendly",
    cardTypes: ["clash"],
    zones: ["clash"],
    nameIncludes: "Darkness Overwhelming",
  },
};
const leaves: AcClashCard = {
  ...body,
  id: "initial-leaves",
  abilities: [
    {
      kind: "triggered",
      text: "Optional leave damage from initial attack",
      trigger: { event: "leavesPlay" },
      optional: true,
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Damage",
              effects: [
                returnDark,
                {
                  type: "dealDamage",
                  target: { type: "contender", controller: "opponent" },
                  amount: { type: "sourceProperty", property: "initialAttack" },
                  damageType: "non-clash",
                },
              ],
            },
            { label: "Decline", effects: [] },
          ],
        },
      ],
    },
  ],
};
const watcher: AcClashCard = {
  ...body,
  id: "initial-watcher",
  abilities: [
    {
      kind: "triggered",
      text: "Optional initial attack of defeated Clash",
      trigger: { event: "defeated" },
      observer: { cardTypes: ["clash"], controller: "friendly" },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "opponent" },
          amount: { type: "eventCardProperty", property: "initialAttack" },
          damageType: "non-clash",
        },
      ],
    },
  ],
};
const kill: AcActionCard = {
  ...resource,
  id: "initial-kill",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      amount: 10,
      damageType: "non-clash",
    },
  ],
};
function answerInitial(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing initial-property choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function damageMode(g: Spec) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing damage mode");
  const mode = c.options.find((o) => o.label === "Damage");
  if (!mode) throw new Error("Missing damage mode");
  answerInitial(g, mode.id);
}
it("A leaves-play source uses its initial attack from before the move through optional and modal choices", () => {
  const g = Spec.fromFixture({
    definitions: [...definitions, leaves],
    playerOne: { contender: hero, clash: [darkness, leaves], hand: [bounce] },
    playerTwo: { contender: hero },
  });
  const source = g.playerOne.at(leaves, "clash");
  g.playerOne.playAndResolve(bounce, source);
  expect(source.zone).toBe("hand");
  damageMode(g);
  answerInitial(g, "yes");
  expect(g.playerOne.zone(darkness)).toBe("hand");
  expect(g.playerTwo.health()).toBe(29);
});
it("A defeated event card retains its initial attack after it enters Oblivion", () => {
  const g = Spec.fromFixture({
    definitions: [...definitions, watcher, kill],
    playerOne: { contender: hero, clash: [darkness, watcher, body], hand: [kill] },
    playerTwo: { contender: hero },
  });
  const victim = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(kill, victim);
  expect(victim.zone).toBe("oblivion");
  answerInitial(g, "yes");
  expect(g.playerTwo.health()).toBe(29);
});
it("Copied leaves-play choices retain the same initial-attack snapshot", () => {
  const g = Spec.fromFixture({
    definitions: [...definitions, leaves],
    playerOne: { contender: hero, clash: [darkness, leaves], hand: [bounce] },
    playerTwo: { contender: hero },
  });
  g.playerOne.playAndResolve(bounce, g.playerOne.at(leaves, "clash"));
  const copy = Spec.fromState(structuredClone(g.state));
  for (const match of [g, copy]) {
    damageMode(match);
    answerInitial(match, "yes");
    expect(match.playerTwo.health()).toBe(29);
  }
  expect(copy.state).toEqual(g.state);
});
it("A triggered source still in play reads its live initial attack after the setting leaves", () => {
  const engaged: AcClashCard = {
    ...body,
    id: "initial-engaged",
    abilities: [
      {
        kind: "activated",
        text: "Engage",
        cost: { kind: "engage", target: { type: "self" } },
        effects: [],
      },
      {
        kind: "triggered",
        text: "Read live initial attack",
        trigger: { event: "becomesEngaged" },
        effects: [
          returnDark,
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: { type: "sourceProperty", property: "initialAttack" },
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, engaged],
    playerOne: { contender: hero, clash: [darkness, engaged] },
    playerTwo: { contender: hero },
  });
  g.playerOne.activate(engaged, 0);
  expect(g.playerOne.zone(darkness)).toBe("hand");
  expect(g.playerTwo.health()).toBe(24);
});
it("An activated source can return itself and read its last known initial attack", () => {
  const returning: AcClashCard = {
    ...body,
    id: "initial-activated-return",
    abilities: [
      {
        kind: "activated",
        text: "Return and deal initial attack",
        effects: [
          { type: "returnToHand", target: { type: "self" } },
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: { type: "sourceProperty", property: "initialAttack" },
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, returning],
    playerOne: { contender: hero, clash: [darkness, returning] },
    playerTwo: { contender: hero },
  });
  g.playerOne.activate(returning, 0);
  expect(g.playerOne.zone(returning)).toBe("hand");
  expect(g.playerTwo.health()).toBe(29);
});
it("An initial attack bound before sending a card survives the zone move", () => {
  const send: AcActionCard = {
    ...resource,
    id: "initial-bound-send",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["clash"], chosen: true },
        bind: "victim",
      },
      {
        type: "dealDamage",
        target: { type: "contender", controller: "opponent" },
        amount: { type: "boundProperty", binding: "victim", property: "initialAttack" },
        damageType: "non-clash",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, send],
    playerOne: { contender: hero, clash: [darkness, body], hand: [send] },
    playerTwo: { contender: hero },
  });
  const b = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(send, b);
  expect(b.zone).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(29);
});
it("A return snapshot uses the initial value at the move after an earlier setting disappears", () => {
  const returning: AcClashCard = {
    ...body,
    id: "initial-late-return",
    abilities: [
      {
        kind: "activated",
        text: "Remove setting then return and deal initial",
        effects: [
          returnDark,
          { type: "returnToHand", target: { type: "self" } },
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: { type: "sourceProperty", property: "initialAttack" },
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, returning],
    playerOne: { contender: hero, clash: [darkness, returning] },
    playerTwo: { contender: hero },
  });
  g.playerOne.activate(returning, 0);
  expect(g.playerOne.zone(returning)).toBe("hand");
  expect(g.playerTwo.health()).toBe(24);
});
it("A new hand activation reads the hand object's initial attack instead of an old leave snapshot", () => {
  const returning: AcClashCard = {
    ...body,
    id: "initial-hand-activation",
    abilities: [
      {
        kind: "activated",
        text: "Return self",
        effects: [{ type: "returnToHand", target: { type: "self" } }],
      },
      {
        kind: "activated",
        text: "Hand initial damage",
        activation: "hand",
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: { type: "sourceProperty", property: "initialAttack" },
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, returning],
    playerOne: { contender: hero, clash: [darkness, returning] },
    playerTwo: { contender: hero },
  });
  g.playerOne.activate(returning, 0);
  g.playerOne.activate(returning, 1);
  expect(g.playerTwo.health()).toBe(24);
});
