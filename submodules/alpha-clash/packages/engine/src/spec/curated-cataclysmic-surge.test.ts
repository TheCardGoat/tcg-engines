import { expect, it } from "vite-plus/test";
import { action, clashCard, clashground, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { effectiveDefense, validateDeck } from "../index.ts";
import { HUNTERS_DECK, Spec } from "../testing/index.ts";
const surge = getCard("ac-ac7-200"),
  black = getCard("ac-ac4-008");
const body = clashCard({
  id: "surge-body",
  name: "Other title",
  characterName: "The Absence",
  affiliation: "discarded",
  colors: ["black"],
  cost: { total: 2, pips: { black: 2 } },
  attack: 2,
  defense: 8,
});
const fake = clashCard({
  ...body,
  id: "surge-fake",
  name: "The Absence impostor",
  characterName: "Krung",
  affiliation: "discarded",
});
function spell(id: string, effects: readonly AcEffect[]) {
  return action({ id, name: id, colors: [], cost: { total: 0 }, subtype: "basic", effects });
}
const banish = spell("surge-banish", [
  { type: "banish", target: { type: "card", zones: ["hand", "oblivion"], chosen: true } },
]);
const bounce = spell("surge-bounce", [
  {
    type: "returnToHand",
    target: { type: "card", zones: ["clash", "clashground", "resource"], chosen: true },
  },
]);
const send = spell("surge-send", [
  {
    type: "sendToOblivion",
    target: {
      type: "card",
      zones: ["clash", "clashground", "accessory", "resource"],
      chosen: true,
    },
  },
]);
const blank = clashground({
  id: "surge-blank",
  name: "Blank ground",
  colors: [],
  cost: { total: 0 },
});
const definitions = [body, fake, banish, bounce, send, blank];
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
function answer(g: Spec, value: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  const id =
    c.kind === "option" || c.kind === "modal"
      ? (c.options.find((o) => o.label === value)?.id ?? value)
      : value;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function restore(g: Spec) {
  return Spec.fromState(JSON.parse(JSON.stringify(g.state)));
}
it("Surge's character restriction belongs to main/sideboard construction, not play", () => {
  for (const side of [false, true]) {
    const main = HUNTERS_DECK.map((c) => c.id);
    const deck = {
      contenderId: "ac-ac7-001",
      deckIds: side ? main : [...main.slice(1), surge.id],
      ...(side ? { sideboardIds: [surge.id] } : {}),
    };
    expect(validateDeck(deck)).toBeNull();
    expect(validateDeck({ ...deck, contenderId: "ac-ac1-047" })).toContain(
      "deck-building restriction",
    );
  }
  const g = Spec.fromFixture({ playerOne: { hand: [surge], resource: [black, black] } });
  g.playerOne.play(surge);
  settle(g);
  expect(g.playerOne.zone(surge)).toBe("clashground");
});
it("Surge's aura uses character identity, own Clash only, and ends when removed", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clashground: [surge], clash: [body, fake], hand: [bounce] },
    playerTwo: { clash: [body] },
  });
  expect(g.playerOne.atk(body)).toBe(3);
  expect(effectiveDefense(g.state, g.playerOne.at(body, "clash").instanceId)).toBe(9);
  expect(g.playerOne.atk(fake)).toBe(2);
  expect(g.playerTwo.atk(body)).toBe(2);
  g.playerOne.play(bounce, g.playerOne.at(surge, "clashground"));
  settle(g);
  expect(g.playerOne.zone(surge)).toBe("banished");
  expect(g.playerOne.atk(body)).toBe(2);
  expect(effectiveDefense(g.state, g.playerOne.at(body, "clash").instanceId)).toBe(8);
});
it("Surge cannot offer banishment from an empty hand before the draw step", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clashground: [surge] },
    playerTwo: { hand: [], deck: [black], resource: [{ card: black, ready: false }] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(24);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerTwo.at(black, "resource").ready).toBe(true);
});
it("Surge lets the active opponent choose health without banishing", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clashground: [surge], health: 20 },
    playerTwo: { hand: [body], deck: [black] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  const saved = restore(g);
  answer(saved, "Lose one health");
  expect(saved.playerTwo.health()).toBe(24);
  expect(saved.playerOne.health()).toBe(20);
  expect(saved.playerTwo.zone(body)).toBe("hand");
});
it.each(["resource", "clash"] as const)(
  "Surge replaces a return from %s, and also banishes the resolving Action",
  (zone) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clashground: [surge], hand: [bounce], [zone]: [body] },
    });
    const target = g.playerOne.at(body, zone);
    g.playerOne.play(bounce, target);
    settle(g);
    expect(g.zone(target)).toBe("banished");
    expect(g.playerOne.zone(bounce)).toBe("banished");
  },
);
it("Surge's Void discount matches character metadata, persists through saves, and consumes once", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [banish, body, body, fake],
      oblivion: [surge],
      resource: [black, black, black, black, black],
    },
  });
  g.playerOne.play(banish, g.playerOne.at(surge, "oblivion"));
  settle(g);
  const saved = restore(g);
  saved.playerOne.play(fake);
  settle(saved);
  expect(
    saved.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(3);
  saved.playerOne.play(saved.playerOne.instances(body).find((c) => c.zone === "hand")!);
  settle(saved);
  expect(
    saved.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(2);
  saved.playerOne.play(saved.playerOne.instances(body).find((c) => c.zone === "hand")!);
  settle(saved);
  expect(
    saved.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(0);
});
it("Replacing Surge with a new Clashground banishes Surge and grants its Void discount", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clashground: [surge], hand: [blank, body], resource: [black] },
  });
  g.playerOne.play(blank);
  settle(g);
  expect(g.playerOne.zone(surge)).toBe("banished");
  expect(g.playerOne.zone(blank)).toBe("clashground");
  g.playerOne.play(body);
  settle(g);
  expect(g.playerOne.zone(body)).toBe("clash");
});
it.each(["player-one", "player-two"] as const)(
  "Surge lets %s banish the second same-name hand card through a save",
  (player) => {
    const g = Spec.fromFixture({
      activePlayer: player === "player-one" ? "player-two" : "player-one",
      definitions,
      playerOne: { clashground: [surge], hand: [body, body], deck: [black] },
      playerTwo: { hand: [body, body], deck: [black] },
    });
    const ids = g
      .asPlayer(player)
      .instances(body)
      .map((c) => c.instanceId);
    g.asPlayer(g.state.activePlayer).endTurn();
    settle(g);
    answer(g, "Banish a card from your hand");
    const saved = restore(g),
      c = saved.state.pendingChoices[0];
    expect(c.playerId).toBe(player);
    if (c.kind !== "modal") throw Error("Expected hand selection");
    expect(c.options).toHaveLength(2);
    const before = structuredClone(saved.state);
    expect(
      saved.fail({
        type: "resolveChoice",
        playerId: player,
        choiceId: c.id,
        optionId: g.asPlayer(player === "player-one" ? "player-two" : "player-one").at(body, "hand")
          .instanceId,
      }),
    ).toBeTruthy();
    expect(saved.state).toEqual(before);
    answer(saved, c.options[1].id);
    expect(saved.state.cards[ids[1]].zone).toBe("banished");
    expect(saved.state.cards[ids[0]].zone).toBe("hand");
    expect(saved.asPlayer(player).health()).toBe(player === "player-one" ? 30 : 25);
  },
);
it("Surge's printed must banish overrides protection, while an ordinary banish remains prevented", () => {
  const ward = clashCard({
    ...fake,
    id: "surge-ward",
    name: "Ward",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "Hand can't be banished",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["hand"] },
          destinations: ["banished"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, ward],
    playerOne: { clashground: [surge], hand: [banish] },
    playerTwo: { clash: [ward], hand: [body], deck: [black] },
  });
  g.playerOne.play(banish, g.playerTwo.at(body, "hand"));
  settle(g);
  expect(g.playerTwo.zone(body)).toBe("hand");
  g.playerOne.endTurn();
  settle(g);
  answer(g, "Banish a card from your hand");
  if (g.state.pendingChoices.length) answer(g, body.name);
  expect(g.playerTwo.zone(body)).toBe("banished");
  expect(g.playerTwo.health()).toBe(25);
});
it("Surge does not replace a discard from hand", () => {
  const discard = spell("surge-discard", [{ type: "discard", controller: "friendly", amount: 1 }]);
  const g = Spec.fromFixture({
    definitions: [...definitions, discard],
    playerOne: { clashground: [surge], hand: [discard, body] },
  });
  g.playerOne.play(discard);
  settle(g);
  if (g.state.pendingChoices.length) answer(g, g.playerOne.at(body, "hand").instanceId);
  expect(g.playerOne.zone(body)).toBe("oblivion");
  expect(g.playerOne.zone(discard)).toBe("banished");
});
it("Surge does not replace a negated pending Clash, but does replace the resolving response Action", () => {
  const negate = action({
    id: "surge-negate",
    name: "Negate",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "negate" }],
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, negate],
    playerOne: { clashground: [surge], hand: [body], resource: [black, black] },
    playerTwo: { hand: [negate] },
  });
  g.playerOne.play(body);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.zone(body)).toBe("oblivion");
  expect(g.playerTwo.zone(negate)).toBe("banished");
});
it("Surge's Void discount expires at turn end", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [banish, body], oblivion: [surge], resource: [black], deck: [black] },
    playerTwo: { deck: [black] },
  });
  g.playerOne.play(banish, g.playerOne.at(surge, "oblivion"));
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(body, "hand").instanceId,
    }),
  ).toContain("resources");
  expect(g.state).toEqual(before);
});
it("Surge's Void discount removes only a black pip, and the next matching play consumes it even without one", () => {
  const generic = clashCard({
    ...body,
    id: "surge-generic",
    name: "Generic Absence",
    affiliation: "discarded",
    cost: { total: 1 },
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, generic],
    playerOne: {
      hand: [banish, generic, body],
      oblivion: [surge],
      resource: [black, black, black],
    },
  });
  g.playerOne.play(banish, g.playerOne.at(surge, "oblivion"));
  settle(g);
  g.playerOne.play(generic);
  settle(g);
  expect(g.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    2,
  );
  g.playerOne.play(body);
  settle(g);
  expect(g.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
});
it("Surge requires two black resources and a rejected payment is atomic", () => {
  const red = getCard("ac-ac1-119");
  const g = Spec.fromFixture({ playerOne: { hand: [surge], resource: [black, red] } }),
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(surge, "hand").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Surge's empty-hand health loss can end the match before drawing", () => {
  const g = Spec.fromFixture({
    playerOne: { clashground: [surge] },
    playerTwo: { health: 1, hand: [], deck: [black] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.phase.name).toBe("complete");
  expect(g.playerTwo.handCount()).toBe(0);
});
it("Surge's Irrefutable survives an attempted negation", () => {
  const negate = action({
    id: "surge-counter",
    name: "Negate",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "negate" }],
  });
  const g = Spec.fromFixture({
    definitions: [negate],
    playerOne: { hand: [surge], resource: [black, black] },
    playerTwo: { hand: [negate] },
  });
  g.playerOne.play(surge);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.zone(surge)).toBe("clashground");
  expect(g.playerTwo.zone(negate)).toBe("oblivion");
});
it("Surge's Unrivaled rejects a second copy across deck areas", () => {
  const main = HUNTERS_DECK.map((c) => c.id);
  expect(
    validateDeck({
      contenderId: "ac-ac7-001",
      deckIds: [...main.slice(1), surge.id],
      sideboardIds: [surge.id],
    }),
  ).toContain("Unrivaled");
});
it.each([false, true])(
  "Searching for Surge requires explicit Unrivaled permission (%s)",
  (allow) => {
    const search = spell("surge-search-" + allow, [
      {
        type: "tutor",
        controller: "friendly",
        target: { type: "card", zones: ["deck"], cardTypes: ["clashground"] },
        destination: "hand",
        ...(allow ? { allowUnrivaled: true as const } : {}),
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [...definitions, search],
      playerOne: { hand: [search], deck: [surge, black] },
    });
    g.playerOne.play(search);
    settle(g);
    if (g.state.pendingChoices.length) answer(g, g.playerOne.at(surge, "deck").instanceId);
    expect(g.playerOne.zone(surge)).toBe(allow ? "hand" : "deck");
  },
);
