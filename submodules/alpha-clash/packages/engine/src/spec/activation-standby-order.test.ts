import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const overseer = getCard("ac-ac4-008"),
  victim = getCard("ac-ac1-051");
const donor = clashCard({
  id: "activation-order-donor",
  name: "Send cost observer",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 4,
  abilities: [
    {
      kind: "triggered",
      text: "When sent, return target opposing Oblivion card to hand",
      trigger: { event: "sentToOblivion" },
      effects: [
        {
          type: "returnToHand",
          target: { type: "card", controller: "opponent", zones: ["oblivion"], chosen: true },
        },
      ],
    },
  ],
});
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("Overseer waits in Standby while its send-cost trigger declares and resolves, including through JSON", () => {
  const g = Spec.fromFixture({
    definitions: [donor],
    playerOne: { clash: [overseer, donor] },
    playerTwo: { oblivion: [victim] },
  });
  const id = g.playerTwo.at(victim, "oblivion").instanceId,
    sent = g.playerOne.at(donor, "clash").instanceId;
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(overseer, "clash").instanceId,
    abilityIndex: 0,
    targetId: id,
    sendCostCardIds: [sent],
  });
  expect(g.state.cards[sent].zone).toBe("oblivion");
  expect(g.state.cards[id].zone).toBe("oblivion");
  expect(g.state.standby).toHaveLength(1);
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    triggerTarget: expect.any(Object),
  });
  expect(g.state.responseWindow).toBeNull();
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  const before = structuredClone(saved.state);
  expect(saved.fail({ type: "endTurn", playerId: "player-one" })).toContain("pending choice");
  expect(saved.state).toEqual(before);
  answer(saved, id);
  expect(saved.state.cards[id].zone).toBe("hand");
  expect(saved.state.standby).toHaveLength(0);
  expect(saved.state.pendingChoices).toHaveLength(0);
  expect(saved.state.moveLog.some((e) => e.type === "effect.banish")).toBe(false);
});
const body = clashCard({
  id: "activation-order-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
});
const caster = clashCard({
  ...body,
  id: "activation-order-caster",
  name: "Caster",
  affiliation: "alpha",
  abilities: [
    {
      kind: "activated",
      text: "Engage: buff then damage",
      phase: "primary",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", zones: ["clash"], chosen: true },
          attack: 3,
          defense: 0,
          duration: "endOfTurn",
        },
        {
          type: "dealDamage",
          damageType: "non-clash",
          target: { type: "card", zones: ["clash"], chosen: true },
          amount: "x",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Draw on engagement",
      trigger: { event: "becomesEngaged" },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
it.each(["yes", "no"])(
  "deferred activations retain distinct targets and X after the engagement trigger is answered %s",
  (choice) => {
    const g = Spec.fromFixture({
      definitions: [body, caster],
      playerOne: { clash: [caster, body], deck: [victim] },
      playerTwo: { clash: [body] },
    });
    const first = g.playerOne.at(body, "clash").instanceId,
      second = g.playerTwo.at(body, "clash").instanceId;
    g.run({
      type: "activateAbility",
      playerId: "player-one",
      cardId: g.playerOne.at(caster, "clash").instanceId,
      abilityIndex: 0,
      targetId: first,
      targetIds: [second],
      xValue: 4,
    });
    expect(g.playerOne.ready(caster)).toBe(false);
    expect(g.playerOne.atk(body)).toBe(2);
    expect(g.state.cards[second].phaseDamage).toBe(0);
    expect(g.state.standby).toHaveLength(1);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, choice);
    expect(saved.playerOne.atk(body)).toBe(5);
    expect(saved.playerTwo.atk(body)).toBe(2);
    expect(saved.state.cards[second].phaseDamage).toBe(4);
    expect(saved.state.cards[first].phaseDamage).toBe(0);
    expect(saved.playerOne.handCount()).toBe(choice === "yes" ? 1 : 0);
    expect(saved.state.standby).toHaveLength(0);
    expect(saved.state.responseWindow).toBeNull();
  },
);
it("the paid ability still resolves after its source leaves during a cost trigger", () => {
  const source = clashCard({
    ...body,
    id: "activation-order-leaving",
    name: "Leaving source",
    affiliation: "alpha",
    abilities: [
      {
        kind: "activated",
        text: "Engage: buff target",
        phase: "primary",
        cost: { kind: "engage", target: { type: "self" } },
        effects: [
          {
            type: "modifyStats",
            target: { type: "card", zones: ["clash"], chosen: true },
            attack: 3,
            defense: 0,
            duration: "endOfTurn",
          },
        ],
      },
      {
        kind: "triggered",
        text: "Banish this when engaged",
        trigger: { event: "becomesEngaged" },
        effects: [{ type: "banish", target: { type: "self" } }],
      },
    ],
  });
  const g = Spec.fromFixture({ definitions: [body, source], playerOne: { clash: [source, body] } });
  g.playerOne.activate(source, 0, g.playerOne.at(body, "clash"));
  expect(g.playerOne.zone(source)).toBe("banished");
  expect(g.playerOne.atk(body)).toBe(5);
  expect(g.state.standby).toHaveLength(0);
});
it("a cost-trigger choice and the ability's later optional effect remain separate through saves", () => {
  const source = clashCard({
    ...body,
    id: "activation-order-options",
    name: "Optional source",
    affiliation: "alpha",
    abilities: [
      {
        kind: "activated",
        text: "Engage: optionally heal",
        phase: "primary",
        cost: { kind: "engage", target: { type: "self" } },
        effects: [
          {
            type: "optional",
            prompt: "Heal from ability?",
            effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
          },
        ],
      },
      {
        kind: "triggered",
        text: "Draw on engagement",
        trigger: { event: "becomesEngaged" },
        optional: true,
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [source],
    playerOne: { clash: [source], health: 10, deck: [victim] },
  });
  g.playerOne.activate(source);
  expect(g.state.pendingChoices[0].prompt).not.toBe("Heal from ability?");
  answer(g, "yes");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.health()).toBe(10);
  expect(g.state.pendingChoices[0].prompt).toBe("Heal from ability?");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, "yes");
  expect(saved.playerOne.health()).toBe(12);
  expect(saved.state.standby).toHaveLength(0);
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it("state-based defeat from a paid health cost ends the game before the ability can heal", () => {
  const source = clashCard({
    ...body,
    id: "activation-order-health",
    name: "Health source",
    affiliation: "alpha",
    abilities: [
      {
        kind: "activated",
        text: "Pay three health: gain five health",
        phase: "primary",
        cost: { kind: "health", amount: 3 },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
      },
    ],
  });
  const g = Spec.fromFixture({ definitions: [source], playerOne: { clash: [source], health: 3 } });
  g.playerOne.activate(source);
  expect(g.state.phase.name).toBe("complete");
  expect(g.playerOne.health()).toBe(0);
});
it("counter activations retain the response window and their declared X", () => {
  const incoming = action({
    id: "activation-order-incoming",
    name: "Incoming",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [],
  });
  const source = clashCard({
    ...body,
    id: "activation-order-counter",
    name: "Counter source",
    affiliation: "alpha",
    abilities: [
      {
        kind: "activated",
        text: "Counter - Play: engage and damage",
        counter: "play",
        cost: { kind: "engage", target: { type: "self" } },
        effects: [
          {
            type: "dealDamage",
            damageType: "non-clash",
            target: { type: "card", zones: ["clash"], chosen: true },
            amount: "x",
          },
        ],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [incoming, body, source],
    playerOne: { hand: [incoming], clash: [body] },
    playerTwo: { clash: [source] },
  });
  const target = g.playerOne.at(body, "clash");
  g.playerOne.play(incoming);
  g.run({
    type: "activateAbility",
    playerId: "player-two",
    cardId: g.playerTwo.at(source, "clash").instanceId,
    abilityIndex: 0,
    targetId: target.instanceId,
    xValue: 3,
  });
  expect(g.state.standby).toHaveLength(2);
  expect(g.state.responseWindow?.openFor).toBe("player-one");
  expect(target.phaseDamage).toBe(0);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.state.cards[target.instanceId].phaseDamage).toBe(3);
  expect(saved.playerOne.zone(incoming)).toBe("oblivion");
});
