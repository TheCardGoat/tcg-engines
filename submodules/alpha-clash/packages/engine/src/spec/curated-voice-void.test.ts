import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const voice = getCard("ac-ac7-001"),
  black = getCard("ac-ac4-008"),
  shadow = getCard("ac-ac7-016");
const body = clashCard({
  id: "voice-body",
  name: "Other title",
  characterName: "The Absence",
  affiliation: "discarded",
  colors: ["black"],
  cost: { total: 4, pips: { black: 2 } },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "triggered",
      text: "Void: no health change",
      trigger: { event: "banished" },
      effects: [],
    },
  ],
});
const fake = clashCard({
  ...body,
  id: "voice-fake",
  name: "Absence in the title",
  characterName: "Krung",
  affiliation: "discarded",
});
const banish = action({
  id: "voice-banish",
  name: "Banish",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "banish",
      target: { type: "card", zones: ["oblivion"], controller: "friendly", chosen: true },
    },
  ],
});
function settle(g: Spec) {
  for (
    let n = 0;
    n < 50 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete";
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
it("Voice declares its Portal target using character identity before resolution", () => {
  const g = Spec.fromFixture({
    definitions: [body, fake],
    playerOne: { contender: voice, clash: [body, fake], resource: [black, black] },
  });
  g.playerOne.activatePortal();
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c).toHaveProperty("triggerTarget");
  if (c.kind !== "target") throw Error("Expected target");
  expect(c.candidates).toContain(g.playerOne.at(body, "clash").instanceId);
  expect(c.candidates).not.toContain(g.playerOne.at(fake, "clash").instanceId);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, g.playerOne.at(body, "clash").instanceId);
  expect(saved.playerOne.atk(body)).toBe(2);
  saved.playerOne.endTurn();
  answer(saved, "no");
  expect(saved.playerOne.atk(body)).toBe(1);
});
it("Voice rechecks the intervening Portal condition after an earlier start trigger closes it", () => {
  const closer = clashCard({
    ...fake,
    id: "voice-closer",
    name: "Closer",
    affiliation: "alpha",
    abilities: [
      {
        kind: "triggered",
        text: "Close Portal",
        trigger: { event: "startOfTurn", opponentTurn: true },
        effects: [{ type: "activatePortal" }],
      },
    ],
  });
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [closer, body],
    playerOne: { contender: voice, clash: [closer], deck: [body, black] },
  });
  const deck = g.state.deckOrder["player-one"].slice();
  g.playerOne.endTurn();
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw Error("Expected trigger order");
  const first = c.triggerOrder.batch.find(
    (t) => t.sourceId === g.playerOne.at(closer, "clash").instanceId,
  )!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [
      first.id,
      ...c.triggerOrder.batch.filter((t) => t.id !== first.id).map((t) => t.id),
    ],
  });
  g.resolveTriggerTargets();
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
});
it("Voice does not offer an impossible banish of a protected top card or corrupt deck order", () => {
  const ward = clashCard({
    ...fake,
    id: "voice-ward",
    name: "Ward",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "No deck banishment",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["deck"] },
          destinations: ["banished"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
      portalOpen: true,
      definitions: [body, ward],
      playerOne: { contender: voice, clash: [ward], deck: [body, black] },
    }),
    deck = g.state.deckOrder["player-one"].slice();
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.playerOne.zone(body)).toBe("deck");
});
it.each([false, true])(
  "Voice independently accepts or declines drawing after banishing its last card (%s)",
  (draw) => {
    const g = Spec.fromFixture({
      portalOpen: true,
      playerOne: { contender: voice, health: 20, deck: [shadow] },
    });
    g.playerOne.endTurn();
    answer(g, "yes");
    expect(g.playerOne.zone(shadow)).toBe("banished");
    expect(g.playerOne.health()).toBe(20);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, draw ? "yes" : "no");
    if (draw) expect(saved.state.phase).toMatchObject({ name: "complete", winner: "player-two" });
    else {
      expect(saved.playerOne.health()).toBe(21);
      expect(saved.state.phase.name).toBe("expansion");
    }
  },
);
it("Voice can decline banishment without drawing or changing its deck", () => {
  const g = Spec.fromFixture({
      portalOpen: true,
      definitions: [body],
      playerOne: { contender: voice, deck: [body, black] },
    }),
    deck = g.state.deckOrder["player-one"].slice();
  g.playerOne.endTurn();
  answer(g, "no");
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.playerOne.handCount()).toBe(0);
});
const negate = action({
  id: "voice-negate",
  name: "Negate",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
});
function replayFixture(health = 20, withCounter = false) {
  const g = Spec.fromFixture({
      definitions: [body, banish, negate],
      playerTwo: { hand: withCounter ? [negate] : [] },
      playerOne: {
        contender: voice,
        health,
        hand: [banish, banish],
        oblivion: [body, body],
        resource: Array(8).fill(black),
      },
    }),
    ids = g.playerOne.instances(body).map((c) => c.instanceId);
  for (const id of ids) {
    g.playerOne.play(
      g.playerOne.instances(banish).find((c) => c.zone === "hand")!,
      g.state.cards[id],
    );
    settle(g);
  }
  return { g, ids };
}
it.each([20, 21])("Voice's replay permission uses the 20-health threshold (%s)", (health) => {
  const { g, ids } = replayFixture(health),
    before = structuredClone(g.state),
    cmd = { type: "playCard", playerId: "player-one", cardId: ids[0] } as const;
  if (health === 21) {
    expect(g.fail(cmd)).toBeTruthy();
    expect(g.state).toEqual(before);
  } else {
    g.run(cmd);
    expect(g.playerOne.health()).toBe(18);
    settle(g);
    expect(g.state.cards[ids[0]].zone).toBe("clash");
    expect(
      g.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(4);
  }
});
it("Voice's replay Action is once per turn, survives JSON, and resets next turn", () => {
  const { g, ids } = replayFixture();
  g.run({ type: "playCard", playerId: "player-one", cardId: ids[0] });
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state))),
    before = structuredClone(saved.state);
  expect(saved.fail({ type: "playCard", playerId: "player-one", cardId: ids[1] })).toBeTruthy();
  expect(saved.state).toEqual(before);
  saved.playerOne.endTurn();
  saved.playerTwo.turn("skip");
  saved.playerTwo.endTurn();
  saved.playerOne.turn("skip");
  saved.run({ type: "playCard", playerId: "player-one", cardId: ids[1] });
  settle(saved);
  expect(saved.state.cards[ids[1]].zone).toBe("clash");
});
it("an invalid replay payment consumes neither health nor the once-per-turn permission", () => {
  const { g, ids } = replayFixture(),
    resource = g.playerOne.instances(black).find((c) => c.zone === "resource")!,
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: ids[0],
      resourcePayment: [{ cardId: resource.instanceId, color: "black" }],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  g.run({ type: "playCard", playerId: "player-one", cardId: ids[1] });
  settle(g);
  expect(g.state.cards[ids[1]].zone).toBe("clash");
  expect(g.playerOne.health()).toBe(18);
});
it("negating the replayed card does not refund Voice's health loss or Action use", () => {
  const { g, ids } = replayFixture(20, true);
  g.run({ type: "playCard", playerId: "player-one", cardId: ids[0] });
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.cards[ids[0]].zone).toBe("oblivion");
  expect(g.playerOne.health()).toBe(18);
  const before = structuredClone(g.state);
  expect(g.fail({ type: "playCard", playerId: "player-one", cardId: ids[1] })).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Voice does not replay non-Void cards", () => {
  const ordinary = clashCard({
      ...body,
      id: "voice-ordinary",
      name: "Ordinary",
      affiliation: "discarded",
      abilities: [],
    }),
    g = Spec.fromFixture({
      definitions: [ordinary, banish],
      playerOne: {
        contender: voice,
        health: 20,
        hand: [banish],
        oblivion: [ordinary],
        resource: Array(4).fill(black),
      },
    }),
    id = g.playerOne.at(ordinary, "oblivion").instanceId;
  g.playerOne.play(banish, g.state.cards[id]);
  settle(g);
  const before = structuredClone(g.state);
  expect(g.fail({ type: "playCard", playerId: "player-one", cardId: id })).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Voice cannot replay during its opponent's turn", () => {
  const { g, ids } = replayFixture();
  g.playerOne.endTurn();
  const before = structuredClone(g.state);
  expect(g.fail({ type: "playCard", playerId: "player-one", cardId: ids[0] })).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([false, true])(
  "Voice offers no banish with an empty deck (Portal open %s)",
  (portalOpen) => {
    const g = Spec.fromFixture({ portalOpen, playerOne: { contender: voice, deck: [] } });
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.state.phase.name).toBe("expansion");
    expect(g.playerOne.handCount()).toBe(0);
  },
);
it("the Portal must already be open at the start event, not merely when another trigger opens it", () => {
  const opener = clashCard({
      ...fake,
      id: "voice-opener",
      name: "Opener",
      affiliation: "alpha",
      abilities: [
        {
          kind: "triggered",
          text: "Open Portal",
          trigger: { event: "startOfTurn", opponentTurn: true },
          effects: [{ type: "activatePortal" }],
        },
      ],
    }),
    g = Spec.fromFixture({
      definitions: [opener, body],
      playerOne: { contender: voice, clash: [opener], deck: [body, black] },
    }),
    deck = g.state.deckOrder["player-one"].slice();
  g.playerOne.endTurn();
  g.resolveTriggerTargets();
  settle(g);
  expect(g.state.portalOpen).toBe(true);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
});
