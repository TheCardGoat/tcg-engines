import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcContenderCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const hero: AcContenderCard = {
  id: "shared-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 1,
  defense: 0,
};
const blue: AcActionCard = {
  id: "shared-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const pool: AcActionCard = {
  ...blue,
  id: "shared-pool",
  name: "Shared Barrier",
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "non-clash", duration: "endOfTurn" },
  ],
};
const any: AcActionCard = {
  ...pool,
  id: "shared-any",
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "any", duration: "endOfTurn" },
  ],
};
const clashOnly: AcActionCard = {
  ...pool,
  id: "shared-clash-only",
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "clash", duration: "endOfTurn" },
  ],
};
const zero: AcActionCard = {
  ...pool,
  id: "shared-zero",
  effects: [
    { type: "preventNextGlobalDamage", amount: 0, damageType: "any", duration: "endOfTurn" },
  ],
};
const chosen = { type: "contender", controller: "any", chosen: true } as const;
const one: AcActionCard = {
  ...blue,
  id: "shared-one",
  effects: [{ type: "dealDamage", target: chosen, amount: 1, damageType: "non-clash" }],
};
const four: AcActionCard = {
  ...one,
  id: "shared-four",
  effects: [{ type: "dealDamage", target: chosen, amount: 4, damageType: "non-clash" }],
};
const protection: AcActionCard = {
  ...blue,
  id: "shared-protection",
  effects: [
    { type: "grantProtection", target: chosen, damageType: "non-clash", duration: "endOfTurn" },
  ],
};
const sweep: AcActionCard = {
  ...blue,
  id: "shared-sweep",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any" },
      amount: 4,
      damageType: "non-clash",
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ],
};
const smallSweep: AcActionCard = {
  ...sweep,
  id: "shared-small-sweep",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any" },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
function fixture() {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, blue, pool, any, clashOnly, zero, one, four, protection, sweep, smallSweep],
    playerOne: {
      contender: hero,
      hand: [pool, pool, any, clashOnly, zero, one, one, one, four, protection, sweep, smallSweep],
      deck: [blue, blue],
    },
    playerTwo: { contender: hero, hand: [four], deck: [blue, blue] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function cast(g: Spec, card: AcActionCard) {
  g.playerOne.play(card);
  settle(g);
}
it("spends one total across successive damage recipients on either side", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(one, g.playerOne.contender());
  settle(g);
  expect(g.playerOne.health()).toBe(30);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(28);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("does not reset the remaining total for a later damage source", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(one, g.playerTwo.contender());
  settle(g);
  g.playerOne.play(one, g.playerTwo.contender());
  settle(g);
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(27);
});
it("does not consume a clash-only barrier on non-clash damage", () => {
  const g = fixture();
  cast(g, clashOnly);
  g.playerOne.play(one, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(29);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("an any-damage pool applies to non-clash damage", () => {
  const g = fixture();
  cast(g, any);
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(29);
});
it("zero prevention creates no spendable barrier", () => {
  const g = fixture();
  cast(g, zero);
  expect(g.state.sharedDamageBarriers).toEqual([]);
});
it("unlimited protection leaves the shared finite amount unspent", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(protection, g.playerTwo.contender());
  settle(g);
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected prevention choice");
  const option = choice.options.find((o) => o.label === "Damage protection");
  if (!option) throw new Error("Missing full protection");
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("overlapping shared totals remain separate and are each spent once", () => {
  const g = fixture();
  cast(g, pool);
  cast(g, pool);
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([0, 2]);
  expect(new Set(g.state.sharedDamageBarriers.map((b) => b.id)).size).toBe(2);
});
it("preserves the remaining shared total after saving", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(one, g.playerOne.contender());
  settle(g);
  const loaded = Spec.fromState(structuredClone(g.state));
  loaded.playerOne.play(four, loaded.playerTwo.contender());
  settle(loaded);
  expect(loaded.playerTwo.health()).toBe(28);
  expect(loaded.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("expires the pool at turn end even though its source already left Standby", () => {
  const g = fixture();
  cast(g, pool);
  expect(g.playerOne.at(pool, "oblivion")).toBeDefined();
  g.playerOne.endTurn();
  expect(g.state.sharedDamageBarriers).toEqual([]);
  g.playerTwo.turn("skip");
  g.playerTwo.play(four, g.playerOne.contender());
  settle(g);
  expect(g.playerOne.health()).toBe(26);
});
it("writes public prevention logs with the shared source and actual amount", () => {
  const g = fixture();
  cast(g, pool);
  const first = g.state.moveLog.length;
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "Shared Barrier prevents 3 non-clash damage to Hero." },
  ]);
});

function allocate(g: Spec, division: Record<string, number>) {
  const choice = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, division });
  settle(g);
}
it("chooses shared prevention before simultaneous damage and resumes the following effect once", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(sweep);
  settle(g);
  const p1 = g.playerOne.contender().instanceId;
  const p2 = g.playerTwo.contender().instanceId;
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "division",
    playerId: "player-one",
    total: 3,
    candidates: [p1, p2],
  });
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([30, 30]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
  const hand = g.playerOne.handCount();
  allocate(g, { [p1]: 1, [p2]: 2 });
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([27, 28]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(g.playerOne.handCount()).toBe(hand + 1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("can spend the entire shared amount on a single recipient", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(sweep);
  settle(g);
  allocate(g, { [g.playerTwo.contender().instanceId]: 3 });
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([26, 29]);
});
it("rejects invalid shared allocations without spending prevention or dealing damage", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(sweep);
  settle(g);
  const choice = g.state.pendingChoices[0];
  const p1 = g.playerOne.contender().instanceId;
  const p2 = g.playerTwo.contender().instanceId;
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: choice.id,
    division: { [p1]: 3 },
  });
  for (const division of [
    {},
    { [p1]: 2 },
    { [p1]: 4 },
    { [p1]: 0, [p2]: 3 },
    { [p1]: -1, [p2]: 4 },
    { [p1]: 1.5, [p2]: 1.5 },
    { unknown: 3 },
  ]) {
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: choice.id, division });
    expect(g.state).toEqual(before);
  }
});
it("saves a pending allocation and its following draw", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(sweep);
  settle(g);
  const loaded = Spec.fromState(structuredClone(g.state));
  const hand = loaded.playerOne.handCount();
  allocate(loaded, { [loaded.playerTwo.contender().instanceId]: 3 });
  expect([loaded.playerOne.health(), loaded.playerTwo.health()]).toEqual([26, 29]);
  expect(loaded.playerOne.handCount()).toBe(hand + 1);
  expect(g.playerOne.health()).toBe(30);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("resolves overlapping shared pools before spending either of them", () => {
  const g = fixture();
  cast(g, pool);
  cast(g, pool);
  g.playerOne.play(sweep);
  settle(g);
  const p1 = g.playerOne.contender().instanceId;
  const p2 = g.playerTwo.contender().instanceId;
  allocate(g, { [p1]: 3 });
  expect(g.state.pendingChoices[0]).toMatchObject({ total: 3 });
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([30, 30]);
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([3, 3]);
  allocate(g, { [p1]: 1, [p2]: 2 });
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([30, 28]);
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([0, 0]);
});
it("automatically covers every recipient when the pool is large enough", () => {
  const g = fixture();
  cast(g, pool);
  cast(g, smallSweep);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([30, 30]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
});
it("excludes recipients with full protection from shared allocation", () => {
  const g = fixture();
  cast(g, pool);
  g.playerOne.play(protection, g.playerTwo.contender());
  settle(g);
  cast(g, sweep);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([29, 30]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});

it("uses the remaining incoming damage as each allocation limit", () => {
  const g = fixture();
  cast(g, pool);
  cast(g, pool);
  g.playerOne.play(sweep);
  settle(g);
  const p1 = g.playerOne.contender().instanceId;
  allocate(g, { [p1]: 3 });
  const choice = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    division: { [p1]: 3 },
  });
  expect(g.state).toEqual(before);
});
it("logs the actual split amounts only after accepting the division", () => {
  const g = fixture();
  cast(g, pool);
  const first = g.state.moveLog.length;
  g.playerOne.play(sweep);
  settle(g);
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toHaveLength(0);
  allocate(g, { [g.playerOne.contender().instanceId]: 1, [g.playerTwo.contender().instanceId]: 2 });
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "Shared Barrier prevents 1 non-clash damage to Hero." },
    { public: true, message: "Shared Barrier prevents 2 non-clash damage to Hero." },
  ]);
});

it("an ineligible damage-effect source never receives shared allocation or spends the pool", () => {
  const filtered: AcActionCard = {
    ...pool,
    effects: [
      {
        type: "preventNextGlobalDamage",
        amount: 3,
        damageType: "any",
        duration: "endOfTurn",
        source: { cardTypes: ["clash"], controller: "opponent" },
      },
    ],
  };
  const hit: AcActionCard = {
    ...sweep,
    effects: [
      {
        type: "dealDamage",
        target: { type: "contender", controller: "any" },
        amount: 4,
        damageType: "clash",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, filtered, hit],
    playerOne: { contender: hero, hand: [filtered, hit] },
    playerTwo: { contender: hero },
  });
  cast(g, filtered);
  cast(g, hit);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([26, 26]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("a friendly Action source can spend a typed shared pool on an opposing recipient", () => {
  const filtered: AcActionCard = {
    ...pool,
    effects: [
      {
        type: "preventNextGlobalDamage",
        amount: 3,
        damageType: "any",
        duration: "endOfTurn",
        source: { cardTypes: ["action"], controller: "friendly" },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, filtered, four],
    playerOne: { contender: hero, hand: [filtered, four] },
    playerTwo: { contender: hero },
  });
  cast(g, filtered);
  g.playerOne.play(four, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(29);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("an opposing-source restriction checks the damage dealer rather than its recipient", () => {
  const filtered: AcActionCard = {
    ...pool,
    effects: [
      {
        type: "preventNextGlobalDamage",
        amount: 3,
        damageType: "any",
        duration: "endOfTurn",
        source: { cardTypes: ["action"], controller: "opponent" },
      },
    ],
  };
  const counter: AcActionCard = {
    ...four,
    id: "shared-filter-counter",
    subtype: "quick",
    counterTags: ["counter-play"],
  };
  const g = Spec.fromFixture({
    definitions: [hero, filtered, one, counter],
    playerOne: { contender: hero, hand: [filtered, one] },
    playerTwo: { contender: hero, hand: [counter] },
  });
  cast(g, filtered);
  g.playerOne.play(one, g.playerTwo.contender());
  g.playerTwo.respond(counter, g.playerOne.contender());
  settle(g);
  expect([g.playerOne.health(), g.playerTwo.health()]).toEqual([29, 29]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});

it.each(["friendly", "opponent"] as const)(
  "source restrictions recheck a transferred card's live controller: %s",
  (controller) => {
    const filtered: AcActionCard = {
      ...pool,
      effects: [
        {
          type: "preventNextGlobalDamage",
          amount: 3,
          damageType: "any",
          duration: "endOfTurn",
          source: { cardTypes: ["clash"], controller },
        },
      ],
    };
    const source: AcClashCard = {
      id: "shared-live-source",
      name: "Source",
      cardType: "clash",
      colors: [],
      cost: { total: 0 },
      attack: 0,
      defense: 5,
      abilities: [
        {
          kind: "activated",
          text: "Deal four non-clash damage.",
          cost: { kind: "resources", cost: { total: 0 } },
          effects: [{ type: "dealDamage", target: chosen, amount: 4, damageType: "non-clash" }],
        },
      ],
    };
    const transfer: AcActionCard = {
      ...blue,
      id: "shared-transfer",
      effects: [
        {
          type: "takeControl",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "opponent",
            chosen: true,
          },
        },
      ],
    };
    const g = Spec.fromFixture({
      definitions: [hero, filtered, source, transfer],
      playerOne: { contender: hero, hand: [filtered, transfer] },
      playerTwo: { contender: hero, clash: [source] },
    });
    const card = g.playerTwo.at(source, "clash");
    cast(g, filtered);
    g.playerOne.play(transfer, card);
    settle(g);
    expect(card.controller).toBe("player-one");
    g.playerOne.activate(card, 0, g.playerTwo.contender());
    settle(g);
    expect(g.playerTwo.health()).toBe(controller === "friendly" ? 29 : 26);
    expect(g.state.sharedDamageBarriers[0].remaining).toBe(controller === "friendly" ? 0 : 3);
  },
);
