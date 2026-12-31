import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const trugg = getCard("ac-ac6-181"),
  ambush = getCard("ac-ac3-007"),
  black = getCard("ac-ac4-008");
const body = clashCard({
  id: "trugg-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const discarded = clashCard({
  ...body,
  id: "trugg-discarded",
  name: "Discarded",
  affiliation: "discarded",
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
function answer(g: Spec, value: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  let id = value;
  if (c.kind === "option" || c.kind === "modal")
    id = c.options.find((o) => o.label === value)?.id ?? value;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function activate(g: Spec, target = g.playerOne.at(ambush, "oblivion").instanceId) {
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(trugg, "clash").instanceId,
    abilityIndex: 1,
    targetId: target,
  });
  settle(g);
}
function fixture() {
  return Spec.fromFixture({
    portalOpen: true,
    definitions: [body, discarded],
    playerOne: {
      clash: [trugg],
      oblivion: [body, ambush],
      resource: [
        { card: black, ready: false },
        { card: black, ready: false },
      ],
    },
  });
}
it("Trugg allows declining the banish without retrieving or readying anything", () => {
  const g = fixture();
  activate(g);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  answer(g, "No");
  expect(g.playerOne.zone(body)).toBe("oblivion");
  expect(g.playerOne.zone(ambush)).toBe("oblivion");
  expect(g.playerOne.instances(black).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
});
it.each([false, true])(
  "Trugg can return Ambush and independently decline or accept setting it (%s)",
  (set) => {
    const g = fixture(),
      target = g.playerOne.at(ambush, "oblivion").instanceId;
    activate(g);
    answer(g, "Yes");
    answer(g, body.name);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    expect(saved.state.cards[target].zone).toBe("hand");
    answer(saved, set ? "Yes" : "No");
    if (set) {
      const resources = saved.playerOne.instances(black).filter((c) => c.zone === "resource");
      answer(saved, resources[1].instanceId);
      expect(saved.state.cards[target]).toMatchObject({
        zone: "accessory",
        faceDown: true,
        setOnTurn: saved.state.turnNumber,
      });
      expect(resources[0].ready).toBe(false);
      expect(resources[1].ready).toBe(true);
    } else expect(saved.state.cards[target].zone).toBe("hand");
    expect(saved.playerOne.zone(body)).toBe("banished");
  },
);
it("Trugg does not retrieve the same card it banished", () => {
  const g = Spec.fromFixture({
    portalOpen: true,
    playerOne: { clash: [trugg], oblivion: [ambush] },
  });
  activate(g);
  answer(g, "Yes");
  answer(g, ambush.name);
  expect(g.playerOne.zone(ambush)).toBe("banished");
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Trugg returns a non-Ambush Discarded card without offering to set it", () => {
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, discarded],
    playerOne: { clash: [trugg], oblivion: [body, discarded] },
  });
  activate(g, g.playerOne.at(discarded, "oblivion").instanceId);
  answer(g, "Yes");
  answer(g, body.name);
  expect(g.playerOne.zone(discarded)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Trugg does not offer an impossible banish when all Oblivion cards are protected", () => {
  const ward = clashCard({
    ...body,
    id: "trugg-ward",
    name: "Ward",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "No banish",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          destinations: ["banished"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [ward],
    playerOne: { clash: [trugg, ward], oblivion: [ambush] },
  });
  activate(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(ambush)).toBe("oblivion");
});
it("Trugg's banish picker excludes protected cards and preserves the declared return target", () => {
  const ward = clashCard({
    ...body,
    id: "trugg-ward-one",
    name: "Ward",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "No banishing the body",
        moveGuard: {
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            exactNames: [body.name],
          },
          destinations: ["banished"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, discarded, ward],
    playerOne: { clash: [trugg, ward], oblivion: [body, discarded, ambush] },
  });
  activate(g);
  answer(g, "Yes");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw Error("Expected selection");
  expect(c.options.map((o) => o.label)).not.toContain(body.name);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerOne.at(body, "oblivion").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  answer(g, discarded.name);
  answer(g, "No");
  expect(g.playerOne.zone(ambush)).toBe("hand");
  expect(g.playerOne.zone(discarded)).toBe("banished");
});
it.each(["closed", "opposing", "wrong-affiliation", "wrong-zone"])(
  "Trugg rejects illegal activation (%s) without mutation",
  (kind) => {
    const g = Spec.fromFixture({
      portalOpen: kind !== "closed",
      definitions: [body],
      playerOne: { clash: [trugg], oblivion: [ambush, body], hand: [ambush] },
      playerTwo: { oblivion: [ambush] },
    });
    const target =
        kind === "opposing"
          ? g.playerTwo.at(ambush, "oblivion")
          : kind === "wrong-affiliation"
            ? g.playerOne.at(body, "oblivion")
            : kind === "wrong-zone"
              ? g.playerOne.at(ambush, "hand")
              : g.playerOne.at(ambush, "oblivion"),
      before = structuredClone(g.state);
    expect(
      g.fail({
        type: "activateAbility",
        playerId: "player-one",
        cardId: g.playerOne.at(trugg, "clash").instanceId,
        abilityIndex: 1,
        targetId: target.instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("a protected returned Ambush cannot offer setting or ready a resource", () => {
  const ward = clashCard({
    ...body,
    id: "trugg-set-ward",
    name: "Ward",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "No setting",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["hand"] },
          destinations: ["accessory"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, ward],
    playerOne: {
      clash: [trugg, ward],
      oblivion: [body, ambush],
      resource: [{ card: black, ready: false }],
    },
  });
  activate(g);
  answer(g, "Yes");
  answer(g, body.name);
  expect(g.playerOne.zone(ambush)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(black, "resource").ready).toBe(false);
});
it("Trugg preserves the declared second duplicate while banishing the first through JSON", () => {
  const g = Spec.fromFixture({
      portalOpen: true,
      playerOne: { clash: [trugg], oblivion: [ambush, ambush] },
    }),
    ids = g.playerOne.instances(ambush).map((c) => c.instanceId);
  activate(g, ids[1]);
  answer(g, "Yes");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, ambush.name);
  answer(saved, "No");
  expect(saved.state.cards[ids[0]].zone).toBe("banished");
  expect(saved.state.cards[ids[1]].zone).toBe("hand");
});
it("preventing Trugg's return leaves the banish paid but offers no Ambush set", () => {
  const ward = clashCard({
    ...body,
    id: "trugg-return-ward",
    name: "Ward",
    affiliation: "alpha",
    abilities: [
      {
        kind: "static",
        text: "No return",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          destinations: ["hand"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, ward],
    playerOne: { clash: [trugg, ward], oblivion: [body, ambush] },
  });
  activate(g);
  answer(g, "Yes");
  answer(g, body.name);
  expect(g.playerOne.zone(body)).toBe("banished");
  expect(g.playerOne.zone(ambush)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["defeat", "sendToOblivion", "banish"] as const)(
  "Trugg diminishes each player's top card only when defeated (%s)",
  (type) => {
    const remove = action({
      id: "trugg-removal",
      name: "Removal",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [{ type, target: { type: "card", zones: ["clash"], chosen: true } }],
    });
    const g = Spec.fromFixture({
        definitions: [body, remove],
        playerOne: { hand: [remove], clash: [trugg], deck: [body, black] },
        playerTwo: { deck: [body, black] },
      }),
      one = g.state.deckOrder["player-one"][0],
      two = g.state.deckOrder["player-two"][0];
    g.playerOne.play(remove, g.playerOne.at(trugg, "clash"));
    settle(g);
    expect(g.state.cards[one].zone).toBe(type === "defeat" ? "oblivion" : "deck");
    expect(g.state.cards[two].zone).toBe(type === "defeat" ? "oblivion" : "deck");
  },
);
it.each([false, true])(
  "Trugg's Action is once per turn even when the optional banish is declined (%s)",
  (accept) => {
    const g = Spec.fromFixture({
      portalOpen: true,
      definitions: [body, discarded],
      playerOne: {
        clash: [{ card: trugg, ready: false }],
        oblivion: [body, body, discarded, discarded],
      },
    });
    const targets = g.playerOne.instances(discarded).map((c) => c.instanceId);
    activate(g, targets[0]);
    answer(g, accept ? "Yes" : "No");
    if (accept) answer(g, body.name);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state))),
      before = structuredClone(saved.state);
    expect(
      saved.fail({
        type: "activateAbility",
        playerId: "player-one",
        cardId: saved.playerOne.at(trugg, "clash").instanceId,
        abilityIndex: 1,
        targetId: targets[1],
      }),
    ).toContain("already been activated");
    expect(saved.state).toEqual(before);
    saved.playerOne.endTurn();
    saved.playerTwo.turn("skip");
    saved.playerTwo.endTurn();
    saved.playerOne.turn("skip");
    activate(saved, targets[1]);
    answer(saved, "Yes");
    answer(saved, body.name);
    expect(saved.state.cards[targets[1]].zone).toBe("hand");
  },
);
it.each([false, true])("Trugg pays four resources including two black (%s)", (valid) => {
  const green = getCard("ac-ac2-025"),
    g = Spec.fromFixture({
      playerOne: { hand: [trugg], resource: [black, valid ? black : green, green, green] },
    }),
    before = structuredClone(g.state);
  if (valid) {
    g.playerOne.play(trugg);
    settle(g);
    expect(g.playerOne.zone(trugg)).toBe("clash");
  } else {
    expect(g.playerOne.playFail(trugg)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
