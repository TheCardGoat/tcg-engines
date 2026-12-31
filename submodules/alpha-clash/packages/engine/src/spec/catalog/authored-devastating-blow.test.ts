import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveAttack, effectiveDefense } from "../../state.ts";

const blow = getCard("ac-ac6-035");
const resource: AcActionCard = {
  id: "blow-resource",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const weak: AcClashCard = {
  id: "blow-weak",
  name: "Weak",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const strong: AcClashCard = { ...weak, id: "blow-strong", name: "Strong", attack: 3 };
const safe: AcClashCard = { ...weak, id: "blow-safe", name: "Safe", keywords: ["safeguard"] };
const chosen = { type: "card", zones: ["clash"], chosen: true } as const;
const pump: AcActionCard = {
  ...resource,
  id: "blow-pump",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "modifyStats", target: chosen, attack: 3, defense: 0, duration: "endOfTurn" }],
};
const bounce: AcActionCard = {
  ...pump,
  id: "blow-bounce",
  effects: [{ type: "returnToHand", target: chosen }],
};
const enter: AcActionCard = {
  ...resource,
  id: "blow-enter",
  effects: [
    {
      type: "createTokens",
      controller: "opponent",
      amount: 1,
      token: { name: "Later", cardType: "clash", colors: [], attack: 3, defense: 2 },
    },
  ],
};
function fixture(replacement = weak) {
  return Spec.fromFixture({
    definitions: [resource, weak, replacement, strong, safe, pump, bounce, enter],
    playerOne: {
      hand: [blow, enter],
      resource: [resource, resource, resource],
      clash: [weak],
      deck: [resource, resource],
    },
    playerTwo: {
      clash: [replacement, strong, safe],
      hand: [pump, bounce],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, id?: string) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(blow, "hand").instanceId,
    targetId: "player-two",
    ...(id ? { targetIds: [id] } : {}),
  });
}
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
function power(g: Spec, id: string) {
  return [effectiveAttack(g.state, id), effectiveDefense(g.state, id)];
}
it("matches printed cost and paragraph", () => {
  expect(blow).toMatchObject({
    cardType: "action",
    subtype: "basic",
    cost: { total: 3, pips: { black: 2 } },
  });
  expect(blow.text).toContain("attack power of one or less");
});
it("can omit the second target and reduces all opposing Clashes, including Safeguard", () => {
  const g = fixture();
  play(g);
  settle(g);
  expect(power(g, g.playerTwo.at(weak, "clash").instanceId)).toEqual([-1, 8]);
  expect(power(g, g.playerTwo.at(strong, "clash").instanceId)).toEqual([1, 8]);
  expect(power(g, g.playerTwo.at(safe, "clash").instanceId)).toEqual([-1, 8]);
  expect(power(g, g.playerOne.at(weak, "clash").instanceId)).toEqual([1, 8]);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["player-one", "player-two"] as const)("can send the declared %s Clash", (side) => {
  const g = fixture();
  const id = g.asPlayer(side).at(weak, "clash").instanceId;
  play(g, id);
  settle(g);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  answer(g, "yes");
  expect(g.state.cards[id]).toMatchObject({ zone: "oblivion", owner: side });
});
it("may decline the send after declaring its target", () => {
  const g = fixture();
  const id = g.playerTwo.at(weak, "clash").instanceId;
  play(g, id);
  settle(g);
  answer(g, "no");
  expect(g.state.cards[id].zone).toBe("clash");
  expect(power(g, id)).toEqual([-1, 8]);
});
it.each([0, -2])("permits a declared Clash with attack %s", (attack) => {
  const g = fixture({ ...weak, attack });
  const id = g.playerTwo.at(weak, "clash").instanceId;
  play(g, id);
  settle(g);
  answer(g, "yes");
  expect(g.state.cards[id].zone).toBe("oblivion");
});
it("rejects a three-attack target before payment even though the reduction would make it one", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(blow, "hand").instanceId,
    targetId: "player-two",
    targetIds: [g.playerTwo.at(strong, "clash").instanceId],
  });
  expect(g.state).toEqual(before);
});
it("rejects targeting opposing Safeguard before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(blow, "hand").instanceId,
    targetId: "player-two",
    targetIds: [g.playerTwo.at(safe, "clash").instanceId],
  });
  expect(g.state).toEqual(before);
});
it.each(["player-one", undefined])(
  "rejects an invalid opponent target %s before payment",
  (targetId) => {
    const g = fixture();
    const before = structuredClone(g.state);
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(blow, "hand").instanceId,
      targetId,
    });
    expect(g.state).toEqual(before);
  },
);
it("a response that raises the optional target above one invalidates the whole paragraph", () => {
  const g = fixture();
  const id = g.playerTwo.at(weak, "clash").instanceId;
  play(g, id);
  g.playerTwo.respond(pump, g.playerTwo.at(weak, "clash"));
  settle(g);
  expect(power(g, id)).toEqual([4, 8]);
  expect(power(g, g.playerTwo.at(strong, "clash").instanceId)).toEqual([3, 8]);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a bounced optional target invalidates the whole paragraph", () => {
  const g = fixture();
  play(g, g.playerTwo.at(weak, "clash").instanceId);
  g.playerTwo.respond(bounce, g.playerTwo.at(weak, "clash"));
  settle(g);
  expect(g.playerTwo.at(weak, "hand")).toBeDefined();
  expect(power(g, g.playerTwo.at(strong, "clash").instanceId)).toEqual([3, 8]);
});
it("the reduction expires at turn end", () => {
  const g = fixture();
  play(g);
  settle(g);
  g.playerOne.endTurn();
  settle(g);
  expect(power(g, g.playerTwo.at(strong, "clash").instanceId)).toEqual([3, 8]);
});
it("does not reduce Clashes entering later", () => {
  const g = fixture();
  play(g);
  settle(g);
  g.playerOne.play(enter);
  settle(g);
  const later = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "clash");
  if (!later) throw new Error("Missing token");
  expect(power(g, later.instanceId)).toEqual([3, 2]);
  expect(power(g, g.playerTwo.at(strong, "clash").instanceId)).toEqual([1, 8]);
});
it("saved Standby retains both declarations", () => {
  const g = fixture();
  const id = g.playerTwo.at(weak, "clash").instanceId;
  play(g, id);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  answer(saved, "yes");
  expect(saved.state.cards[id].zone).toBe("oblivion");
});

it("saved optional choice retains the target and rejects the wrong actor", () => {
  const g = fixture();
  const id = g.playerTwo.at(weak, "clash").instanceId;
  play(g, id);
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  const choice = saved.state.pendingChoices[0];
  const before = structuredClone(saved.state);
  saved.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: choice.id,
    optionId: "yes",
  });
  expect(saved.state).toEqual(before);
  answer(saved, "yes");
  expect(saved.state.cards[id].zone).toBe("oblivion");
});
it("can reduce an opponent with no Clash cards without declaring a send", () => {
  const g = Spec.fromFixture({
    definitions: [resource],
    playerOne: { hand: [blow], resource: [resource, resource, resource] },
    playerTwo: {},
  });
  play(g);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(blow, "oblivion")).toBeDefined();
});
