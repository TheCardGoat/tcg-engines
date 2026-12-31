import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const flare = getCard("ac-ac2-104");
const body: AcClashCard = {
  id: "scattering-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "scattering-other", name: "Other", defense: 2 };
const defeat: AcActionCard = {
  id: "scattering-defeat",
  name: "Defeat",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const send: AcActionCard = {
  ...defeat,
  id: "scattering-send",
  name: "Send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function fixture(extra = true, actual = other) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, actual, defeat, send],
    playerOne: {
      clash: [flare, ...(extra ? [body] : [])],
      hand: [defeat, send],
      deck: [defeat, defeat],
    },
    playerTwo: { clash: [actual], deck: [defeat, defeat] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.play(defeat, g.playerOne.at(flare, "clash"));
  settle(g);
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected Defeat target choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it("asks for a fresh Defeat target rather than reusing the earlier Action target", () => {
  const g = fixture();
  start(g);
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "target", playerId: "player-one" });
  expect(g.playerOne.at(flare, "clash")).toBeDefined();
  choose(g, g.playerTwo.at(other, "clash").instanceId);
  expect(g.playerTwo.at(other, "oblivion")).toBeDefined();
  expect(g.playerOne.at(flare, "oblivion")).toBeDefined();
});
it("counts the defeated source until its trigger resolves", () => {
  const g = fixture();
  start(g);
  choose(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerOne.dfn(body)).toBe(6);
  expect(g.playerOne.at(flare, "oblivion")).toBeDefined();
});
it("deals one damage when the source is the only friendly Clash", () => {
  const g = fixture(false);
  start(g);
  choose(g, g.playerTwo.at(other, "clash").instanceId);
  expect(g.playerTwo.dfn(other)).toBe(1);
  expect(g.playerOne.at(flare, "oblivion")).toBeDefined();
});
it("can target a friendly Clash and ignores Contenders", () => {
  const g = fixture();
  start(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).toContain(g.playerOne.at(body, "clash").instanceId);
  expect(c.candidates).not.toContain(g.playerTwo.contender().instanceId);
  choose(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerOne.dfn(body)).toBe(6);
});
it("blocks opposing Safeguard while retaining legal friendly targets", () => {
  const protectedCard: AcClashCard = { ...other, keywords: ["safeguard"] };
  const g = fixture(true, protectedCard);
  start(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).not.toContain(g.playerTwo.at(protectedCard, "clash").instanceId);
  choose(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerTwo.dfn(protectedCard)).toBe(2);
});
it("applies normal non-clash prevention without stopping the source's defeat", () => {
  const protectedCard: AcClashCard = {
    ...other,
    abilities: [
      {
        kind: "static",
        text: "Prevent non-clash damage.",
        preventDamage: { target: { type: "self" }, damageType: "non-clash" },
      },
    ],
  };
  const g = fixture(true, protectedCard);
  start(g);
  choose(g, g.playerTwo.at(protectedCard, "clash").instanceId);
  expect(g.playerTwo.dfn(protectedCard)).toBe(2);
  expect(g.playerOne.at(flare, "oblivion")).toBeDefined();
});
it("does not trigger when explicitly sent rather than defeated", () => {
  const g = fixture();
  g.playerOne.play(send, g.playerOne.at(flare, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.dfn(other)).toBe(2);
  expect(g.playerOne.at(flare, "oblivion")).toBeDefined();
});
it("preserves the Defeat target declaration in saved state", () => {
  const g = fixture();
  start(g);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, saved.playerTwo.at(other, "clash").instanceId);
  expect(saved.playerTwo.at(other, "oblivion")).toBeDefined();
  expect(saved.playerOne.at(flare, "oblivion")).toBeDefined();
});
