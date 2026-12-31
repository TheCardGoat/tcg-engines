import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect, AcTriggerEvent } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const cao = getCard("ac-ac3-063"),
  iconic = getCard("ac-ac3-141"),
  tyrant = getCard("ac-ac1-p01"),
  dragon = getCard("ac-ac1-036");
const resource = action({
  id: "huntsman-resource",
  name: "Resource",
  colors: ["white", "green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const body = clashCard({
  id: "huntsman-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 5 },
  attack: 2,
  defense: 8,
});
const relic = accessory({
  id: "huntsman-relic",
  name: "Relic",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
});
const weapon = accessory({
  id: "huntsman-weapon",
  name: "Weapon",
  colors: [],
  cost: { total: 0 },
  subtype: "weapon",
  attachCost: {},
});
const resources = (n: number) => Array.from({ length: n }, () => resource);
function settle(g: Spec) {
  for (
    let n = 0;
    n < 50 &&
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length;
    n++
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function observer(event: AcTriggerEvent, effects: readonly AcEffect[]) {
  return clashCard({
    ...body,
    affiliation: "alpha",
    id: "huntsman-observer",
    name: "Observer",
    abilities: [
      {
        kind: "triggered",
        text: "Remove the target",
        trigger: { event },
        ...(event === "enterPlay" ? { observer: { controller: "friendly" as const } } : {}),
        effects,
      },
    ],
  });
}
function first(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw Error("Expected order");
  const t = c.triggerOrder.batch.find((t) => t.sourceId === id)!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [t.id, ...c.triggerOrder.batch.filter((x) => x.id !== t.id).map((x) => x.id)],
  });
  settle(g);
}
for (const card of [cao, iconic]) {
  it.each(["yes", "no"])(
    `${card.name} declares the exact Accessory before accepting or declining (%s)`,
    (accept) => {
      const g = Spec.fromFixture({
        definitions: [resource, relic],
        playerOne: { hand: [card], resource: resources(5), accessory: [relic] },
        playerTwo: { accessory: [relic, relic] },
      });
      const ids = g.playerTwo.instances(relic).map((c) => c.instanceId);
      g.playerOne.play(card);
      settle(g);
      expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
      const c = g.state.pendingChoices[0],
        before = structuredClone(g.state);
      expect(
        g.fail({
          type: "resolveChoice",
          playerId: c.playerId,
          choiceId: c.id,
          optionId: g.playerOne.at(relic, "accessory").instanceId,
        }),
      ).toBeTruthy();
      expect(g.state).toEqual(before);
      answer(g, ids[1]);
      const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
      expect(saved.state.pendingChoices[0]?.kind).toBe("option");
      answer(saved, accept);
      expect(saved.state.cards[ids[1]].zone).toBe(accept === "yes" ? "deck" : "accessory");
      expect(saved.state.cards[ids[0]].zone).toBe("accessory");
      if (accept === "yes") expect(saved.state.deckOrder["player-two"][0]).toBe(ids[1]);
    },
  );
  it(`${card.name} does not ready after an earlier end-step trigger removes its Weapon`, () => {
    const remover = observer("endOfTurn", [
      {
        type: "returnToHand",
        target: { type: "card", cardTypes: ["accessory"], zones: ["clash"] },
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [weapon, remover],
      playerOne: { clash: [{ card, ready: false }, remover], accessory: [weapon] },
    });
    g.playerOne.attach(weapon, g.playerOne.at(card, "clash"));
    g.playerOne.endTurn();
    settle(g);
    first(g, g.playerOne.at(remover, "clash").instanceId);
    expect(g.playerOne.zone(weapon)).toBe("hand");
    expect(g.playerOne.ready(card)).toBe(false);
  });
}
it("Cao Ling's removed declared Accessory cannot be replaced at resolution", () => {
  const remover = observer("enterPlay", [
    {
      type: "returnToHand",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        controller: "opponent",
        zones: ["accessory"],
      },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [resource, relic, remover],
    playerOne: { hand: [cao], clash: [remover], resource: resources(5) },
    playerTwo: { accessory: [relic] },
  });
  const id = g.playerTwo.at(relic, "accessory").instanceId;
  g.playerOne.play(cao);
  settle(g);
  first(g, g.playerOne.at(remover, "clash").instanceId);
  expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([cao, tyrant, dragon])(
  "$name cannot offer an impossible optional move of its protected target",
  (card) => {
    const guard = {
      kind: "static",
      text: "Cannot move",
      moveGuard: {
        target: { type: "self" },
        destinations: ["oblivion", "deck"],
        opponentsOnly: true,
      },
    } as const;
    const protectedCard =
      card === dragon
        ? clashCard({ ...body, affiliation: "alpha", id: "protected-body", abilities: [guard] })
        : accessory({
            id: relic.id,
            name: relic.name,
            colors: [],
            cost: { total: 0 },
            subtype: "relic",
            abilities: [guard],
          });
    const g = Spec.fromFixture({
      definitions: [resource, protectedCard, body],
      playerOne: { hand: [card], resource: resources(6), clash: [body] },
      playerTwo: card === dragon ? { clash: [protectedCard] } : { accessory: [protectedCard] },
    });
    g.playerOne.play(card);
    settle(g);
    expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
    answer(g, g.playerTwo.instances(protectedCard)[0].instanceId);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.atk(body)).toBe(2);
  },
);
it.each(["normal", "banish"])(
  "Magnate grants its bonus only for a successful send (%s)",
  (kind) => {
    const victim = accessory({
      id: relic.id,
      name: relic.name,
      colors: [],
      cost: { total: 0 },
      subtype: "relic",
      abilities:
        kind === "banish"
          ? [
              {
                kind: "static",
                text: "Banish on leave",
                banishOnLeave: { target: { type: "self" } },
              },
            ]
          : [],
    });
    const other = clashCard({
      ...body,
      affiliation: "harbinger",
      id: "tyrant-harbinger",
      name: "Harbinger",
    });
    const g = Spec.fromFixture({
      definitions: [resource, victim, body, other],
      playerOne: { hand: [tyrant], resource: resources(5), clash: [body, other] },
      playerTwo: { accessory: [victim], clash: [body] },
    });
    g.playerOne.play(tyrant);
    settle(g);
    answer(g, g.playerTwo.at(victim, "accessory").instanceId);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, "yes");
    expect(saved.playerTwo.zone(victim)).toBe(kind === "banish" ? "banished" : "oblivion");
    expect(saved.playerOne.atk(body)).toBe(kind === "normal" ? 3 : 2);
    expect(saved.playerOne.atk(other)).toBe(2);
    expect(saved.playerTwo.atk(body)).toBe(2);
    expect(saved.playerOne.atk(tyrant)).toBe(5);
    saved.playerOne.endTurn();
    settle(saved);
    expect(saved.playerOne.atk(body)).toBe(2);
  },
);
it("Magnate does not buff when declining or when no Accessory exists", () => {
  for (const targetExists of [true, false]) {
    const g = Spec.fromFixture({
      definitions: [resource, relic, body],
      playerOne: { hand: [tyrant], resource: resources(5), clash: [body] },
      playerTwo: { accessory: targetExists ? [relic] : [] },
    });
    g.playerOne.play(tyrant);
    settle(g);
    if (targetExists) {
      answer(g, g.playerTwo.at(relic, "accessory").instanceId);
      answer(g, "no");
      expect(g.playerTwo.zone(relic)).toBe("accessory");
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.atk(body)).toBe(2);
  }
});
it.each([dragon, getCard("ac-vip-003")])(
  "$name declares a duplicate target before its optional send, preserving JSON identity",
  (card) => {
    const g = Spec.fromFixture({
      definitions: [resource, body],
      playerOne: { hand: [card], resource: resources(6) },
      playerTwo: { clash: [body, body] },
    });
    const ids = g.playerTwo.instances(body).map((c) => c.instanceId);
    g.playerOne.play(card);
    settle(g);
    expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
    answer(g, ids[1]);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, "yes");
    expect(saved.state.cards[ids[1]].zone).toBe("oblivion");
    expect(saved.state.cards[ids[0]].zone).toBe("clash");
  },
);
it("Khagan may target itself and may decline sending", () => {
  for (const accept of ["yes", "no"]) {
    const g = Spec.fromFixture({
      definitions: [resource],
      playerOne: { hand: [dragon], resource: resources(6) },
    });
    g.playerOne.play(dragon);
    settle(g);
    answer(g, g.playerOne.at(dragon, "clash").instanceId);
    answer(g, accept);
    expect(g.playerOne.zone(dragon)).toBe(accept === "yes" ? "oblivion" : "clash");
  }
});
it.each([cao, tyrant, dragon])("$name rejects wrong-color payment atomically", (card) => {
  const blank = action({
    id: "huntsman-blank",
    name: "Blank",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [],
  });
  const g = Spec.fromFixture({
    definitions: [blank],
    playerOne: { hand: [card], resource: Array.from({ length: 6 }, () => blank) },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(card)).toBeTruthy();
  expect(g.state).toEqual(before);
});
for (const card of [tyrant, dragon])
  it.each(["flight", "interception"] as const)(
    `${card.name} requires Flight or Interception to obstruct (%s)`,
    (keyword) => {
      const blocker = clashCard({
        ...body,
        affiliation: "alpha",
        id: "huntsman-blocker",
        name: "Blocker",
        keywords: [keyword],
      });
      const g = Spec.fromFixture({
        definitions: [body, blocker],
        playerOne: { clash: [card] },
        playerTwo: { clash: [body, blocker] },
      });
      g.playerOne.attack(card, g.playerTwo.contender());
      settle(g);
      if (g.state.clash?.step === "counter") g.playerTwo.passRound();
      const before = structuredClone(g.state);
      expect(g.playerTwo.obstructFail([body])).toBeTruthy();
      expect(g.state).toEqual(before);
      g.playerTwo.obstruct([blocker]);
      expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(blocker, "clash").instanceId]);
    },
  );
it("Magnate's Exclusive rejects another copy atomically", () => {
  const g = Spec.fromFixture({
    definitions: [resource],
    playerOne: { clash: [tyrant], hand: [tyrant], resource: resources(5) },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(tyrant)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("Magnate only boosts Alpha allies already in play when the send resolves (AC1-P01)", () => {
  const late = clashCard({
    ...body,
    affiliation: "alpha",
    id: "tyrant-late",
    name: "Late ally",
    cost: { total: 0 },
  });
  const g = Spec.fromFixture({
    definitions: [resource, body, late, relic],
    playerOne: { clash: [body], accessory: [relic], hand: [tyrant, late], resource: resources(5) },
  });
  g.playerOne.play(tyrant);
  settle(g);
  answer(g, g.playerOne.at(relic, "accessory").instanceId);
  answer(g, "yes");
  g.playerOne.play(late);
  settle(g);
  expect(g.playerOne.atk(late)).toBe(2);
  expect(g.playerOne.atk(body)).toBe(3);
});
it("Cao Ling can return an attached opposing Weapon to its owner's deck", () => {
  const attach = action({
    id: "huntsman-attach",
    name: "Attach",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "attach",
        weapon: {
          type: "card",
          controller: "opponent",
          cardTypes: ["accessory"],
          zones: ["accessory"],
        },
        host: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [attach, weapon, body, resource],
    playerOne: { hand: [attach, cao], resource: resources(5) },
    playerTwo: { clash: [body], accessory: [weapon] },
  });
  g.playerOne.play(attach);
  settle(g);
  expect(g.playerTwo.at(weapon, "clash").attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
  g.playerOne.play(cao);
  settle(g);
  answer(g, g.playerTwo.at(weapon, "clash").instanceId);
  answer(g, "yes");
  expect(g.playerTwo.zone(weapon)).toBe("deck");
  expect(g.state.deckOrder["player-two"][0]).toBe(g.playerTwo.at(weapon, "deck").instanceId);
});
it("Cao Ling with no Weapon does not ready at end of turn", () => {
  const g = Spec.fromFixture({ playerOne: { clash: [{ card: cao, ready: false }] } });
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.ready(cao)).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([tyrant, dragon])(
  "$name's removed declared target does not offer a new target or a bonus",
  (card) => {
    const remover = observer("enterPlay", [
      {
        type: "returnToHand",
        target: { type: "card", controller: "opponent", zones: ["clash", "accessory"] },
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [resource, body, relic, remover],
      playerOne: { hand: [card], resource: resources(6), clash: [body, remover] },
      playerTwo: card === dragon ? { clash: [body] } : { accessory: [relic] },
    });
    const victim =
      card === dragon ? g.playerTwo.at(body, "clash") : g.playerTwo.at(relic, "accessory");
    g.playerOne.play(card);
    settle(g);
    first(g, g.playerOne.at(remover, "clash").instanceId);
    answer(g, victim.instanceId);
    expect(g.state.cards[victim.instanceId].zone).toBe("hand");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.atk(body)).toBe(2);
  },
);
