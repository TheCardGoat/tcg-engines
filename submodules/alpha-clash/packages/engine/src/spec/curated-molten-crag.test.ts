import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const crag = getCard("ac-ac4-004"),
  black = getCard("ac-ac4-008");
const body = clashCard({
  id: "crag-body",
  name: "Recovery body",
  affiliation: "alpha",
  colors: ["black"],
  cost: { total: 2 },
  attack: 2,
  defense: 3,
});
const filler = action({
  id: "crag-filler",
  name: "Discard fodder",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const copies = (n: number) => Array.from({ length: n }, () => filler);
function spell(effects: readonly AcEffect[]) {
  return action({ ...filler, id: "crag-discard", name: "Discard instruction", effects });
}
function settle(g: Spec) {
  for (let n = 0; n < 60 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId?: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    ...(optionId ? { optionId } : {}),
  });
  settle(g);
}
it("Molten Crag declares its existing recovery target before discarding, preserving the exact copy through JSON", () => {
  const g = Spec.fromFixture({
    definitions: [body, filler],
    playerOne: { hand: [crag, body, filler], oblivion: [body], resource: [black, black] },
  });
  const old = g.playerOne.at(body, "oblivion").instanceId,
    fresh = g.playerOne.at(body, "hand").instanceId;
  g.playerOne.play(crag);
  settle(g);
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    optional: true,
    triggerTarget: expect.any(Object),
    candidates: [old],
  });
  expect(g.state.cards[fresh].zone).toBe("hand");
  answer(g, old);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  expect(saved.state.pendingChoices[0]).toHaveProperty("discard");
  answer(saved, fresh);
  expect(saved.state.cards[fresh].zone).toBe("oblivion");
  expect(saved.state.cards[old].zone).toBe("hand");
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it.each([false, true])(
  "Molten Crag can omit recovery without recovering the newly discarded card (existing target: %s)",
  (existing) => {
    const g = Spec.fromFixture({
      definitions: [body],
      playerOne: { hand: [crag, body], oblivion: existing ? [body] : [], resource: [black, black] },
    });
    const fresh = g.playerOne.at(body, "hand").instanceId;
    g.playerOne.play(crag);
    settle(g);
    if (g.state.pendingChoices[0]?.kind === "target" && g.state.pendingChoices[0].triggerTarget)
      answer(g);
    expect(g.state.cards[fresh].zone).toBe("oblivion");
    expect(g.playerOne.handCount()).toBe(0);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it.each([false, true])(
  "Molten Crag rechecks ten cards after its Enter recovery (recover: %s)",
  (recover) => {
    const g = Spec.fromFixture({
      definitions: [body, filler],
      playerOne: { hand: [crag, filler], oblivion: [body, ...copies(8)], resource: [black, black] },
    });
    const old = g.playerOne.at(body, "oblivion").instanceId;
    const drawsBefore = g.state.moveLog.filter((l) => l.type === "effect.draw").length;
    g.playerOne.play(crag);
    settle(g);
    expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
    answer(g, recover ? old : undefined);
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.state.cards[old].zone).toBe(recover ? "hand" : "oblivion");
    expect(g.state.moveLog.filter((l) => l.type === "effect.draw")).toHaveLength(
      drawsBefore + (recover ? 0 : 1),
    );
  },
);
it.each(["friendly", "opponent", "any"] as const)(
  "Molten Crag draws once for each %s player's two-card batch, including a saved partial choice",
  (controller) => {
    const discard = spell([{ type: "discard", controller, amount: 2 }]);
    let g = Spec.fromFixture({
      definitions: [filler, discard],
      playerOne: { clashground: [crag], hand: [discard, ...copies(3)], oblivion: copies(8) },
      playerTwo: { hand: copies(3), oblivion: copies(8) },
    });
    const drawsBefore = g.state.moveLog.filter((l) => l.type === "effect.draw").length;
    g.playerOne.play(discard);
    settle(g);
    let choices = 0;
    while (g.state.pendingChoices[0]) {
      const c = g.state.pendingChoices[0];
      if (c.kind === "modal" && c.triggerOrder) {
        g.run({
          type: "resolveChoice",
          playerId: c.playerId,
          choiceId: c.id,
          orderedIds: c.triggerOrder.batch.map((t) => t.id),
        });
        settle(g);
        continue;
      }
      if (c.kind !== "target" || !c.discard) throw Error("Expected discard");
      answer(g, c.candidates[0]);
      if (++choices === 1) g = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    }
    expect(g.playerOne.handCount()).toBe(controller === "opponent" ? 3 : 2);
    expect(g.playerTwo.handCount()).toBe(controller === "friendly" ? 3 : 2);
    expect(g.state.moveLog.filter((l) => l.type === "effect.draw")).toHaveLength(
      drawsBefore + (controller === "any" ? 2 : 1),
    );
  },
);
it.each(["random", "hand", "selected", "separate"])(
  "Molten Crag counts %s discard instructions correctly",
  (mode) => {
    const effects: AcEffect[] =
      mode === "hand"
        ? [{ type: "discardHand", controller: "friendly" }]
        : mode === "selected"
          ? [
              {
                type: "selectCards",
                target: { type: "card", controller: "friendly", zones: ["hand"] },
                min: 2,
                max: 2,
                then: [{ type: "discardSelected" }],
              },
            ]
          : mode === "separate"
            ? [
                { type: "discard", controller: "friendly", amount: 1 },
                { type: "discard", controller: "friendly", amount: 1 },
              ]
            : [{ type: "discard", controller: "friendly", amount: 2, random: true }];
    const discard = spell(effects);
    const g = Spec.fromFixture({
      definitions: [filler, discard],
      playerOne: { clashground: [crag], hand: [discard, ...copies(2)], oblivion: copies(10) },
    });
    g.playerOne.play(discard);
    settle(g);
    for (let n = 0; n < 10 && g.state.pendingChoices.length; n++) {
      const c = g.state.pendingChoices[0];
      if (c.kind === "target") answer(g, c.candidates[0]);
      else if (c.kind === "modal" && c.triggerOrder)
        g.run({
          type: "resolveChoice",
          playerId: c.playerId,
          choiceId: c.id,
          orderedIds: c.triggerOrder.batch.map((t) => t.id),
        });
      else if (c.kind === "modal") answer(g, c.options[0].id);
      else throw Error(`Unexpected choice ${c.kind}`);
      settle(g);
    }
    expect(g.playerOne.handCount()).toBe(mode === "separate" ? 2 : 1);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("Molten Crag does not trigger below ten cards", () => {
  const discard = spell([{ type: "discard", controller: "opponent", amount: 1 }]);
  const g = Spec.fromFixture({
    definitions: [filler, discard],
    playerOne: { clashground: [crag], hand: [discard], oblivion: copies(12) },
    playerTwo: { hand: [filler], oblivion: copies(8) },
  });
  g.playerOne.play(discard);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Molten Crag draws once for a multi-card additional play cost", () => {
  const paid = { ...spell([]), additionalDiscard: 2 };
  const g = Spec.fromFixture({
    definitions: [filler, paid],
    playerOne: { clashground: [crag], hand: [paid, ...copies(2)], oblivion: copies(10) },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(paid, "hand").instanceId,
    discardCostIds: g.playerOne
      .instances(filler)
      .filter((c) => c.zone === "hand")
      .map((c) => c.instanceId),
  });
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
});
it("Molten Crag rejects an illegal Enter recovery declaration without consuming the choice", () => {
  const expensive = clashCard({
    ...body,
    affiliation: "alpha",
    id: "crag-expensive",
    name: "Too expensive",
    cost: { total: 4 },
  });
  const g = Spec.fromFixture({
    definitions: [body, filler, expensive],
    playerOne: {
      hand: [crag, body],
      oblivion: [body, expensive, filler],
      resource: [black, black],
    },
    playerTwo: { oblivion: [body] },
  });
  g.playerOne.play(crag);
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c).toMatchObject({
    kind: "target",
    candidates: [g.playerOne.at(body, "oblivion").instanceId],
  });
  for (const id of [
    g.playerOne.at(body, "hand").instanceId,
    g.playerOne.at(expensive, "oblivion").instanceId,
    g.playerOne.at(filler, "oblivion").instanceId,
    g.playerTwo.at(body, "oblivion").instanceId,
  ]) {
    const before = structuredClone(g.state);
    expect(
      g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("an earlier trigger invalidating Molten Crag's target cancels the whole discard-and-recover paragraph", () => {
  const observer = clashCard({
    ...body,
    affiliation: "alpha",
    id: "crag-exiler",
    name: "Exiler",
    abilities: [
      {
        kind: "triggered",
        text: "Banish recovery targets",
        trigger: { event: "enterPlay" },
        observer: { controller: "friendly", cardTypes: ["clashground"] },
        effects: [
          {
            type: "banish",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["oblivion"],
              exactNames: [body.name],
            },
          },
        ],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, filler, observer],
    playerOne: {
      clash: [observer],
      hand: [crag, filler],
      oblivion: [body],
      resource: [black, black],
    },
  });
  const id = g.playerOne.at(body, "oblivion").instanceId;
  g.playerOne.play(crag);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal" || !c.triggerOrder) throw Error("Expected Enter order");
  const first = c.triggerOrder.batch.find(
    (t) => t.sourceId === g.playerOne.at(observer, "clash").instanceId,
  )!;
  const second = c.triggerOrder.batch.find((t) => t.sourceId !== first.sourceId)!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [first.id, second.id],
  });
  expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("banished");
  expect(g.playerOne.zone(filler)).toBe("hand");
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("Molten Crag triggers from an activated discard-self cost", () => {
  const paid = clashCard({
    ...body,
    affiliation: "alpha",
    id: "crag-self-cost",
    name: "Discard self",
    abilities: [
      {
        kind: "activated",
        text: "Discard this card",
        activation: "hand",
        phase: "primary",
        cost: { kind: "discardSelf" },
        effects: [],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [paid, filler],
    playerOne: { clashground: [crag], hand: [paid], oblivion: copies(9) },
  });
  g.playerOne.activate(paid);
  settle(g);
  expect(g.playerOne.zone(paid)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.discardedThisTurn["player-one"]).toBe(1);
});
it.each([0, 1])(
  "Molten Crag draws only for an actual discard when a two-card instruction finds %s cards",
  (count) => {
    const discard = spell([{ type: "discard", controller: "opponent", amount: 2 }]);
    const g = Spec.fromFixture({
      definitions: [filler, discard],
      playerOne: { clashground: [crag], hand: [discard] },
      playerTwo: { hand: copies(count), oblivion: copies(10) },
    });
    g.playerOne.play(discard);
    settle(g);
    expect(g.playerTwo.handCount()).toBe(count);
    expect(g.state.discardedThisTurn["player-two"]).toBe(count);
  },
);
it("Molten Crag's queued draw survives its source leaving play", () => {
  const discard = spell([
    { type: "discard", controller: "friendly", amount: 1 },
    {
      type: "banish",
      target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"] },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [filler, discard],
    playerOne: { clashground: [crag], hand: [discard, filler], oblivion: copies(9) },
  });
  g.playerOne.play(discard);
  settle(g);
  expect(g.playerOne.zone(crag)).toBe("banished");
  expect(g.playerOne.handCount()).toBe(1);
});
it("Molten Crag still recovers its declared target with an empty hand and emits no discard trigger", () => {
  const g = Spec.fromFixture({
    definitions: [body, filler],
    playerOne: { hand: [crag], oblivion: [body, ...copies(10)], resource: [black, black] },
  });
  const id = g.playerOne.at(body, "oblivion").instanceId;
  g.playerOne.play(crag);
  settle(g);
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("hand");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it.each(["response", "clash-buff"] as const)(
  "Molten Crag groups the two discards of a %s cost into one trigger",
  (route) => {
    const paid = {
      ...action({
        ...filler,
        id: "crag-paid",
        name: "Paid action",
        subtype: route === "response" ? "quick" : "clash-buff",
        ...(route === "response" ? { counterTags: ["counter-play" as const] } : {}),
      }),
      additionalDiscard: 2,
    };
    const g = Spec.fromFixture({
      definitions: [body, filler, paid],
      playerOne: {
        clash: [body],
        clashground: [crag],
        hand: route === "response" ? [filler] : [paid, ...copies(2)],
        oblivion: copies(10),
      },
      playerTwo: { hand: route === "response" ? [paid, ...copies(2)] : [], oblivion: copies(10) },
    });
    const payer = route === "response" ? g.playerTwo : g.playerOne;
    if (route === "response") g.playerOne.play(filler);
    else {
      g.playerOne.attack(body, g.playerTwo.contender());
      g.playerTwo.pass();
      g.playerTwo.pass();
    }
    const command = {
      type: route === "response" ? ("respond" as const) : ("playCard" as const),
      playerId: payer.playerId,
      cardId: payer.at(paid, "hand").instanceId,
      discardCostIds: payer
        .instances(filler)
        .filter((c) => c.zone === "hand")
        .map((c) => c.instanceId),
    };
    g.run(command);
    settle(g);
    expect(payer.handCount()).toBe(1);
    expect(g.state.discardedThisTurn[payer.playerId]).toBe(2);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
