import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import type { RuntimeCard } from "../types.ts";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
const siberia = getCard("ac-st2-007");
// A legal in-play test source exercises the prohibition. Dominion and Siberia
// cannot coexist: rule 302.4 permits only one active Clashground globally.
const protection: AcAccessoryCard = {
  id: "continuous-protection",
  name: "Protection fixture",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Protect Discarded",
      condition: { type: "portal", open: true },
      abilityLossProtection: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          affiliations: ["discarded"],
          zones: ["clash"],
        },
      },
    },
  ],
};
const body: AcClashCard = {
  id: "continuous-body",
  name: "Protected",
  cardType: "clash",
  affiliation: "discarded",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 9,
  keywords: ["superspeed"],
};
const blank: AcClashCard = { ...body, id: "continuous-blank", name: "Blank", keywords: [] };
const outsider: AcClashCard = {
  ...body,
  id: "continuous-outsider",
  name: "Outsider",
  affiliation: "alpha",
};
const base: AcActionCard = {
  id: "continuous-base",
  name: "No effect",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const chosen = {
  type: "card",
  zones: ["clash", "clashground", "accessory"],
  chosen: true,
} as const;
const gain: AcActionCard = {
  ...base,
  id: "continuous-gain",
  effects: [{ type: "gainKeyword", target: chosen, keyword: "superspeed", duration: "endOfTurn" }],
};
const send: AcActionCard = {
  ...base,
  id: "continuous-send",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const suppress: AcActionCard = {
  ...base,
  id: "continuous-suppress",
  effects: [{ type: "suppressAbilities", target: chosen }],
};
const recover: AcActionCard = {
  ...base,
  id: "continuous-recover",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["oblivion"], exactNames: ["Siberia"] },
      destination: "clashground",
    },
  ],
};
const toggle: AcActionCard = {
  ...base,
  id: "continuous-toggle",
  effects: [{ type: "activatePortal" }],
};
const donor: AcAccessoryCard = {
  id: "continuous-donor",
  name: "Speed donor",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Give Superspeed",
      grantKeyword: {
        target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
        keyword: "superspeed",
      },
    },
  ],
};
const fresh: AcAccessoryCard = { ...donor, id: "continuous-fresh", name: "Fresh donor" };
function fixture(open = true, priorDonor = false, groundInPlay = true) {
  return Spec.fromFixture({
    portalOpen: open,
    definitions: [
      body,
      blank,
      outsider,
      base,
      gain,
      send,
      toggle,
      suppress,
      recover,
      donor,
      fresh,
      protection,
    ],
    playerOne: {
      clashground: groundInPlay ? [siberia] : [],
      oblivion: groundInPlay ? [] : [siberia],
      clash: [body, blank, outsider],
      accessory: priorDonor ? [donor] : [],
      hand: [base, gain, gain, send, send, toggle, toggle, suppress, recover, fresh],
      deck: [base, base],
    },
    playerTwo: { accessory: [protection], clash: [body, outsider], deck: [base, base] },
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
function play(g: Spec, action: AcActionCard, target?: RuntimeCard) {
  g.playerOne.play(action, target);
  settle(g);
}
function speed(g: Spec, def = body) {
  return effectiveKeywords(g.state, g.playerOne.at(def, "clash").instanceId).includes("superspeed");
}
it.each([false, true])(
  "Siberia respects global ability-loss protection only with Portal open=%s",
  (open) => {
    const g = fixture(open);
    expect(speed(g)).toBe(open);
    expect(
      effectiveKeywords(g.state, g.playerTwo.at(body, "clash").instanceId).includes("superspeed"),
    ).toBe(open);
    expect(speed(g, outsider)).toBe(false);
    expect(effectiveKeywords(g.state, g.playerTwo.at(outsider, "clash").instanceId)).not.toContain(
      "superspeed",
    );
  },
);
it("blocks a later resolving grant even when its loss clause cannot apply", () => {
  const g = fixture();
  play(g, gain, g.playerOne.at(blank, "clash"));
  expect(speed(g, blank)).toBe(false);
  expect(
    g.playerOne.at(blank, "clash").temporaryMods.some((mod) => mod.keyword === "superspeed"),
  ).toBe(false);
  expect(speed(g)).toBe(true);
});
it("preserves an earlier static grant but rejects a later source", () => {
  const g = fixture(true, true);
  play(g, base);
  expect(speed(g, blank)).toBe(true);
  play(g, send, g.playerOne.at(donor, "accessory"));
  expect(speed(g, blank)).toBe(false);
  g.playerOne.play(fresh);
  settle(g);
  expect(speed(g, blank)).toBe(false);
});
it("source removal ends the prohibition and lets an excluded grant apply", () => {
  const g = fixture();
  play(g, base);
  g.playerOne.play(fresh);
  settle(g);
  expect(speed(g, blank)).toBe(false);
  play(g, send, g.playerOne.at(siberia, "clashground"));
  expect(speed(g, blank)).toBe(true);
  expect(
    g.playerOne
      .at(blank, "clash")
      .temporaryMods.some((mod) => mod.continuousKeywordProhibitionSource),
  ).toBe(false);
});
it("removing protection permits the live loss instruction", () => {
  const g = fixture();
  play(g, send, g.playerTwo.at(protection, "accessory"));
  expect(speed(g)).toBe(false);
});
it("Portal closing permits loss and a saved state retains the prohibition", () => {
  const g = fixture(true, true);
  play(g, base);
  const saved = Spec.fromState(structuredClone(g.state));
  play(saved, toggle);
  expect(speed(saved)).toBe(false);
  expect(speed(saved, blank)).toBe(false);
});

it("a resumed donor cannot reacquire a keyword while Siberia stays active", () => {
  const g = fixture(true, true);
  play(g, base);
  expect(speed(g, blank)).toBe(true);
  play(g, suppress, g.playerOne.at(donor, "accessory"));
  expect(speed(g, blank)).toBe(false);
  g.playerOne.endTurn();
  settle(g);
  expect(speed(g, blank)).toBe(false);
});
it("a returned Siberia starts a new prohibition and retains grants acquired during its absence", () => {
  const g = fixture();
  play(g, send, g.playerOne.at(siberia, "clashground"));
  g.playerOne.play(fresh);
  settle(g);
  expect(speed(g, blank)).toBe(true);
  play(g, recover);
  expect(speed(g, blank)).toBe(true);
  expect(speed(g, outsider)).toBe(false);
});

it("an existing temporary grant survives source entry while subsequent grants are blocked", () => {
  const g = fixture(true, false, false);
  const target = g.playerOne.at(blank, "clash");
  play(g, gain, target);
  expect(speed(g, blank)).toBe(true);
  play(g, recover);
  play(g, gain, target);
  expect(speed(g, blank)).toBe(true);
  expect(target.temporaryMods.filter((mod) => mod.keyword === "superspeed")).toHaveLength(1);
  g.playerOne.endTurn();
  settle(g);
  expect(speed(g, blank)).toBe(false);
});
