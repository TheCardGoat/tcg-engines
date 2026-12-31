import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcClashgroundCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const pestilence = getCard("ac-sotv-011");
const hero: AcContenderCard = {
  id: "growing-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const plague: AcContenderCard = {
  ...hero,
  id: "growing-plague",
  name: "Pestilence, Hero",
  affiliation: "harbinger",
};
const resource: AcActionCard = {
  id: "growing-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "growing-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 8,
};
const discardedBody: AcClashCard = {
  ...body,
  id: "growing-discarded-body",
  name: "Discarded Body",
};
const harbinger: AcClashCard = {
  ...body,
  id: "growing-harbinger",
  name: "Harbinger",
  affiliation: "harbinger",
};
const fortified: AcClashCard = {
  ...body,
  id: "growing-fortified",
  name: "Fortified",
  keywords: ["fortitude"],
};
const ground: AcClashgroundCard = {
  id: "growing-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 2 },
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Draw one",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const old: AcClashgroundCard = {
  ...ground,
  id: "growing-old",
  name: "Old",
  cost: { total: 0 },
  abilities: [],
};
const costly: AcClashgroundCard = {
  ...ground,
  id: "growing-costly",
  name: "Costly",
  cost: { total: 4 },
  abilities: [],
};
const cancel: AcActionCard = {
  ...resource,
  id: "growing-cancel",
  name: "Cancel Enter",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    { type: "negateEnterEffects", target: { type: "card", zones: ["standby"], chosen: true } },
  ],
};
function fixture(cost = 2, contender = hero) {
  const chosen = { ...ground, cost: { total: cost } };
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      plague,
      resource,
      body,
      harbinger,
      fortified,
      discardedBody,
      chosen,
      old,
      costly,
      cancel,
    ],
    playerOne: {
      contender,
      hand: [pestilence, chosen],
      clash: [body, harbinger, fortified],
      resource: Array.from({ length: 6 }, () => resource),
      oblivion: [chosen, costly, discardedBody],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [cancel],
      clash: [body, harbinger, fortified],
      clashground: [old],
      oblivion: [chosen],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.resolveTriggerTargets();
}
function enter(g: Spec) {
  g.playerOne.play(pestilence, g.playerOne.at(ground, "oblivion"));
  settle(g);
}
it.each([0, 1, 2, 3])(
  "recovers a cost-%i Clashground and applies its negative printed cost to all Clash cards",
  (cost) => {
    const g = fixture(cost);
    const target = g.playerOne.at(ground, "oblivion"),
      active = g.playerTwo.at(old, "clashground");
    enter(g);
    expect(g.zone(target)).toBe("clashground");
    expect(g.state.cards[target.instanceId]?.ready).toBe(true);
    expect(g.state.cards[target.instanceId]?.controller).toBe("player-one");
    expect(g.zone(active)).toBe("oblivion");
    expect(g.state.oblivionOrder["player-two"]).toContain(active.instanceId);
    expect(Object.values(g.state.cards).filter((c) => c.zone === "clashground")).toHaveLength(1);
    expect(g.playerOne.atk(body)).toBe(5 - cost);
    expect(g.playerOne.dfn(body)).toBe(8 - cost);
    expect(g.playerTwo.atk(body)).toBe(5 - cost);
    expect(g.playerTwo.dfn(body)).toBe(8 - cost);
    expect(g.playerOne.atk(fortified)).toBe(5 - cost);
    expect(g.playerTwo.atk(fortified)).toBe(5);
    expect(g.playerOne.handCount()).toBe(2); // remaining Ground plus the recovered Ground's Enter draw
    expect(g.state.cardsPlayedThisTurn["player-one"].clashground ?? 0).toBe(0);
    expect(g.zone(g.playerOne.at(pestilence, cost === 3 ? "oblivion" : "clash"))).toBe(
      cost === 3 ? "oblivion" : "clash",
    );
  },
);
it.each(["cost four", "opposing Oblivion", "friendly hand", "Clash card"])(
  "rejects %s at Enter target declaration without mutation",
  (kind) => {
    const g = fixture();
    const target =
      kind === "cost four"
        ? g.playerOne.at(costly, "oblivion")
        : kind === "opposing Oblivion"
          ? g.playerTwo.at(ground, "oblivion")
          : kind === "friendly hand"
            ? g.playerOne.at(ground, "hand")
            : g.playerOne.at(discardedBody, "oblivion");
    g.playerOne.play(pestilence);
    while (g.state.responseWindow && !g.state.pendingChoices.length)
      g.asPlayer(g.state.responseWindow.openFor).passRound();
    const choice = g.state.pendingChoices[0];
    if (choice.kind !== "target") throw new Error("Expected Enter declaration");
    const before = structuredClone(g.state);
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: target.instanceId,
    });
    expect(g.state).toEqual(before);
  },
);
it("declares the printed recovery target after Pestilence enters", () => {
  const g = fixture();
  g.playerOne.play(pestilence);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  const choice = g.state.pendingChoices[0];
  expect(choice.kind).toBe("target");
  expect(g.playerOne.zone(pestilence)).toBe("clash");
  expect(g.playerOne.at(ground, "oblivion")).toBeDefined();
  g.resolveTriggerTargets();
  expect(g.playerOne.at(ground, "clashground")).toBeDefined();
});
it("the reduction expires at the end of the turn while the recovered Clashground remains", () => {
  const g = fixture();
  enter(g);
  expect(g.playerOne.dfn(body)).toBe(6);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(body)).toBe(5);
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.dfn(body)).toBe(8);
  expect(g.playerOne.at(ground, "clashground")).toBeDefined();
});
it("the declared recovery and cost binding survive saving before resolution", () => {
  const g = fixture();
  g.playerOne.play(pestilence, g.playerOne.at(ground, "oblivion"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.at(ground, "clashground")).toBeDefined();
  expect(saved.playerOne.dfn(body)).toBe(6);
  expect(g.playerOne.dfn(body)).toBe(8);
});
it("negating Enter leaves the old Clashground and all stats unchanged", () => {
  const g = fixture();
  const incoming = g.playerOne.play(pestilence, g.playerOne.at(ground, "oblivion"));
  g.playerTwo.respond(cancel, incoming);
  settle(g);
  expect(g.playerTwo.at(old, "clashground")).toBeDefined();
  expect(g.playerOne.at(ground, "oblivion")).toBeDefined();
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.dfn(body)).toBe(8);
  expect(g.playerOne.handCount()).toBe(1);
});
it("Pestilence's Contender condition grants friendly Harbingers Fortitude but does not prevent friendly reductions", () => {
  const g = fixture(2, plague);
  enter(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(harbinger, "clash").instanceId)).toContain(
    "fortitude",
  );
  expect(effectiveKeywords(g.state, g.playerOne.at(pestilence, "clash").instanceId)).toContain(
    "fortitude",
  );
  expect(effectiveKeywords(g.state, g.playerOne.contender().instanceId)).toContain("fortitude");
  expect(effectiveKeywords(g.state, g.playerOne.at(body, "clash").instanceId)).not.toContain(
    "fortitude",
  );
  expect(effectiveKeywords(g.state, g.playerTwo.at(harbinger, "clash").instanceId)).not.toContain(
    "fortitude",
  );
  expect(g.playerOne.dfn(harbinger)).toBe(6);
  expect(g.playerOne.dfn(pestilence)).toBe(1);
});
it("a different Contender does not grant Harbingers Fortitude", () => {
  const g = fixture();
  enter(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(harbinger, "clash").instanceId)).not.toContain(
    "fortitude",
  );
});
it("the aura ends if the cost-three reduction defeats its own source", () => {
  const g = fixture(3, plague);
  enter(g);
  expect(g.playerOne.at(pestilence, "oblivion")).toBeDefined();
  expect(effectiveKeywords(g.state, g.playerOne.at(harbinger, "clash").instanceId)).not.toContain(
    "fortitude",
  );
  expect(g.playerOne.dfn(harbinger)).toBe(5);
});
it("a recovery target moved by a Quick response is not recovered and supplies no reduction", () => {
  const rescue: AcActionCard = {
    ...cancel,
    id: "growing-rescue",
    name: "Rescue",
    effects: [
      {
        type: "tutor",
        controller: "opponent",
        target: {
          type: "card",
          controller: "opponent",
          cardTypes: ["clashground"],
          zones: ["oblivion"],
          chosen: true,
        },
        destination: "hand",
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, body, ground, old, rescue],
    playerOne: {
      contender: hero,
      hand: [pestilence],
      clash: [body],
      resource: Array.from({ length: 6 }, () => resource),
      oblivion: [ground],
      deck: [resource],
    },
    playerTwo: { contender: hero, hand: [rescue], clashground: [old], deck: [resource] },
  });
  const target = g.playerOne.at(ground, "oblivion");
  g.playerOne.play(pestilence, target);
  g.playerTwo.respond(rescue, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.playerTwo.at(old, "clashground")).toBeDefined();
  expect(g.playerOne.atk(body)).toBe(5);
  expect(g.playerOne.dfn(body)).toBe(8);
});
it("Clashground recovery cannot move a Clash card there or remove the active ground", () => {
  const invalid: AcActionCard = {
    ...resource,
    id: "growing-invalid-entry",
    name: "Invalid Entry",
    effects: [
      {
        type: "tutor",
        controller: "friendly",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["oblivion"],
          cardTypes: ["clash"],
          chosen: true,
        },
        destination: "clashground",
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, body, old, invalid],
    playerOne: { contender: hero, hand: [invalid], oblivion: [body] },
    playerTwo: { contender: hero, clashground: [old] },
  });
  const target = g.playerOne.at(body, "oblivion");
  g.playerOne.play(invalid, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.playerTwo.at(old, "clashground")).toBeDefined();
  expect(Object.values(g.state.cards).filter((c) => c.zone === "clashground")).toHaveLength(1);
});
