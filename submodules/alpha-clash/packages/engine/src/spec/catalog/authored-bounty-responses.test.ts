import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const gunned = getCard("ac-ac5-110");
const feels = getCard("ac-ac5-117");
const blue: AcActionCard = {
  id: "bounty-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "bounty-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 3 },
  attack: 1,
  defense: 8,
};
const relic: AcAccessoryCard = {
  id: "bounty-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "bounty-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const chosen = { type: "card", zones: ["clash", "accessory"], chosen: true } as const;
const bounce: AcActionCard = {
  ...blue,
  id: "bounty-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play", "counter-trap"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const reenter: AcActionCard = {
  ...bounce,
  id: "bounty-reenter",
  name: "Reenter",
  effects: [
    { type: "returnToHand", target: chosen },
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["hand"], exactNames: ["Body"] },
      destination: "clash",
    },
  ],
};
const strip: AcActionCard = {
  ...bounce,
  id: "bounty-strip",
  name: "Strip",
  effects: [{ type: "addCounters", target: chosen, counter: "collection", amount: -2 }],
};
const stripBounty: AcActionCard = {
  ...strip,
  id: "bounty-strip-bounty",
  name: "Strip Bounty",
  effects: [{ type: "addCounters", target: chosen, counter: "bounty", amount: -1 }],
};
const engage: AcActionCard = {
  ...bounce,
  id: "bounty-engage",
  name: "Engage",
  effects: [{ type: "engage", target: chosen }],
};
const safeguard: AcActionCard = {
  ...bounce,
  id: "bounty-safeguard",
  name: "Safeguard",
  effects: [{ type: "gainKeyword", target: chosen, keyword: "safeguard", duration: "endOfTurn" }],
};
const steal: AcActionCard = {
  ...bounce,
  id: "bounty-steal",
  name: "Steal",
  effects: [{ type: "takeControl", target: chosen }],
};
const negate: AcActionCard = {
  ...bounce,
  id: "bounty-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const discovered: AcActionCard = {
  ...blue,
  id: "bounty-discovered",
  name: "Discover",
  abilities: [
    {
      kind: "triggered",
      text: "Discover: Draw one card.",
      trigger: { event: "diminished" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function fixture(target = body, collection = 2, ready = true, bounty = 1, setOnTurn = 1) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      blue,
      target,
      relic,
      weapon,
      bounce,
      reenter,
      strip,
      stripBounty,
      engage,
      safeguard,
      steal,
      negate,
      discovered,
    ],
    playerOne: {
      clash: [{ card: target, ready }],
      hand: [blue, bounce, reenter, strip, stripBounty, engage, safeguard, steal, negate],
      accessory: [relic],
      deck: [discovered, blue, blue],
    },
    playerTwo: {
      clash: [{ card: target, ready }],
      hand: [feels],
      accessory: [relic, weapon, { card: gunned, faceDown: true, setOnTurn }],
      resource: [blue, blue],
      deck: [blue, blue, blue],
    },
  });
  for (const c of g.instances(target)) c.counters.bounty = bounty;
  for (const c of g.instances(relic)) {
    c.counters.collection = collection;
    c.counters.streak = 3;
  }
  g.playerTwo.at(weapon, "accessory").counters.collection = 2;
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.play(blue);
}
function trap(g: Spec, friendly = false) {
  g.playerTwo.respond(gunned, (friendly ? g.playerTwo : g.playerOne).at(body, "clash"));
}
function quick(g: Spec, target = body) {
  g.playerTwo.respond(feels, g.playerTwo.at(relic, "accessory"), [g.playerOne.at(target, "clash")]);
}
function resources(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it("uses both printed faces and retains the conditional Trap instruction", () => {
  expect(gunned).toMatchObject({
    cardType: "accessory",
    subtype: "trap",
    cost: { total: 1, pips: { blue: 1 } },
    counterTags: ["counter-play"],
  });
  expect(gunned.text).toContain("If you do, that player diminishes one card.");
  expect(feels).toMatchObject({
    cardType: "action",
    subtype: "quick",
    cost: { total: 2, pips: { blue: 1 } },
    counterTags: ["counter-play"],
  });
});
it("Gunned Down engages an opposing Bounty Clash and diminishes its controller's deck", () => {
  const g = fixture();
  const deck = [...g.state.deckOrder["player-one"]];
  start(g);
  trap(g);
  settle(g);
  expect(g.playerOne.at(body, "clash").ready).toBe(false);
  expect(g.state.cards[deck[0]].zone).toBe("oblivion");
  // The diminished card's Discover draws the next card, after the Trap resolves.
  expect(g.state.cards[deck[1]].zone).toBe("hand");
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
  expect(g.playerTwo.at(gunned, "oblivion")).toBeDefined();
  expect(resources(g)).toBe(1);
});
it("Gunned Down can engage a friendly Clash and diminishes the friendly deck", () => {
  const g = fixture();
  const top = g.state.deckOrder["player-two"][0];
  start(g);
  trap(g, true);
  settle(g);
  expect(g.playerTwo.at(body, "clash").ready).toBe(false);
  expect(g.state.cards[top].zone).toBe("oblivion");
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("Gunned Down does not diminish when its target was already engaged", () => {
  const g = fixture(body, 2, false);
  start(g);
  trap(g);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it.each(["missing-bounty", "safeguard", "wrong-type", "set-this-turn"] as const)(
  "Gunned Down rejects %s before payment",
  (problem) => {
    const actual = problem === "safeguard" ? { ...body, keywords: ["safeguard"] as const } : body;
    const g = fixture(
      actual,
      2,
      true,
      problem === "missing-bounty" ? 0 : 1,
      problem === "set-this-turn" ? 3 : 1,
    );
    start(g);
    const before = structuredClone(g.state);
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(gunned, "accessory").instanceId,
      targetId:
        problem === "wrong-type"
          ? g.playerOne.at(relic, "accessory").instanceId
          : g.playerOne.at(actual, "clash").instanceId,
    });
    expect(g.state).toEqual(before);
  },
);
it.each(["gone", "engaged", "no-bounty", "protected", "new-object", "negated"] as const)(
  "Gunned Down does not diminish after its target is %s",
  (change) => {
    const g = fixture();
    start(g);
    trap(g);
    const response = {
      gone: bounce,
      engaged: engage,
      "no-bounty": stripBounty,
      protected: safeguard,
      "new-object": reenter,
      negated: negate,
    }[change];
    g.playerOne.respond(response, g.playerOne.at(body, "clash"));
    settle(g);
    expect(g.state.deckOrder["player-one"]).toHaveLength(3);
  },
);
it("Gunned Down follows the current target controller", () => {
  const g = fixture();
  const top = g.state.deckOrder["player-one"][0];
  start(g);
  trap(g, true);
  g.playerOne.respond(steal, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.state.cards[top].zone).toBe("oblivion");
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
});
it.each([0, 1, 2, 4] as const)(
  "Bad Feels removes up to two Collection Counters from a Relic with %s",
  (count) => {
    const g = fixture(body, count);
    start(g);
    quick(g);
    settle(g);
    const c = g.playerTwo.at(relic, "accessory");
    expect(c.counters.collection).toBe(Math.max(0, count - 2));
    expect(c.counters.streak).toBe(3);
    expect(g.playerOne.at(body, count >= 2 ? "hand" : "clash")).toBeDefined();
    expect(g.playerTwo.at(feels, "oblivion")).toBeDefined();
    expect(resources(g)).toBe(0);
  },
);
it.each(["enemy-relic", "weapon", "too-costly", "safeguard", "missing-second"] as const)(
  "Bad Feels rejects %s before payment or removal",
  (problem) => {
    const actual =
      problem === "too-costly"
        ? { ...body, cost: { total: 4 } }
        : problem === "safeguard"
          ? { ...body, keywords: ["safeguard"] as const }
          : body;
    const g = fixture(actual);
    start(g);
    const before = structuredClone(g.state);
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(feels, "hand").instanceId,
      targetId:
        problem === "enemy-relic"
          ? g.playerOne.at(relic, "accessory").instanceId
          : problem === "weapon"
            ? g.playerTwo.at(weapon, "accessory").instanceId
            : g.playerTwo.at(relic, "accessory").instanceId,
      targetIds: problem === "missing-second" ? [] : [g.playerOne.at(actual, "clash").instanceId],
    });
    expect(g.state).toEqual(before);
  },
);
it("Bad Feels ignores other counter names when Collection Counters are insufficient", () => {
  const g = fixture(body, 1);
  start(g);
  quick(g);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(relic, "accessory").counters.streak).toBe(3);
});
it.each(["gone-relic", "lost-counters", "changed-controller", "negated"] as const)(
  "Bad Feels does not return a Clash after %s",
  (change) => {
    const g = fixture();
    start(g);
    quick(g);
    const response = {
      "gone-relic": bounce,
      "lost-counters": strip,
      "changed-controller": steal,
      negated: negate,
    }[change];
    g.playerOne.respond(response, g.playerTwo.at(relic, "accessory"));
    settle(g);
    expect(g.playerOne.at(body, "clash")).toBeDefined();
  },
);
it.each(["gone", "protected", "new-object"] as const)(
  "Bad Feels still removes counters when its second target becomes %s",
  (change) => {
    const g = fixture();
    start(g);
    quick(g);
    g.playerOne.respond(
      { gone: bounce, protected: safeguard, "new-object": reenter }[change],
      g.playerOne.at(body, "clash"),
    );
    settle(g);
    expect(g.playerTwo.at(relic, "accessory").counters.collection).toBe(0);
    expect(g.playerOne.at(body, change === "gone" ? "hand" : "clash")).toBeDefined();
  },
);
it("Bad Feels can return a friendly Clash", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(feels, g.playerTwo.at(relic, "accessory"), [g.playerTwo.at(body, "clash")]);
  settle(g);
  expect(g.playerTwo.at(body, "hand")).toBeDefined();
  expect(g.playerOne.at(body, "clash")).toBeDefined();
});
it("Bad Feels returns a controlled Clash to its owner's hand", () => {
  const g = fixture();
  start(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerTwo.respond(feels, g.playerTwo.at(relic, "accessory"), [target]);
  g.playerOne.respond(steal, target);
  settle(g);
  expect(g.state.cards[target.instanceId].zone).toBe("hand");
  expect(g.state.cards[target.instanceId].controller).toBe("player-two");
  expect(g.state.cards[target.instanceId].owner).toBe("player-two");
});
it.each(["trap", "quick"] as const)(
  "keeps declared targets through a saved %s response",
  (kind) => {
    const g = fixture();
    start(g);
    if (kind === "trap") trap(g);
    else quick(g);
    const saved = Spec.fromState(structuredClone(g.state));
    settle(saved);
    if (kind === "trap") expect(saved.playerOne.at(body, "clash").ready).toBe(false);
    else {
      expect(saved.playerOne.at(body, "hand")).toBeDefined();
      expect(saved.playerTwo.at(relic, "accessory").counters.collection).toBe(0);
    }
  },
);

it("Gunned Down can engage when the affected deck is empty", () => {
  const g = fixture();
  const state = structuredClone(g.state);
  for (const id of state.deckOrder["player-two"]) state.cards[id].zone = "oblivion";
  state.deckOrder["player-two"] = [];
  const saved = Spec.fromState(state);
  start(saved);
  trap(saved, true);
  settle(saved);
  expect(saved.playerTwo.at(body, "clash").ready).toBe(false);
  expect(saved.state.phase.name).not.toBe("complete");
});
it.each(["trap", "quick"] as const)(
  "rejects an unaffordable %s without changing targets or counters",
  (kind) => {
    const g = fixture();
    start(g);
    const state = structuredClone(g.state);
    for (const c of Object.values(state.cards))
      if (c.controller === "player-two" && c.zone === "resource") c.ready = false;
    const saved = Spec.fromState(state);
    const before = structuredClone(saved.state);
    saved.fail({
      type: "respond",
      playerId: "player-two",
      cardId: saved.playerTwo.at(
        kind === "trap" ? gunned : feels,
        kind === "trap" ? "accessory" : "hand",
      ).instanceId,
      targetId:
        kind === "trap"
          ? saved.playerOne.at(body, "clash").instanceId
          : saved.playerTwo.at(relic, "accessory").instanceId,
      targetIds: kind === "trap" ? [] : [saved.playerOne.at(body, "clash").instanceId],
    });
    expect(saved.state).toEqual(before);
  },
);
it.each(["trap", "quick"] as const)("rejects a %s during Counter - Attack", (kind) => {
  const g = fixture();
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(kind === "trap" ? gunned : feels, kind === "trap" ? "accessory" : "hand")
      .instanceId,
    targetId:
      kind === "trap"
        ? g.playerOne.at(body, "clash").instanceId
        : g.playerTwo.at(relic, "accessory").instanceId,
    targetIds: kind === "trap" ? [] : [g.playerOne.at(body, "clash").instanceId],
  });
  expect(g.state).toEqual(before);
});
