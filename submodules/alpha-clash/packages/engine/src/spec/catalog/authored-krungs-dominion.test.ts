import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveKeywords } from "../../state.ts";
const dominion = getCard("ac-ac4-003");
const black: AcActionCard = {
  id: "dom-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const discarded: AcClashCard = {
  id: "dom-discarded",
  name: "Local",
  cardType: "clash",
  planet: "Bardaga",
  affiliation: "discarded",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 8,
  keywords: ["flight"],
  abilities: [
    {
      kind: "static",
      text: "This +1/+0",
      statMod: { target: { type: "source" }, attack: 1, defense: 0 },
    },
  ],
};
const second: AcClashCard = { ...discarded, id: "dom-second", name: "Second", planet: "Earth" };
const fake: AcClashCard = {
  ...discarded,
  id: "dom-fake",
  name: "Bardaga Impostor",
  planet: "Earth",
  affiliation: "alpha-hunter",
};
const chosen = { type: "card", zones: ["clash", "clashground"], chosen: true } as const;
const strip: AcActionCard = {
  ...black,
  id: "dom-strip",
  effects: [{ type: "stripKeyword", target: chosen, keyword: "flight", duration: "endOfTurn" }],
};
const suppress: AcActionCard = {
  ...black,
  id: "dom-suppress",
  effects: [{ type: "suppressAbilities", target: chosen }],
};
const toggle: AcActionCard = { ...black, id: "dom-toggle", effects: [{ type: "activatePortal" }] };
const send: AcActionCard = {
  ...black,
  id: "dom-send",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const recover: AcActionCard = {
  ...black,
  id: "dom-recover",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", controller: "friendly", zones: ["oblivion"], exactNames: ["Second"] },
      destination: "clash",
      suppressUntilEndOfTurn: true,
    },
  ],
};
function fixture(
  open = true,
  inPlay = true,
  deck: AcClashCard[] = [discarded, second, fake],
  recovery = false,
) {
  return Spec.fromFixture({
    portalOpen: open,
    definitions: [black, discarded, second, fake, strip, suppress, toggle, send, recover, ...deck],
    playerOne: {
      clashground: inPlay ? [dominion] : [],
      hand: [strip, suppress, toggle, send, recover, ...(inPlay ? [] : [dominion])],
      clash: [discarded, fake],
      oblivion: recovery ? [second] : [],
      resource: [black, black],
      deck,
    },
    playerTwo: { clash: [discarded, fake] },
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
function play(g: Spec, action: AcActionCard, target = g.playerOne.at(discarded, "clash")) {
  g.playerOne.play(action, target);
  settle(g);
}
function select(g: Spec, name: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing search");
  const o = c.options.find((o) => o.label === name);
  if (!o) throw new Error("Missing option");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function flight(g: Spec, side: "player-one" | "player-two" = "player-one") {
  return effectiveKeywords(g.state, g.asPlayer(side).at(discarded, "clash").instanceId).includes(
    "flight",
  );
}
it("matches the printed cost and three paragraphs", () => {
  expect(dominion).toMatchObject({
    cardType: "clashground",
    cost: { total: 2, pips: { black: 1 } },
  });
  expect(dominion.text).toContain("Then shuffle your deck.");
  expect(dominion.text).toContain("can't lose abilities");
});
it.each(["player-one", "player-two"] as const)("applies planet stats globally to %s", (side) => {
  const g = fixture();
  const p = g.asPlayer(side);
  expect(p.atk(p.at(discarded, "clash"))).toBe(3);
  expect(p.dfn(p.at(discarded, "clash"))).toBe(9);
  expect(p.atk(p.at(fake, "clash"))).toBe(4);
  expect(p.dfn(p.at(fake, "clash"))).toBe(8);
});
it("Enter offers either eligible Discarded Clash then shuffles", () => {
  const g = fixture(true, false);
  g.playerOne.play(dominion);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing search");
  expect(c.options.map((o) => o.label).sort()).toEqual(["Done", "Local", "Second"]);
  select(g, "Second");
  expect(g.playerOne.at(second, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
  expect(g.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(true);
});
it("can fail the restricted hidden-zone search and still shuffles", () => {
  const g = fixture(true, false);
  g.playerOne.play(dominion);
  settle(g);
  select(g, "Done");
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(true);
});
it("no eligible search card still shuffles", () => {
  const g = fixture(true, false, [fake]);
  g.playerOne.play(dominion);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(true);
});
it.each([false, true])("keyword loss obeys Portal open=%s", (open) => {
  const g = fixture(open);
  play(g, strip);
  expect(flight(g)).toBe(open);
});
it.each([false, true])("full suppression obeys Portal open=%s", (open) => {
  const g = fixture(open);
  play(g, suppress);
  expect(flight(g)).toBe(open);
  expect(g.playerOne.atk(g.playerOne.at(discarded, "clash"))).toBe(open ? 3 : 2);
});
it("protects opposing Discarded cards as well", () => {
  const g = fixture();
  play(g, suppress, g.playerTwo.at(discarded, "clash"));
  expect(flight(g, "player-two")).toBe(true);
});
it("does not protect a non-Discarded Clash while open", () => {
  const g = fixture();
  play(g, suppress, g.playerOne.at(fake, "clash"));
  expect(effectiveKeywords(g.state, g.playerOne.at(fake, "clash").instanceId)).not.toContain(
    "flight",
  );
});
it("closing the Portal enables subsequent suppression", () => {
  const g = fixture();
  g.playerOne.play(toggle);
  settle(g);
  play(g, suppress);
  expect(flight(g)).toBe(false);
});
it("opening the Portal before a loss effect prevents it", () => {
  const g = fixture(false);
  g.playerOne.play(toggle);
  settle(g);
  play(g, suppress);
  expect(flight(g)).toBe(true);
});
it("removing the Clashground enables subsequent loss", () => {
  const g = fixture();
  play(g, send, g.playerOne.at(dominion, "clashground"));
  play(g, suppress);
  expect(flight(g)).toBe(false);
});
it("suppressing the Clashground removes its ability-loss prohibition", () => {
  const g = fixture();
  play(g, suppress, g.playerOne.at(dominion, "clashground"));
  play(g, strip);
  expect(flight(g)).toBe(false);
});
it.each([false, true])("put-into-play suppression obeys Portal open=%s", (open) => {
  const g = fixture(open, true, [], true);
  g.playerOne.play(recover);
  settle(g);
  const entered = g.playerOne.at(second, "clash");
  expect(effectiveKeywords(g.state, entered.instanceId).includes("flight")).toBe(open);
});
it("saved search choice retains selection and shuffle", () => {
  const g = fixture(true, false);
  g.playerOne.play(dominion);
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, "Second");
  expect(saved.playerOne.at(second, "oblivion")).toBeDefined();
  expect(saved.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(true);
});
