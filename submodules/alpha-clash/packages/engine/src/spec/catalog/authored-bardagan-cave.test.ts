import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcClashgroundCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const cave = getCard("ac-ac6-041");
const green: AcActionCard = {
  id: "cave-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const local: AcClashCard = {
  id: "cave-local",
  name: "Local",
  cardType: "clash",
  planet: "Bardaga",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const impostor: AcClashCard = {
  ...local,
  id: "cave-impostor",
  name: "Bardaga Impostor",
  planet: "Earth",
};
const other: AcClashgroundCard = {
  id: "cave-other",
  name: "Other Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
  locationName: "Other",
  planet: "Earth",
};
const chosen = { type: "card", zones: ["clashground"], chosen: true } as const;
const send: AcActionCard = {
  ...green,
  id: "cave-send",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const bounce: AcActionCard = {
  ...send,
  id: "cave-bounce",
  effects: [{ type: "returnToHand", target: chosen }],
};
const banish: AcActionCard = {
  ...send,
  id: "cave-banish",
  effects: [{ type: "banish", target: chosen }],
};
const resource: AcActionCard = {
  ...send,
  id: "cave-resource",
  effects: [{ type: "tutor", controller: "friendly", target: chosen, destination: "resource" }],
};
const protect: AcActionCard = {
  ...send,
  id: "cave-protect",
  effects: [{ type: "preventSendingToOblivion", target: chosen, duration: "endOfTurn" }],
};
function fixture(open = false, inPlay = true) {
  return Spec.fromFixture({
    portalOpen: open,
    definitions: [green, local, impostor, other, send, bounce, banish, resource, protect],
    playerOne: {
      hand: [send, bounce, banish, resource, protect, other, ...(inPlay ? [] : [cave])],
      clashground: inPlay ? [cave] : [],
      clash: [local, impostor],
      resource: [green, green, green, green],
      deck: [green, green],
    },
    playerTwo: { clash: [local, impostor], deck: [green, green] },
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
function answer(g: Spec, value = "yes") {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: value });
  settle(g);
}
it("matches the printed cost and planet restriction", () => {
  expect(cave).toMatchObject({
    cardType: "clashground",
    cost: { total: 2, pips: { green: 1 } },
    planet: "Bardaga",
  });
  expect(cave.text).toContain("[Bardaga] Clash cards");
});
it.each(["player-one", "player-two"] as const)(
  "buffs %s by planet rather than card name",
  (side) => {
    const g = fixture();
    const p = g.asPlayer(side);
    expect(p.dfn(p.at(local, "clash"))).toBe(9);
    expect(p.atk(p.at(local, "clash"))).toBe(1);
    expect(p.dfn(p.at(impostor, "clash"))).toBe(8);
  },
);
it("Enter draws one and its continuous bonus applies immediately", () => {
  const g = fixture(false, false);
  g.playerOne.play(cave);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.playerOne.dfn(g.playerOne.at(local, "clash"))).toBe(9);
});
it.each([send, bounce, banish])(
  "$id removes the static bonus and offers the Portal choice",
  (action) => {
    const g = fixture();
    g.playerOne.play(action, g.playerOne.at(cave, "clashground"));
    settle(g);
    expect(g.playerOne.dfn(g.playerOne.at(local, "clash"))).toBe(8);
    expect(g.playerTwo.dfn(g.playerTwo.at(local, "clash"))).toBe(8);
    expect(g.state.pendingChoices[0].kind).toBe("option");
    answer(g);
    expect(g.state.portalOpen).toBe(true);
  },
);
it.each([false, true])("Portal activation toggles from open=%s", (open) => {
  const g = fixture(open);
  g.playerOne.play(send, g.playerOne.at(cave, "clashground"));
  settle(g);
  answer(g);
  expect(g.state.portalOpen).toBe(!open);
});
it.each([false, true])("declining leaves Portal open=%s unchanged", (open) => {
  const g = fixture(open);
  g.playerOne.play(send, g.playerOne.at(cave, "clashground"));
  settle(g);
  answer(g, "no");
  expect(g.state.portalOpen).toBe(open);
});
it("replacement by another Clashground offers the choice", () => {
  const g = fixture();
  g.playerOne.play(other);
  settle(g);
  expect(g.playerOne.at(cave, "oblivion")).toBeDefined();
  answer(g);
  expect(g.state.portalOpen).toBe(true);
});
it("moving to Resource Zone does not leave play or activate the Portal", () => {
  const g = fixture();
  g.playerOne.play(resource, g.playerOne.at(cave, "clashground"));
  settle(g);
  expect(g.playerOne.at(cave, "resource")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.portalOpen).toBe(false);
  expect(g.playerOne.dfn(g.playerOne.at(local, "clash"))).toBe(8);
});
it("a prohibited send does not trigger the Portal choice", () => {
  const g = fixture();
  g.playerOne.play(protect, g.playerOne.at(cave, "clashground"));
  settle(g);
  g.playerOne.play(send, g.playerOne.at(cave, "clashground"));
  settle(g);
  expect(g.playerOne.at(cave, "clashground")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("saved optional choice retains Portal activation and rejects wrong actor", () => {
  const g = fixture();
  g.playerOne.play(send, g.playerOne.at(cave, "clashground"));
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  const c = saved.state.pendingChoices[0];
  const before = structuredClone(saved.state);
  saved.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "yes" });
  expect(saved.state).toEqual(before);
  answer(saved);
  expect(saved.state.portalOpen).toBe(true);
});
