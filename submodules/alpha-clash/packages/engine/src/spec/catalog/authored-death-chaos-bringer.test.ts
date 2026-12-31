import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const death = getCard("ac-ac2-001");
const minion: AcClashCard = {
  id: "death-minion",
  name: "Death, Minion",
  characterName: "Death",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 2 },
  attack: 2,
  defense: 4,
};
const ally: AcClashCard = {
  ...minion,
  id: "death-ally",
  name: "Ally",
  characterName: "Ally",
  colors: ["white"],
};
const expensive: AcClashCard = {
  ...minion,
  id: "death-expensive",
  name: "Expensive",
  cost: { total: 3 },
};
const action: AcActionCard = {
  id: "death-filler",
  name: "Filler",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const send: AcActionCard = {
  ...action,
  id: "death-send",
  name: "Send",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const defeat: AcActionCard = {
  ...send,
  id: "death-defeat",
  name: "Defeat",
  effects: [{ type: "defeat", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const bounce: AcActionCard = {
  ...send,
  id: "death-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const steal: AcActionCard = {
  ...send,
  id: "death-steal",
  name: "Steal",
  effects: [{ type: "takeControl", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const revive: AcActionCard = {
  ...send,
  id: "death-revive",
  name: "Revive",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["oblivion"], chosen: true },
      destination: "clash",
    },
  ],
};
function fixture(health = 30, clash = [minion, ally]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [minion, ally, expensive, action, send, defeat, bounce, steal, revive],
    playerOne: {
      contender: death,
      health,
      clash,
      oblivion: [minion, ally, expensive],
      hand: [send, defeat, bounce, steal, revive],
      deck: [action, action, action],
    },
    playerTwo: { clash: [minion], hand: [steal], deck: [action, action, action] },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function loss(g: Spec, which: AcActionCard = send, targetId?: string) {
  g.playerOne.play(which, g.playerOne.at(minion, "clash"));
  settle(g);
  const declaration = g.state.pendingChoices[0];
  if (declaration?.kind === "target" && declaration.triggerTarget) {
    g.run({
      type: "resolveChoice",
      playerId: declaration.playerId,
      choiceId: declaration.id,
      ...(targetId ? { optionId: targetId } : {}),
    });
  }
}
function activate(g: Spec, card = minion) {
  g.playerOne.activate(death, 2, g.playerOne.at(card, "oblivion"));
  settle(g);
}
it.each([send, defeat])("a friendly Death Clash %s allows the paid draw and buff", (which) => {
  const g = fixture();
  loss(g, which, g.playerOne.at(ally, "clash").instanceId);
  expect(g.playerOne.at(death, "contender").ready).toBe(true);
  expect(g.state.pendingChoices[0].kind).toBe("option");
  choose(g, "yes");
  expect(g.playerOne.at(death, "contender").ready).toBe(false);
  expect(g.playerOne.handCount()).toBe(5);
  expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.at(ally, "clash"))).toBe(5);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(2);
  expect(g.playerOne.dfn(g.playerOne.at(ally, "clash"))).toBe(4);
});
it("declining does not engage, draw, or buff", () => {
  const g = fixture();
  loss(g);
  choose(g, "no");
  expect(g.playerOne.handCount()).toBe(4);
  expect(g.playerOne.at(death, "contender").ready).toBe(true);
  expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(2);
});
it("may draw without choosing a buff target", () => {
  const g = fixture();
  loss(g);
  choose(g, "yes");
  expect(g.playerOne.handCount()).toBe(5);
  expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(2);
});
it("an engaged Contender cannot pay the trigger again", () => {
  const g = fixture();
  loss(g);
  choose(g, "yes");
  g.playerOne.play(revive, g.playerOne.at(minion, "oblivion"));
  settle(g);
  loss(g, defeat);
  if (g.state.pendingChoices.length) choose(g, "yes");
  expect(g.playerOne.handCount()).toBe(3);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("does not trigger above thirty Health", () => {
  const g = fixture(31);
  loss(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(4);
});
it("does not trigger for an opposing Death Clash", () => {
  const g = fixture();
  g.playerOne.play(send, g.playerTwo.at(minion, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("does not trigger for a friendly Clash with another name", () => {
  const g = fixture();
  g.playerOne.play(defeat, g.playerOne.at(ally, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("returning to hand is not defeated or sent", () => {
  const g = fixture();
  g.playerOne.play(bounce, g.playerOne.at(minion, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([10, 9])("returns a black Clash at %s Health and banishes it at end of turn", (health) => {
  const g = fixture(health, [ally]);
  activate(g);
  const returned = g.playerOne.at(minion, "clash");
  expect(returned.ready).toBe(true);
  expect(g.state.endOfTurnBanishes).toHaveLength(1);
  g.playerOne.endTurn();
  expect(g.state.cards[returned.instanceId].zone).toBe("banished");
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([11, 30])("does not permit recovery at %s Health", (health) => {
  const g = fixture(health, [ally]);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(death, "contender").instanceId,
    abilityIndex: 2,
    targetId: g.playerOne.at(minion, "oblivion").instanceId,
  });
});
it.each([ally, expensive])("rejects an illegal recovery target %s", (card) => {
  const g = fixture(10, [ally]);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(death, "contender").instanceId,
    abilityIndex: 2,
    targetId: g.playerOne.at(card, "oblivion").instanceId,
  });
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
});
it("recovery is once per turn", () => {
  const g = fixture(10, [ally]);
  activate(g);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(death, "contender").instanceId,
    abilityIndex: 2,
  });
});
it("saved recovery retains the delayed banish", () => {
  const g = fixture(10, [ally]);
  activate(g);
  const restored = Spec.fromState(structuredClone(g.state));
  restored.playerOne.endTurn();
  expect(restored.playerOne.at(minion, "banished")).toBeDefined();
});
it("the delayed banish does not follow a card returned to hand", () => {
  const g = fixture(10, [ally]);
  activate(g);
  g.playerOne.play(bounce, g.playerOne.at(minion, "clash"));
  settle(g);
  g.playerOne.endTurn();
  expect(g.playerOne.at(minion, "hand")).toBeDefined();
});
it("the delayed banish does not follow a sent card that returns as a new object", () => {
  const g = fixture(10, [ally]);
  activate(g);
  loss(g);
  choose(g, "no");
  g.playerOne.play(revive, g.playerOne.at(minion, "oblivion"));
  settle(g);
  g.playerOne.endTurn();
  expect(g.playerOne.at(minion, "clash")).toBeDefined();
});
it("a control change keeps the delayed banish on the original player's end of turn", () => {
  const give: AcActionCard = {
    ...action,
    id: "death-give",
    name: "Give",
    effects: [
      {
        type: "playerChoice",
        controller: "opponent",
        effects: [
          {
            type: "takeControl",
            target: {
              type: "card",
              zones: ["clash"],
              exactNames: ["Death, Minion"],
              controller: "opponent",
            },
          },
        ],
      },
    ],
  };
  const h = Spec.fromFixture({
    turnNumber: 3,
    definitions: [minion, ally, action, give],
    playerOne: {
      contender: death,
      health: 10,
      oblivion: [minion],
      hand: [give],
      deck: [action, action],
    },
    playerTwo: { deck: [action, action] },
  });
  activate(h);
  const revived = h.playerOne.at(minion, "clash");
  h.playerOne.play(give);
  settle(h);
  expect(h.state.cards[revived.instanceId].controller).toBe("player-two");
  h.playerOne.endTurn();
  expect(h.state.cards[revived.instanceId].zone).toBe("banished");
});
it.each([
  { title: "Clarity, Harbinger of Death", character: "Clarity", triggers: false },
  { title: "Clarity, Death on High", character: "Death", triggers: true },
  { title: "Reaper", character: "Death - Minion", triggers: true },
  { title: "Death, Title Only", character: undefined, triggers: false },
])("uses the printed character name for $title", ({ title, character, triggers }) => {
  const victim: AcClashCard = {
    ...minion,
    id: "death-character-victim",
    name: title,
    characterName: character,
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [victim, action, send],
    playerOne: { contender: death, clash: [victim], hand: [send], deck: [action] },
    playerTwo: { deck: [action] },
  });
  g.playerOne.play(send, victim);
  settle(g);
  expect(g.state.pendingChoices.length > 0).toBe(triggers);
});
it("rejects recovery outside the Primary Phase", () => {
  const g = Spec.fromFixture({
    phase: { name: "expansion", step: "resource" },
    turnNumber: 3,
    definitions: [minion, action],
    playerOne: { contender: death, health: 10, oblivion: [minion], deck: [action] },
    playerTwo: { deck: [action] },
  });
  expect(g.playerOne.activateFail(death, 2, g.playerOne.at(minion, "oblivion"))).toContain(
    "Primary",
  );
});
it("recovery requires a declared legal target", () => {
  const g = fixture(10, [ally]);
  g.playerOne.activateFail(death, 2);
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
});
it("recovery does not send the card through Standby or charge its printed cost", () => {
  const entrant: AcClashCard = {
    ...minion,
    id: "death-entrant",
    abilities: [
      {
        kind: "triggered",
        text: "Draw on Enter",
        trigger: { event: "enterPlay" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [entrant, action],
    playerOne: { contender: death, health: 10, oblivion: [entrant], deck: [action, action] },
    playerTwo: { deck: [action] },
  });
  activate(g, entrant);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.standby).toHaveLength(0);
  expect(g.state.responseWindow).toBe(null);
  expect(g.playerOne.at(entrant, "clash").ready).toBe(true);
});
it("raising Health after recovery does not cancel the delayed banish", () => {
  const heal: AcActionCard = {
    ...action,
    id: "death-heal",
    effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [minion, action, heal],
    playerOne: {
      contender: death,
      health: 10,
      oblivion: [minion],
      hand: [heal],
      deck: [action, action],
    },
    playerTwo: { deck: [action] },
  });
  activate(g);
  g.playerOne.play(heal);
  settle(g);
  expect(g.playerOne.health()).toBe(15);
  g.playerOne.endTurn();
  expect(g.playerOne.at(minion, "banished")).toBeDefined();
});
it("suppressing the source after recovery does not cancel the delayed banish", () => {
  const suppress: AcActionCard = {
    ...action,
    id: "death-suppress",
    effects: [{ type: "suppressAbilities", target: { type: "contender", controller: "friendly" } }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [minion, action, suppress],
    playerOne: {
      contender: death,
      health: 10,
      oblivion: [minion],
      hand: [suppress],
      deck: [action, action],
    },
    playerTwo: { deck: [action] },
  });
  activate(g);
  g.playerOne.play(suppress);
  settle(g);
  g.playerOne.endTurn();
  expect(g.playerOne.at(minion, "banished")).toBeDefined();
});
it("the second player's recovered card is banished on their own end of turn", () => {
  const g = Spec.fromFixture({
    turnNumber: 4,
    activePlayer: "player-two",
    definitions: [minion, action],
    playerTwo: { contender: death, health: 10, oblivion: [minion], deck: [action, action] },
    playerOne: { deck: [action, action] },
  });
  g.playerTwo.activate(death, 2, g.playerTwo.at(minion, "oblivion"));
  settle(g);
  g.playerTwo.endTurn();
  expect(g.playerTwo.at(minion, "banished")).toBeDefined();
});
it.each(["ac-ac2-121", "ac-ac7-005", "ac-ac4-007"])(
  "matches the actual printed character metadata of %s",
  (id) => {
    const victim = getCard(id);
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [victim, action, send],
      playerOne: { contender: death, clash: [victim], hand: [send], deck: [action] },
      playerTwo: { deck: [action] },
    });
    g.playerOne.play(send, victim);
    settle(g);
    expect(g.state.pendingChoices.length > 0).toBe(id !== "ac-ac2-121");
  },
);
it.each(["ac-ac2-121", "ac-ac7-005"])(
  "Death's defeated reveal uses the printed character of %s",
  (id) => {
    const source = getCard("ac-ac4-007"),
      top = getCard(id);
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [source, top, action, defeat],
      playerOne: { clash: [source], deck: [top, action], hand: [defeat] },
      playerTwo: { deck: [action] },
    });
    g.playerOne.play(defeat, source);
    settle(g);
    expect(g.playerOne.at(top, id === "ac-ac7-005" ? "hand" : "oblivion")).toBeDefined();
  },
);
