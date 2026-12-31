import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac5-087");
const white: AcActionCard = {
  id: "reanimation-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const small: AcClashCard = {
  id: "reanimation-small",
  name: "Small",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 1 },
  attack: 2,
  defense: 5,
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const zero: AcClashCard = { ...small, id: "reanimation-zero", name: "Zero", cost: { total: 0 } };
const two: AcClashCard = { ...small, id: "reanimation-two", name: "Two", cost: { total: 2 } };
const large: AcClashCard = { ...small, id: "reanimation-large", name: "Large", cost: { total: 3 } };
const bigger: AcClashCard = {
  ...small,
  id: "reanimation-bigger",
  name: "Bigger",
  cost: { total: 5 },
};
const exclusive: AcClashCard = {
  ...small,
  id: "reanimation-exclusive",
  name: "Exclusive",
  keywords: ["exclusive"],
};
const grant: AcActionCard = {
  ...white,
  id: "reanimation-grant",
  effects: [
    {
      type: "grantPlayFromOblivion",
      target: {
        type: "card",
        cardTypes: ["action"],
        zones: ["oblivion"],
        controller: "friendly",
        chosen: true,
      },
    },
  ],
};
const bounce: AcActionCard = {
  ...white,
  id: "reanimation-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "tutor",
      controller: "any",
      target: { type: "card", cardTypes: ["clash"], zones: ["oblivion"], chosen: true },
      destination: "hand",
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "reanimation-negate", effects: [{ type: "negate" }] };
const copy: AcActionCard = {
  ...bounce,
  id: "reanimation-copy",
  effects: [
    {
      type: "copyAction",
      target: { type: "card", cardTypes: ["action"], zones: ["standby"], chosen: true },
      chooseNewTargets: true,
    },
  ],
};
function fixture(from = false, resources = 2) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [white, small, zero, two, large, bigger, exclusive, grant, bounce, negate, copy],
    playerOne: {
      hand: [...(from ? [] : [action]), grant],
      oblivion: [small, zero, two, large, bigger, exclusive, ...(from ? [action] : [])],
      clash: [exclusive],
      resource: Array.from({ length: resources }, () => white),
      deck: [white, white, white],
    },
    playerTwo: {
      hand: [bounce, negate, copy],
      oblivion: [small, large],
      deck: [white, white, white],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function permission(g: Spec) {
  g.playerOne.play(grant, g.playerOne.at(action, "oblivion"));
  settle(g);
}
function start(g: Spec, from = false, revived = small, recovered = large) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(action, from ? "oblivion" : "hand").instanceId,
    targetId: g.playerOne.at(revived, "oblivion").instanceId,
    targetIds: [g.playerOne.at(recovered, "oblivion").instanceId],
  });
}
it("from hand, recovers exactly the one-cost Clash ready and fires Enter", () => {
  const g = fixture();
  const card = g.playerOne.at(small, "oblivion");
  start(g);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(card.ready).toBe(true);
  expect(card.controller).toBe("player-one");
  expect(card.enteredPlayOnTurn).toBe(3);
  expect(g.playerOne.at(large, "oblivion")).toBeDefined();
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
it("from Oblivion, performs both the first recovery and the separate hand recovery", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  settle(g);
  expect(g.playerOne.at(small, "clash").ready).toBe(true);
  expect(g.playerOne.at(large, "hand")).toBeDefined();
  expect(g.playerOne.instances(large).some((c) => c.zone === "clash")).toBe(false);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("the hand-recovery bonus also accepts initial cost greater than three", () => {
  const g = fixture(true);
  permission(g);
  start(g, true, small, bigger);
  settle(g);
  expect(g.playerOne.at(bigger, "hand")).toBeDefined();
});
for (const invalid of [zero, two, large])
  it(`rejects ${invalid.name} as the exactly-one-cost first declaration`, () => {
    const g = fixture();
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(action, "hand").instanceId,
        targetId: g.playerOne.at(invalid, "oblivion").instanceId,
        targetIds: [g.playerOne.at(large, "oblivion").instanceId],
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  });
it("requires both declarations before payment, even from hand", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(action, g.playerOne.at(small, "oblivion"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects too-low cost for the second declaration", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      targetId: g.playerOne.at(small, "oblivion").instanceId,
      targetIds: [g.playerOne.at(two, "oblivion").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot declare a Clash from another player's Oblivion", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      targetId: g.playerTwo.at(small, "oblivion").instanceId,
      targetIds: [g.playerOne.at(large, "oblivion").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot play from Oblivion without permission", () => {
  const g = fixture(true);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "oblivion").instanceId,
      targetId: g.playerOne.at(small, "oblivion").instanceId,
      targetIds: [g.playerOne.at(large, "oblivion").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("lost first target does not stop the independent Oblivion bonus", () => {
  const g = fixture(true);
  permission(g);
  const card = g.playerOne.at(small, "oblivion");
  start(g, true);
  g.playerTwo.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(g.playerOne.at(large, "hand")).toBeDefined();
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("lost second target does not stop the first recovery", () => {
  const g = fixture(true);
  permission(g);
  const card = g.playerOne.at(large, "oblivion");
  start(g, true);
  g.playerTwo.respond(bounce, card);
  settle(g);
  expect(g.playerOne.at(small, "clash")).toBeDefined();
  expect(g.zone(card)).toBe("hand");
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("an Exclusive entry conflict does not stop the separate bonus", () => {
  const g = fixture(true);
  permission(g);
  start(g, true, exclusive);
  settle(g);
  expect(g.playerOne.instances(exclusive).filter((c) => c.zone === "clash")).toHaveLength(1);
  expect(g.playerOne.at(large, "hand")).toBeDefined();
});
it("negation prevents both recoveries", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(small, "oblivion")).toBeDefined();
  expect(g.playerOne.at(large, "oblivion")).toBeDefined();
});
it("rejects failed payment before changing either target", () => {
  const g = fixture(false, 1);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      targetId: g.playerOne.at(small, "oblivion").instanceId,
      targetIds: [g.playerOne.at(large, "oblivion").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("saves and resumes the actual Oblivion play origin and both declarations", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerOne.at(small, "clash")).toBeDefined();
  expect(resumed.playerOne.at(large, "hand")).toBeDefined();
});
it("an Action copy with new friendly targets was not played from Oblivion", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  g.playerTwo.respond(copy, g.playerOne.at(action, "standby"));
  settle(g);
  for (const definition of [small, large]) {
    const c = g.state.pendingChoices[0]!;
    expect(c.playerId).toBe("player-two");
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerTwo.at(definition, "oblivion").instanceId,
    });
    settle(g);
  }
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.standby).toHaveLength(0);
  expect(g.playerTwo.at(small, "clash")).toBeDefined();
  expect(g.playerTwo.at(large, "oblivion")).toBeDefined();
  expect(g.playerOne.at(small, "clash")).toBeDefined();
  expect(g.playerOne.at(large, "hand")).toBeDefined();
});
