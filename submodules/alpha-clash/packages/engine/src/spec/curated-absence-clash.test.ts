import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { validateDeck } from "../index.ts";
import { HUNTERS_DECK, Spec } from "../testing/index.ts";
const shadow = getCard("ac-ac7-016"),
  host = getCard("ac-ac7-015"),
  absence = getCard("ac-ac7-001"),
  black = getCard("ac-ac4-008");
const weak = clashCard({
  id: "absence-weak",
  name: "Weak",
  characterName: "Other",
  affiliation: "alpha",
  colors: [],
  cost: { total: 5, pips: { green: 2 } },
  attack: 0,
  defense: 1,
});
const equal = clashCard({
  ...weak,
  affiliation: "alpha",
  id: "absence-equal",
  name: "Equal",
  attack: 1,
});
function spell(id: string, effects: readonly AcEffect[]) {
  return action({ id, name: id, colors: [], cost: { total: 0 }, subtype: "basic", effects });
}
const banish = spell("absence-banish", [
  {
    type: "banish",
    target: {
      type: "card",
      cardTypes: ["clash"],
      zones: ["clash", "hand", "deck", "oblivion"],
      chosen: true,
    },
  },
]);
const shield = spell("absence-shield", [
  {
    type: "gainKeyword",
    target: { type: "contender", controller: "opponent" },
    keyword: "safeguard",
    duration: "endOfTurn",
  },
]);
function settle(g: Spec) {
  for (
    let n = 0;
    n < 40 &&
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
it.each([shadow, host])(
  "$name enforces its restriction at construction for both deck areas",
  (card) => {
    const main = HUNTERS_DECK.map((c) => c.id);
    for (const side of [false, true]) {
      const deck = {
        contenderId: absence.id,
        deckIds: side ? main : [...main.slice(1), card.id],
        ...(side ? { sideboardIds: [card.id] } : {}),
      };
      expect(validateDeck(deck)).toBeNull();
      expect(validateDeck({ ...deck, contenderId: "ac-ac1-047" })).toContain(
        "deck-building restriction",
      );
    }
  },
);
it.each([shadow, host])(
  "$name's deck restriction does not prohibit a legal in-game play under another Contender",
  (card) => {
    const g = Spec.fromFixture({
      playerOne: { hand: [card], resource: [black, black, black, black] },
    });
    const health = g.playerOne.health();
    g.playerOne.play(card);
    settle(g);
    expect(g.playerOne.zone(card)).toBe("clash");
    expect(g.playerOne.health()).toBe(health - (card === shadow ? 1 : 0));
  },
);
it("Shadow declares a weaker duplicate before other Attack triggers resolve and retains it through JSON", () => {
  const remover = clashCard({
    ...weak,
    affiliation: "alpha",
    id: "absence-remover",
    name: "Remover",
    abilities: [
      {
        kind: "triggered",
        text: "Remove weaker cards",
        trigger: { event: "attackDeclared" },
        observer: { controller: "friendly" },
        effects: [
          {
            type: "returnToHand",
            target: {
              type: "card",
              controller: "opponent",
              zones: ["clash"],
              exactNames: [weak.name],
            },
          },
        ],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [weak, equal, remover],
    playerOne: { contender: absence, clash: [shadow, remover] },
    playerTwo: { clash: [weak, weak, equal] },
  });
  const ids = g.playerTwo.instances(weak).map((c) => c.instanceId);
  g.playerOne.attack(shadow, g.playerTwo.contender());
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw Error("Expected Attack order");
  const t = c.triggerOrder.batch.find(
    (t) => t.sourceId === g.playerOne.at(remover, "clash").instanceId,
  )!;
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    orderedIds: [t.id, ...c.triggerOrder.batch.filter((x) => x.id !== t.id).map((x) => x.id)],
  });
  expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, ids[1]);
  expect(saved.state.cards[ids[1]].zone).toBe("hand");
  expect(saved.playerOne.at(shadow, "clash").counters["+1/+1"] ?? 0).toBe(0);
});
it("Shadow rejects equal attack and off-board targets and gains a persistent counter for a successful banish", () => {
  const g = Spec.fromFixture({
    definitions: [weak, equal],
    playerOne: { contender: absence, clash: [shadow], hand: [weak] },
    playerTwo: { clash: [weak, equal] },
  });
  g.playerOne.attack(shadow, g.playerTwo.contender());
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c).toHaveProperty("triggerTarget");
  for (const bad of [
    g.playerTwo.at(equal, "clash").instanceId,
    g.playerOne.at(weak, "hand").instanceId,
    g.playerOne.at(shadow, "clash").instanceId,
  ]) {
    const before = structuredClone(g.state);
    expect(
      g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: bad }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  answer(g, g.playerTwo.at(weak, "clash").instanceId);
  expect(g.playerTwo.zone(weak)).toBe("banished");
  expect(g.playerOne.atk(shadow)).toBe(2);
  expect(g.playerOne.dfn(shadow)).toBe(3);
  g.clashToDamage();
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.atk(shadow)).toBe(2);
});
it("Shadow gets no counter when the target's banishment is prevented", () => {
  const guarded = clashCard({
    ...weak,
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "Cannot banish",
        moveGuard: { target: { type: "self" }, destinations: ["banished"], opponentsOnly: true },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [guarded],
    playerOne: { contender: absence, clash: [shadow] },
    playerTwo: { clash: [guarded] },
  });
  g.playerOne.attack(shadow, g.playerTwo.contender());
  settle(g);
  answer(g, g.playerTwo.at(guarded, "clash").instanceId);
  expect(g.playerTwo.zone(guarded)).toBe("clash");
  expect(g.playerOne.at(shadow, "clash").counters["+1/+1"] ?? 0).toBe(0);
});
it("another Clash attacking does not trigger Shadow's attack ability", () => {
  // An engaged Shadow is unable to declare the first attack (611.2a–b).
  const g = Spec.fromFixture({
    definitions: [weak],
    playerOne: { contender: absence, clash: [{ card: shadow, ready: false }, weak] },
    playerTwo: { clash: [weak] },
  });
  g.playerOne.attack(weak, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(weak)).toBe("clash");
});
it.each(["hand", "deck", "oblivion", "clash"] as const)(
  "Shadow's Void heals from %s without triggering Enter",
  (zone) => {
    const g = Spec.fromFixture({
      definitions: [banish],
      playerOne: {
        health: 10,
        hand: [banish, ...(zone === "hand" ? [shadow] : [])],
        ...(zone !== "hand" ? { [zone]: [shadow] } : {}),
      },
    });
    g.playerOne.play(banish, g.playerOne.at(shadow, zone));
    settle(g);
    expect(g.playerOne.health()).toBe(11);
    expect(g.playerOne.zone(shadow)).toBe("banished");
  },
);
it.each([false, true])(
  "New Host's Victory declares its Contender target and respects Safeguard (%s)",
  (guarded) => {
    const g = Spec.fromFixture({
      definitions: [weak, shield],
      playerOne: { clash: [host], hand: [shield] },
      playerTwo: { clash: [{ card: weak, ready: false }] },
    });
    const health = g.playerTwo.health();
    if (guarded) {
      g.playerOne.play(shield);
      settle(g);
    }
    g.playerOne.attack(host, g.playerTwo.at(weak, "clash"));
    g.clashToDamage();
    settle(g);
    if (!guarded) {
      expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
      answer(g, g.playerTwo.contender().instanceId);
    }
    expect(g.playerTwo.health()).toBe(health - (guarded ? 0 : 2));
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it.each([19, 20, 21])(
  "New Host's Void requires a target above its controller's health (%s)",
  (opponentHealth) => {
    const g = Spec.fromFixture({
      definitions: [banish],
      playerOne: { health: 20, hand: [banish], oblivion: [host] },
      playerTwo: { health: opponentHealth },
    });
    g.playerOne.play(banish, g.playerOne.at(host, "oblivion"));
    settle(g);
    if (opponentHealth > 20) {
      expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
      answer(g, g.playerTwo.contender().instanceId);
    }
    expect(g.playerOne.health()).toBe(opponentHealth > 20 ? 21 : 20);
    expect(g.playerTwo.health()).toBe(opponentHealth > 20 ? 20 : opponentHealth);
  },
);
it("New Host's Void cannot bypass opposing Safeguard or grant its follow-up heal", () => {
  const g = Spec.fromFixture({
    definitions: [banish, shield],
    playerOne: { health: 15, hand: [shield, banish], oblivion: [host] },
    playerTwo: { health: 20 },
  });
  g.playerOne.play(shield);
  settle(g);
  g.playerOne.play(banish, g.playerOne.at(host, "oblivion"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(15);
  expect(g.playerTwo.health()).toBe(20);
});
it("a declared health-qualified Contender target is rechecked after a response, canceling its paragraph", () => {
  const drain = spell("qualified-drain", [
    {
      type: "effectGroup",
      effects: [
        {
          type: "loseHealth",
          controller: "opponent",
          amount: 1,
          target: { type: "contender", controller: "any", healthAboveFriendly: true, chosen: true },
        },
        { type: "gainHealth", controller: "friendly", amount: 1 },
      ],
    },
  ]);
  const heal = action({
    id: "qualified-heal",
    name: "Heal",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "gainHealth", controller: "opponent", amount: 5 }],
  });
  const g = Spec.fromFixture({
    definitions: [drain, heal],
    playerOne: { health: 15, hand: [drain] },
    playerTwo: { health: 18, hand: [heal] },
  });
  g.playerOne.play(drain, g.playerTwo.contender());
  g.playerTwo.respond(heal);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.playerOne.health()).toBe(20);
  expect(saved.playerTwo.health()).toBe(18);
});
it("New Host's saved Void declaration rejects its own Contender and resolves against the opponent", () => {
  const g = Spec.fromFixture({
    definitions: [banish],
    playerOne: { health: 15, hand: [banish], oblivion: [host] },
    playerTwo: { health: 18 },
  });
  g.playerOne.play(banish, g.playerOne.at(host, "oblivion"));
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state))),
    c = saved.state.pendingChoices[0],
    before = structuredClone(saved.state);
  expect(
    saved.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: saved.playerOne.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(saved.state).toEqual(before);
  answer(saved, saved.playerTwo.contender().instanceId);
  expect(saved.playerOne.health()).toBe(16);
  expect(saved.playerTwo.health()).toBe(17);
});
it("New Host's first Void can leave no health-qualified target for its second copy", () => {
  const all = spell("banish-hosts", [
    {
      type: "banish",
      target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [all],
    playerOne: { health: 20, hand: [all], clash: [host, host] },
    playerTwo: { health: 22 },
  });
  g.playerOne.play(all);
  settle(g);
  const order = g.state.pendingChoices[0];
  if (order?.kind !== "modal") throw Error("Expected Void order");
  answer(g, order.options[1].id);
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
  answer(g, g.playerTwo.contender().instanceId);
  expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
  answer(g, g.playerTwo.contender().instanceId);
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(21);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Shadow must attack when able, but an attack with no weaker target does not stall", () => {
  const g = Spec.fromFixture({ playerOne: { contender: absence, clash: [shadow] } });
  const before = structuredClone(g.state);
  expect(g.playerOne.endTurnFail()).toContain("attack");
  expect(g.state).toEqual(before);
  g.playerOne.attack(shadow, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.clashToDamage();
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.activePlayer).toBe("player-two");
});
it("Shadow's Enter can lose at zero health, and wrong-color payment is rejected atomically", () => {
  const g = Spec.fromFixture({
    playerOne: { contender: absence, health: 1, hand: [shadow], resource: [black] },
  });
  g.playerOne.play(shadow);
  settle(g);
  expect(g.state.phase).toMatchObject({
    name: "complete",
    winner: "player-two",
    reason: "contenderDefeated",
  });
  const wrong = Spec.fromFixture({
    playerOne: { contender: absence, hand: [shadow], resource: [getCard("ac-ac2-025")] },
  });
  const before = structuredClone(wrong.state);
  expect(wrong.playerOne.playFail(shadow)).toBeTruthy();
  expect(wrong.state).toEqual(before);
});
it.each([0, 1, 3])(
  "New Host's Victory loses exactly %s health for the defeated card's colored symbols",
  (pips) => {
    const victim = clashCard({
      ...weak,
      affiliation: "alpha",
      cost: { total: 5, pips: { green: pips } },
    });
    const g = Spec.fromFixture({
      definitions: [victim],
      playerOne: { clash: [host] },
      playerTwo: { clash: [{ card: victim, ready: false }] },
    });
    const health = g.playerTwo.health();
    g.playerOne.attack(host, g.playerTwo.at(victim, "clash"));
    g.clashToDamage();
    settle(g);
    answer(g, g.playerTwo.contender().instanceId);
    expect(g.playerTwo.health()).toBe(health - pips);
  },
);
it("New Host pays both black requirements and does not heal above maximum health", () => {
  const green = getCard("ac-ac2-025");
  const wrong = Spec.fromFixture({
    playerOne: { hand: [host], resource: [black, green, green, green] },
  });
  const before = structuredClone(wrong.state);
  expect(wrong.playerOne.playFail(host)).toBeTruthy();
  expect(wrong.state).toEqual(before);
  const g = Spec.fromFixture({
    definitions: [banish],
    playerOne: { contender: absence, health: 25, hand: [banish], oblivion: [host] },
    playerTwo: { health: 30 },
  });
  g.playerOne.play(banish, g.playerOne.at(host, "oblivion"));
  settle(g);
  answer(g, g.playerTwo.contender().instanceId);
  expect(g.playerOne.health()).toBe(25);
  expect(g.playerTwo.health()).toBe(29);
});
