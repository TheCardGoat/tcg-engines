import { gallery, triggers, roundTrip, resolve, red, blue, black } from "./nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const mayhem = getCard("ac-ac2-034"),
  virtuoso = getCard("ac-ac6-051"),
  herald = gallery("ac6-049"),
  green = getCard("ac-ac2-025");
const body = clashCard({
  id: "mayhem-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 6,
});
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
function spell(id: string, effects: readonly AcEffect[]) {
  return action({ id, name: id, colors: [], cost: { total: 0 }, subtype: "basic", effects });
}
const defeat = spell("herald-defeat", [{ type: "defeat", target }]),
  send = spell("herald-send", [{ type: "sendToOblivion", target }]),
  banish = spell("herald-banish", [{ type: "banish", target }]);
function settle(g: Spec) {
  for (let n = 0; n < 40 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it.each([mayhem, getCard("ac-db1-055")])(
  "$name cancels its draw when an earlier trigger removes the declared target",
  (card) => {
    const exiler = clashCard({
      ...body,
      affiliation: "alpha",
      id: "mayhem-exiler",
      name: "Exiler",
      abilities: [
        {
          kind: "triggered",
          text: "Banish the body on Enter",
          trigger: { event: "enterPlay" },
          observer: { controller: "friendly", characterName: "Pestilence" },
          effects: [
            {
              type: "banish",
              target: {
                type: "card",
                controller: "opponent",
                zones: ["clash"],
                exactNames: [body.name],
              },
            },
          ],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [body, exiler],
      playerOne: { clash: [exiler], hand: [card], resource: [green, green] },
      playerTwo: { clash: [body] },
    });
    const id = g.playerTwo.at(body, "clash").instanceId;
    g.playerOne.play(card);
    settle(g);
    const c = g.state.pendingChoices[0];
    if (c.kind !== "modal" || !c.triggerOrder) throw Error("Expected Enter order");
    const first = c.triggerOrder.batch.find(
      (t) => t.sourceId === g.playerOne.at(exiler, "clash").instanceId,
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
    expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
    answer(g, id);
    expect(g.state.cards[id].zone).toBe("banished");
    expect(g.playerOne.handCount()).toBe(0);
  },
);
it("Mayhem Maker debuffs exactly the chosen duplicate, draws, and expires at turn end through JSON", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { hand: [mayhem], resource: [green, green] },
    playerTwo: { clash: [body, body] },
  });
  const ids = g.playerTwo.instances(body).map((c) => c.instanceId);
  g.playerOne.play(mayhem);
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, ids[1]);
  expect(saved.atk(saved.state.cards[ids[1]])).toBe(3);
  expect(saved.dfn(saved.state.cards[ids[1]])).toBe(5);
  expect(saved.atk(saved.state.cards[ids[0]])).toBe(4);
  expect(saved.playerOne.handCount()).toBe(1);
  saved.playerOne.endTurn();
  settle(saved);
  expect(saved.atk(saved.state.cards[ids[1]])).toBe(4);
  expect(saved.dfn(saved.state.cards[ids[1]])).toBe(6);
});
it.each(["player-one", "player-two"] as const)("Mayhem Maker can target %s's Contender", (seat) => {
  const g = Spec.fromFixture({ playerOne: { hand: [mayhem], resource: [green, green] } }),
    victim = g.asPlayer(seat).contender();
  const a = g.atk(victim),
    d = g.dfn(victim);
  g.playerOne.play(mayhem);
  settle(g);
  answer(g, victim.instanceId);
  expect(g.atk(victim)).toBe(a - 1);
  expect(g.dfn(victim)).toBe(d - 1);
  expect(g.playerOne.handCount()).toBe(1);
});
it("Mayhem Maker still draws when its legal self-target defeats it", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [mayhem], resource: [green, green] } });
  g.playerOne.play(mayhem);
  settle(g);
  answer(g, g.playerOne.at(mayhem, "clash").instanceId);
  expect(g.playerOne.zone(mayhem)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(1);
});
it("Mayhem Maker rejects an off-board target before consuming its declaration", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { hand: [mayhem, body], resource: [green, green] },
  });
  g.playerOne.play(mayhem);
  settle(g);
  const c = g.state.pendingChoices[0],
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerOne.at(body, "hand").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Mayhem Maker's mandatory draw loses with an empty deck after applying its debuff", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [mayhem], resource: [green, green], deck: [] } }),
    victim = g.playerTwo.contender(),
    atk = g.atk(victim);
  g.playerOne.play(mayhem);
  settle(g);
  answer(g, victim.instanceId);
  expect(g.atk(victim)).toBe(atk - 1);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two", reason: "decked" });
});
it.each([defeat, send, banish])("Toxic Herald distinguishes Defeat from $name", (spell) => {
  const g = Spec.fromFixture({
      definitions: [herald, spell],
      playerOne: { hand: [spell], clash: [herald] },
    }),
    health = g.playerOne.health();
  g.playerOne.play(spell, g.playerOne.at(herald, "clash"));
  settle(g);
  expect(g.playerOne.health()).toBe(health - (spell === defeat ? 1 : 0));
  expect(g.playerOne.handCount()).toBe(spell === defeat ? 1 : 0);
  expect(g.playerOne.zone(herald)).toBe(spell === banish ? "banished" : "oblivion");
});
it("defeating an opposing Toxic Herald makes its controller lose health and draw", () => {
  const g = Spec.fromFixture({
      definitions: [herald, defeat],
      playerOne: { hand: [defeat] },
      playerTwo: { clash: [herald] },
    }),
    h1 = g.playerOne.health(),
    h2 = g.playerTwo.health();
  g.playerOne.play(defeat, g.playerTwo.at(herald, "clash"));
  settle(g);
  expect(g.playerOne.health()).toBe(h1);
  expect(g.playerTwo.health()).toBe(h2 - 1);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.handCount()).toBe(0);
});
it("stolen Toxic Herald's Defeat belongs to its last controller, not its owner", () => {
  const steal = spell("herald-steal", [{ type: "takeControl", target }]);
  const g = Spec.fromFixture({
      definitions: [herald, defeat, steal],
      playerOne: { hand: [steal, defeat] },
      playerTwo: { clash: [herald] },
    }),
    id = g.playerTwo.at(herald, "clash").instanceId,
    h1 = g.playerOne.health(),
    h2 = g.playerTwo.health();
  g.playerOne.play(steal, g.state.cards[id]);
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.playerOne.play(defeat, saved.state.cards[id]);
  settle(saved);
  expect(saved.state.cards[id]).toMatchObject({
    zone: "oblivion",
    owner: "player-two",
    controller: "player-two",
  });
  expect(saved.playerOne.health()).toBe(h1 - 1);
  expect(saved.playerTwo.health()).toBe(h2);
  expect(saved.playerOne.handCount()).toBe(1);
  expect(saved.playerTwo.handCount()).toBe(0);
});
it("suppressed Toxic Herald has no Defeat trigger", () => {
  const suppress = spell("herald-suppress", [
    { type: "suppressAbilities", target },
    { type: "defeat", target },
  ]);
  const g = Spec.fromFixture({
      definitions: [herald, suppress],
      playerOne: { hand: [suppress], clash: [herald] },
    }),
    health = g.playerOne.health();
  g.playerOne.play(suppress, g.playerOne.at(herald, "clash"));
  settle(g);
  expect(g.playerOne.health()).toBe(health);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Toxic Herald completes its mandatory draw before losing to its own zero-health state", () => {
  const g = Spec.fromFixture({
    definitions: [herald, defeat],
    playerOne: { health: 1, hand: [defeat], clash: [herald] },
  });
  g.playerOne.play(defeat, g.playerOne.at(herald, "clash"));
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.health()).toBe(0);
  expect(g.state.phase).toMatchObject({
    name: "complete",
    winner: "player-two",
    reason: "contenderDefeated",
  });
});
it("Toxic Herald's mandatory draw loses when its deck is empty", () => {
  const g = Spec.fromFixture({
    definitions: [herald, defeat],
    playerOne: { health: 10, hand: [defeat], clash: [herald], deck: [] },
  });
  g.playerOne.play(defeat, g.playerOne.at(herald, "clash"));
  settle(g);
  expect(g.playerOne.health()).toBe(9);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two", reason: "decked" });
});
it("Toxic Herald's natural clash defeat loses one health and draws once", () => {
  const g = Spec.fromFixture({
      definitions: [herald, body],
      playerOne: { clash: [herald] },
      playerTwo: { clash: [{ card: body, ready: false }] },
    }),
    health = g.playerOne.health();
  g.playerOne.attack(herald, g.playerTwo.at(body, "clash"));
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.zone(herald)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(health - 1);
  expect(g.playerOne.handCount()).toBe(1);
});

// Product 655306 incorrectly repeated 655304's defeat ability. Both cards
// have distinct test paths, including a negative for the old behavior.
it("AC6-051 has no Defeat trigger and costs four specific green resources", () => {
  expect(virtuoso).toMatchObject({ cost: { total: 4, pips: { green: 4 } }, attack: 3, defense: 3 });
  const g = Spec.fromFixture({
    definitions: [defeat],
    playerOne: { hand: [defeat], clash: [virtuoso], health: 23 },
  });
  g.playerOne.play(defeat, virtuoso);
  triggers(g);
  expect(g.playerOne.zone(virtuoso)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(23);
  expect(g.playerOne.handCount()).toBe(0);
});

it.each([true, false])(
  "AC6-051 offers the owner a draw after an opposing Contender's discard effect (%s)",
  (take) => {
    const magnate = getCard("ac-st-001");
    let g = Spec.fromFixture({
      playerOne: { contender: magnate },
      playerTwo: { hand: [virtuoso, red], deck: [blue, black] },
    });
    g.playerOne.activate(magnate, 1);
    triggers(g);
    g = roundTrip(g);
    resolve(g, g.playerTwo.hand(virtuoso).instanceId);
    triggers(g);
    expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option", playerId: "player-two" });
    resolve(g, take ? "yes" : "no");
    expect(g.playerTwo.handCount()).toBe(take ? 2 : 1);
    expect(g.playerTwo.zone(virtuoso)).toBe("oblivion");
    expect(g.playerOne.handCount()).toBe(0);
  },
);

it("AC6-051 does not draw for another card discarded or an Action card's effect", () => {
  const purge = spell("purge", [{ type: "discardHand", controller: "friendly" }]);
  const magnate = getCard("ac-st-001");
  const g = Spec.fromFixture({
    definitions: [purge],
    playerOne: { contender: magnate, hand: [purge, virtuoso] },
    playerTwo: { clash: [virtuoso], hand: [red] },
  });
  g.playerOne.activate(magnate, 1);
  triggers(g);
  expect(g.playerTwo.zone(red)).toBe("oblivion");
  g.playerOne.play(purge);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
});

it.each([1, 2, 3])("AC6-051 heals once only after two cards are diminished (deck %s)", (size) => {
  const g = Spec.fromFixture({
    playerOne: { clash: [virtuoso], health: 23, deck: [red, blue, black].slice(0, size) },
  });
  g.playerOne.activate(virtuoso, 1);
  triggers(g);
  expect(g.playerOne.zone(red)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(size >= 2 ? 24 : 23);
  expect(g.playerOne.activateFail(virtuoso, 1)).toBeTruthy();
});
