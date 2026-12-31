import { expect, it } from "vite-plus/test";
import { action, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import type { AcCommand } from "../index.ts";
const endless = getCard("ac-ac8-181"),
  body = getCard("ac-ac3-007"),
  filler = getCard("ac-ac4-113"),
  titan = getCard("ac-ac6-175");
const target = { type: "card", zones: ["oblivion"], chosen: true } as const;
function settle(g: Spec) {
  for (let n = 0; n < 30 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function targets(g: Spec) {
  return Object.values(g.state.cards)
    .filter((c) => c.zone === "oblivion" && c.definitionId === body.id)
    .map((c) => c.instanceId);
}
function command(g: Spec, ids = targets(g), manifest = false): AcCommand {
  return {
    type: "playCard" as const,
    playerId: "player-one",
    cardId: g.playerOne.at(endless, "hand").instanceId,
    targetId: ids[0],
    targetIds: ids.slice(1),
    ...(manifest ? { manifest: true } : {}),
  };
}
it.each(["banish", "round-trip", "protection"] as const)(
  "Endless Cycle cancels all four shuffles when a response invalidates one target: %s",
  (mode) => {
    const response = action({
      id: `endless-${mode}`,
      name: "Response",
      colors: [],
      cost: { total: 0 },
      subtype: "quick",
      counterTags: ["counter-play"],
      effects:
        mode === "banish"
          ? [{ type: "banish", target }]
          : mode === "round-trip"
            ? [
                { type: "returnToHand", target },
                { type: "discard", controller: "friendly", amount: 1 },
              ]
            : [{ type: "diminish", controller: "friendly", amount: 1 }],
    });
    const g = Spec.fromFixture({
        definitions: [response],
        playerOne: {
          hand: [endless],
          resource: [body, body],
          oblivion: [body, body],
          deck: [filler],
        },
        playerTwo: { oblivion: [body, body], hand: [response], deck: [titan, filler] },
      }),
      ids = targets(g),
      changed = g.playerTwo.at(body, "oblivion").instanceId;
    const versions = ids.map((id) => g.state.cards[id].objectVersion);
    g.run(command(g, ids));
    g.playerTwo.respond(response, mode === "protection" ? undefined : g.state.cards[changed]);
    settle(g);
    for (const id of ids)
      expect(g.state.cards[id].zone).toBe(
        mode === "banish" && id === changed ? "banished" : "oblivion",
      );
    expect(g.state.moveLog.some((l) => l.type === "effect.shuffle")).toBe(false);
    expect(g.playerOne.zone(endless)).toBe("oblivion");
    expect(
      g.playerOne.instances(body).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(0);
    if (mode === "round-trip")
      expect(g.state.cards[changed].objectVersion).not.toBe(versions[ids.indexOf(changed)]);
  },
);
it.each([false, true])(
  "Endless Cycle shuffles all four distinct cards into their owners' decks after JSON (Manifest: %s)",
  (manifest) => {
    const g = Spec.fromFixture({
        playerOne: {
          hand: [endless],
          resource: [body, body],
          oblivion: [body, body],
          deck: [filler, filler, filler, filler, filler],
        },
        playerTwo: { oblivion: [body, body], deck: [filler] },
      }),
      ids = targets(g);
    g.run(command(g, ids, manifest));
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    settle(saved);
    for (const id of ids) {
      expect(saved.state.cards[id].zone).toBe("deck");
      expect(saved.state.deckOrder[saved.state.cards[id].owner]).toContain(id);
    }
    expect(saved.state.moveLog.filter((l) => l.type === "effect.shuffle")).toHaveLength(2);
    expect(saved.state.manifestedThisTurn["player-one"]).toBe(manifest);
    expect(
      saved.playerOne.instances(body).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(manifest ? 2 : 0);
    expect(saved.playerOne.instances(filler).filter((c) => c.zone === "oblivion")).toHaveLength(
      manifest ? 4 : 0,
    );
  },
);
it.each(["short", "duplicate", "hand", "payment-target"])(
  "Manifest rejects invalid Endless targets before diminishing: %s",
  (mode) => {
    const g = Spec.fromFixture({
        playerOne: {
          hand: [endless, body],
          oblivion: [body, body, body, body],
          deck: [filler, filler, filler, filler],
        },
      }),
      ids = targets(g);
    if (mode === "short") ids.pop();
    if (mode === "duplicate") ids[3] = ids[0];
    if (mode === "hand") ids[3] = g.playerOne.at(body, "hand").instanceId;
    if (mode === "payment-target") ids[3] = g.playerOne.at(filler, "deck").instanceId;
    const before = structuredClone(g.state);
    expect(g.fail(command(g, ids, true))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("negating Endless Cycle preserves its paid Manifest and prevents a second named play this turn", () => {
  const negate = action({
    id: "endless-negate",
    name: "Negate",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "negate" }],
  });
  const g = Spec.fromFixture({
      definitions: [negate],
      playerOne: {
        hand: [endless, endless],
        oblivion: [body, body, body, body],
        resource: [body, body],
        deck: [filler, filler, filler, filler],
      },
      playerTwo: { hand: [negate] },
    }),
    ids = targets(g);
  g.run(command(g, ids, true));
  g.playerTwo.respond(negate);
  settle(g);
  expect(ids.every((id) => g.state.cards[id].zone === "oblivion")).toBe(true);
  expect(g.state.manifestedThisTurn["player-one"]).toBe(true);
  expect(g.playerOne.instances(filler).filter((c) => c.zone === "oblivion")).toHaveLength(4);
  const before = structuredClone(g.state);
  expect(g.fail(command(g, ids))).toContain("only play one");
  expect(g.state).toEqual(before);
});
it("a movement guard does not invalidate legal targets or prevent the other owner's shuffle", () => {
  const hero = contender({
    id: "endless-guard",
    name: "Guard",
    colors: [],
    affiliation: "alpha",
    health: 30,
    attack: 0,
    defense: 0,
    abilities: [
      {
        kind: "static",
        text: "Your Oblivion cards cannot move to a deck.",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          destinations: ["deck"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
      definitions: [hero],
      playerOne: {
        contender: hero,
        hand: [endless],
        resource: [body, body],
        oblivion: [body, body],
      },
      playerTwo: { oblivion: [body, body] },
    }),
    ids = targets(g);
  g.run(command(g, ids));
  settle(g);
  for (const id of ids)
    expect(g.state.cards[id].zone).toBe(
      g.state.cards[id].owner === "player-one" ? "oblivion" : "deck",
    );
  expect(g.state.moveLog.filter((l) => l.type === "effect.shuffle")).toHaveLength(1);
});
