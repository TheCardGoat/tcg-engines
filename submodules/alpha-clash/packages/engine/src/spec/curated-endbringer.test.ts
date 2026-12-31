import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../index.ts";
import { Spec } from "../testing/index.ts";
const death = getCard("ac-ac2-010");
const harbinger = getCard("ac-ac2-121");
const resource = getCard("ac-ac1-019");
const ally = clashCard({
  id: "endbringer-ally",
  name: "Sendable ally",
  affiliation: "alpha",
  colors: [],
  cost: { total: 1 },
  attack: 1,
  defense: 8,
  keywords: ["safeguard"],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
it("Death's Exclusive rejects playing another copy without paying resources", () => {
  const g = Spec.fromFixture({
    playerOne: {
      clash: [death],
      hand: [death],
      resource: Array.from({ length: 6 }, () => resource),
    },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(death)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("Death declares its recovery target before accepting the optional effect (603.3d)", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [ally],
    playerOne: { clash: [death], oblivion: [ally], deck: [resource, resource] },
    playerTwo: { deck: [resource] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "target",
    candidates: [g.playerOne.at(ally, "oblivion").instanceId],
    triggerTarget: { slot: 0 },
  });
  answer(g, g.playerOne.at(ally, "oblivion").instanceId);
  settle(g);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  answer(g, "no");
  expect(g.playerOne.zone(ally)).toBe("oblivion");
});
const untargetable = clashCard({
  ...ally,
  affiliation: "alpha",
  id: "endbringer-untargetable",
  name: "Untargetable ally",
  abilities: [
    {
      kind: "static",
      text: "Cannot be targeted by an opponent.",
      targetGuard: { target: { type: "self" }, opponentsOnly: true },
    },
  ],
});
it.each(["safeguard", "send-protected"])(
  "Death's mandatory send permits %s but excludes targeting protection (101.2, Appendix C)",
  (selected) => {
    const g = Spec.fromFixture({
      definitions: [ally, untargetable],
      playerOne: { clash: [death], deck: [resource] },
      playerTwo: {
        clash: [{ card: harbinger, ready: false }, ally, untargetable],
        deck: [resource],
      },
    });
    g.playerOne.endTurn();
    settle(g);
    const c = g.state.pendingChoices[0];
    expect(c).toMatchObject({ kind: "modal", playerId: "player-two" });
    if (c?.kind !== "modal") throw new Error("Expected selection");
    expect(c.options.map((o) => o.label)).toEqual([harbinger.name, ally.name]);
    const card = selected === "safeguard" ? ally : harbinger;
    const option = c.options.find((o) => o.label === card.name)!;
    answer(g, option.id);
    expect(g.playerTwo.zone(card)).toBe("oblivion");
    expect(g.playerTwo.zone(untargetable)).toBe("clash");
  },
);
it("Death finishes the opposing turn-start effect when every card has targeting protection", () => {
  const g = Spec.fromFixture({
    definitions: [untargetable],
    playerOne: { clash: [death], deck: [resource] },
    playerTwo: { clash: [untargetable], deck: [resource] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(untargetable)).toBe("clash");
});
it("Death rechecks the Portal after an earlier turn-start trigger closes it (603.4)", () => {
  const closer = clashCard({
    id: "endbringer-closer",
    name: "Portal closer",
    affiliation: "alpha",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 8,
    abilities: [
      {
        kind: "triggered",
        text: "Close the Portal",
        trigger: { event: "startOfTurn" },
        effects: [{ type: "activatePortal" }],
      },
    ],
  });
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [closer, ally],
    playerOne: { clash: [death, closer], oblivion: [ally], deck: [resource, resource] },
    playerTwo: { deck: [resource] },
  });
  g.playerTwo.endTurn();
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal" || !c.triggerOrder) throw new Error("Expected trigger order");
  const o = c.options.find((o) => o.label.includes("Close the Portal"));
  if (!o) throw new Error("Missing closer");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
  answer(g, g.playerOne.at(ally, "oblivion").instanceId);
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(ally)).toBe("oblivion");
});

const cheapHarbinger = clashCard({
  ...ally,
  id: "endbringer-harbinger",
  name: "Harbinger ally",
  affiliation: "harbinger",
  cost: { total: 3 },
  keywords: [],
});
const expensive = clashCard({
  ...ally,
  affiliation: "alpha",
  id: "endbringer-expensive",
  cost: { total: 4 },
});
function recoveryGame(open = true) {
  return Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: open,
    definitions: [ally, cheapHarbinger, expensive],
    playerOne: {
      clash: [death],
      oblivion: [ally, cheapHarbinger, expensive, resource],
      deck: [resource, resource],
    },
    playerTwo: { oblivion: [ally], deck: [resource] },
  });
}
it("Death only declares friendly Clash cards costing at most three", () => {
  const g = recoveryGame();
  g.playerTwo.endTurn();
  settle(g);
  const choice = g.state.pendingChoices[0];
  expect(choice).toMatchObject({ kind: "target" });
  if (choice?.kind !== "target") throw new Error("Expected declaration");
  expect(choice.candidates).toEqual([
    g.playerOne.at(ally, "oblivion").instanceId,
    g.playerOne.at(cheapHarbinger, "oblivion").instanceId,
  ]);
  for (const id of [
    g.playerOne.at(expensive, "oblivion").instanceId,
    g.playerTwo.at(ally, "oblivion").instanceId,
  ]) {
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: id,
      }),
    ).toContain("legal candidate");
    expect(g.state).toEqual(before);
  }
});
it.each([ally, cheapHarbinger])(
  "Death recovers $name ready and only buffs Harbingers for the current turn",
  (card) => {
    const g = recoveryGame();
    const id = g.playerOne.at(card, "oblivion").instanceId;
    g.playerTwo.endTurn();
    settle(g);
    answer(g, id);
    const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    settle(restored);
    answer(restored, "yes");
    const returned = restored.state.cards[id];
    expect(returned).toMatchObject({ zone: "clash", ready: true });
    expect(restored.atk(returned)).toBe(card.attack + (card.affiliation === "harbinger" ? 2 : 0));
    expect(restored.dfn(returned)).toBe(card.defense + (card.affiliation === "harbinger" ? 2 : 0));
    expect(effectiveKeywords(restored.state, id).includes("necrotic")).toBe(
      card.affiliation === "harbinger",
    );
    settle(restored);
    if (restored.state.phase.name === "expansion") restored.playerOne.pass();
    restored.playerOne.endTurn();
    settle(restored);
    expect(restored.atk(returned)).toBe(card.attack);
    expect(restored.dfn(returned)).toBe(card.defense);
    expect(effectiveKeywords(restored.state, id)).not.toContain("necrotic");
  },
);
it("Death has no recovery trigger while the Portal is closed", () => {
  const g = recoveryGame(false);
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(cheapHarbinger)).toBe("oblivion");
});
it("Death removes its recovery trigger when there is no legal target", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [expensive],
    playerOne: { clash: [death], oblivion: [expensive], deck: [resource] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.pendingTriggers).toHaveLength(0);
  expect(g.playerOne.zone(expensive)).toBe("oblivion");
});
it("Death cannot retarget after an earlier trigger banishes the declared card", () => {
  const remover = clashCard({
    ...ally,
    affiliation: "alpha",
    id: "endbringer-remover",
    name: "Oblivion remover",
    abilities: [
      {
        kind: "triggered",
        text: "Banish the Harbinger",
        trigger: { event: "startOfTurn" },
        effects: [
          {
            type: "banish",
            target: { type: "card", zones: ["oblivion"], nameIncludes: "Harbinger ally" },
          },
        ],
      },
    ],
  });
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [remover, cheapHarbinger, ally],
    playerOne: { clash: [death, remover], oblivion: [cheapHarbinger, ally], deck: [resource] },
  });
  const target = g.playerOne.at(cheapHarbinger, "oblivion");
  g.playerTwo.endTurn();
  settle(g);
  const order = g.state.pendingChoices[0];
  if (order?.kind !== "modal" || !order.triggerOrder) throw new Error("Expected trigger order");
  const first = order.options.find((o) => o.label.includes("Banish the Harbinger"));
  if (!first) throw new Error("Missing remover");
  answer(g, first.id);
  answer(g, target.instanceId);
  settle(g);
  // The optional trigger may still ask whether to attempt its effect; it cannot select again.
  if (g.state.pendingChoices[0]?.kind === "option") answer(g, "yes");
  settle(g);
  expect(g.state.cards[target.instanceId].zone).toBe("banished");
  expect(g.playerOne.zone(ally)).toBe("oblivion");
  expect(g.state.cards[target.instanceId].temporaryMods).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a prohibited recovery does not grant the Harbinger bonus in Oblivion", () => {
  const guard = clashCard({
    ...ally,
    affiliation: "alpha",
    id: "endbringer-guard",
    name: "Recovery guard",
    abilities: [
      {
        kind: "static",
        text: "Cards cannot enter the Clash Zone from Oblivion.",
        moveGuard: { target: { type: "card", zones: ["oblivion"] }, destinations: ["clash"] },
      },
    ],
  });
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [guard, cheapHarbinger],
    playerOne: { clash: [death, guard], oblivion: [cheapHarbinger], deck: [resource] },
  });
  const target = g.playerOne.at(cheapHarbinger, "oblivion");
  g.playerTwo.endTurn();
  settle(g);
  answer(g, target.instanceId);
  settle(g);
  answer(g, "yes");
  expect(g.state.cards[target.instanceId].zone).toBe("oblivion");
  expect(g.state.cards[target.instanceId].temporaryMods).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([false, true])(
  "Death overrides a resolved send prohibition and preserves leave replacement (banish: %s)",
  (banish) => {
    const protect = action({
      id: "endbringer-protect",
      name: "Protect",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "preventSendingToOblivion",
          target: { type: "card", zones: ["clash"], chosen: true },
          duration: "permanent",
        },
        ...(banish
          ? [
              {
                type: "banishOnLeave" as const,
                target: { type: "card" as const, zones: ["clash" as const], chosen: true },
              },
            ]
          : []),
      ],
    });
    const g = Spec.fromFixture({
      definitions: [protect, cheapHarbinger],
      playerOne: { clash: [death], hand: [protect], deck: [resource] },
      playerTwo: { clash: [cheapHarbinger], deck: [resource] },
    });
    const target = g.playerTwo.at(cheapHarbinger, "clash");
    g.playerOne.play(protect, target);
    settle(g);
    expect(
      g.state.cards[target.instanceId].temporaryMods.some((m) => m.preventSendingToOblivion),
    ).toBe(true);
    g.playerOne.endTurn();
    settle(g);
    const choice = g.state.pendingChoices[0];
    if (choice?.kind !== "modal") throw new Error("Expected mandatory send selection");
    answer(g, choice.options[0].id);
    expect(g.state.cards[target.instanceId].zone).toBe(banish ? "banished" : "oblivion");
  },
);
