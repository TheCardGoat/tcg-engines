import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../state.ts";
const body: AcClashCard = {
  id: "split-body",
  name: "Body",
  cardType: "clash",
  affiliation: "discarded",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const base: AcActionCard = {
  id: "split-base",
  name: "Base",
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
const strip: AcActionCard = {
  ...base,
  id: "split-strip",
  effects: [{ type: "stripKeyword", target: chosen, keyword: "flight", duration: "endOfTurn" }],
};
const gain: AcActionCard = {
  ...base,
  id: "split-gain",
  effects: [{ type: "gainKeyword", target: chosen, keyword: "flight", duration: "endOfTurn" }],
};
const remove: AcActionCard = {
  ...base,
  id: "split-remove",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const donor: AcAccessoryCard = {
  id: "split-donor",
  name: "Donor",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Friendly Clashes gain Flight",
      grantKeyword: {
        target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
        keyword: "flight",
      },
    },
  ],
};
const newDonor: AcAccessoryCard = { ...donor, id: "split-new-donor", name: "New Donor" };
const dominion = getCard("ac-ac4-003");
function fixture(initialDonor = false, def = body) {
  return Spec.fromFixture({
    portalOpen: true,
    definitions: [body, def, base, strip, gain, remove, donor, newDonor],
    playerOne: {
      clash: [def],
      clashground: [dominion],
      accessory: initialDonor ? [donor] : [],
      hand: [strip, gain, gain, remove, newDonor],
      deck: [base, base],
    },
    playerTwo: { deck: [base, base] },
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
function play(g: Spec, action: AcActionCard, target = g.playerOne.at(body, "clash")) {
  g.playerOne.play(action, target);
  settle(g);
}
function flight(g: Spec) {
  return effectiveKeywords(g.state, g.playerOne.at(body, "clash").instanceId).includes("flight");
}
it("preserves printed Flight but blocks a later resolving grant", () => {
  const g = fixture(false, { ...body, keywords: ["flight"] });
  play(g, strip);
  play(g, gain);
  expect(flight(g)).toBe(true);
  expect(
    g.playerOne.at(body, "clash").temporaryMods.filter((m) => m.keyword === "flight"),
  ).toHaveLength(0);
});
it("preserves an earlier temporary grant without accepting a later grant", () => {
  const g = fixture();
  play(g, gain);
  play(g, strip);
  expect(flight(g)).toBe(true);
  const card = g.playerOne.at(body, "clash");
  expect(card.temporaryMods.filter((m) => m.keyword === "flight")).toHaveLength(1);
  const saved = Spec.fromState(structuredClone(g.state));
  play(saved, gain);
  expect(
    saved.playerOne.at(body, "clash").temporaryMods.filter((m) => m.keyword === "flight"),
  ).toHaveLength(1);
});
it("blocks new temporary Flight even after Dominion leaves", () => {
  const g = fixture();
  play(g, strip);
  play(g, remove, g.playerOne.at(dominion, "clashground"));
  play(g, gain);
  expect(flight(g)).toBe(false);
});
it("preserves an existing static grant only while its source remains", () => {
  const g = fixture(true);
  play(g, strip);
  expect(flight(g)).toBe(true);
  play(g, remove, g.playerOne.at(donor, "accessory"));
  expect(flight(g)).toBe(false);
  g.playerOne.play(newDonor);
  settle(g);
  expect(flight(g)).toBe(false);
});
it("blocks a new static grant on a card without Flight", () => {
  const g = fixture();
  play(g, strip);
  g.playerOne.play(newDonor);
  settle(g);
  expect(flight(g)).toBe(false);
});
it("a saved state retains the independent prohibition", () => {
  const g = fixture();
  play(g, strip);
  const saved = Spec.fromState(structuredClone(g.state));
  play(saved, gain);
  expect(flight(saved)).toBe(false);
});
it("the independent prohibition expires at turn end", () => {
  const g = fixture();
  play(g, strip);
  g.playerOne.play(newDonor);
  settle(g);
  expect(flight(g)).toBe(false);
  g.playerOne.endTurn();
  settle(g);
  expect(flight(g)).toBe(true);
});

it.each([false, true])(
  "keyword sharing preserves only prior donor objects with existing=%s",
  (existing) => {
    const sharing: AcClashCard = {
      ...body,
      abilities: [{ kind: "static", text: "Shares Clash keywords", shareClashKeywords: true }],
    };
    const flying: AcClashCard = {
      ...body,
      id: "split-flying",
      name: "Flying",
      affiliation: "alpha",
      keywords: ["flight"],
    };
    const fresh: AcClashCard = { ...flying, id: "split-fresh", name: "Fresh" };
    const g = Spec.fromFixture({
      portalOpen: true,
      definitions: [sharing, flying, fresh, strip, remove, base],
      playerOne: {
        clash: [sharing, ...(existing ? [flying] : [])],
        clashground: [dominion],
        hand: [strip, remove, fresh],
        deck: [base, base],
      },
      playerTwo: { deck: [base, base] },
    });
    expect(flight(g)).toBe(existing);
    play(g, strip);
    expect(flight(g)).toBe(existing);
    if (existing) {
      play(g, remove, g.playerOne.at(flying, "clash"));
      expect(flight(g)).toBe(false);
    }
    g.playerOne.play(fresh);
    settle(g);
    expect(flight(g)).toBe(false);
    expect(effectiveKeywords(g.state, g.playerOne.at(fresh, "clash").instanceId)).toContain(
      "flight",
    );
  },
);
it("a prohibited new numbered grant does not increase a retained printed value", () => {
  const brutal: AcClashCard = { ...body, keywords: ["brutal"], keywordValues: { brutal: 1 } };
  const stripBrutal: AcActionCard = {
    ...strip,
    id: "split-strip-brutal",
    effects: [{ type: "stripKeyword", target: chosen, keyword: "brutal", duration: "endOfTurn" }],
  };
  const grant: AcAccessoryCard = {
    ...newDonor,
    id: "split-brutal-grant",
    abilities: [
      {
        kind: "static",
        text: "Grant Brutal 5",
        grantKeyword: {
          target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
          keyword: "brutal",
          value: 5,
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [brutal, stripBrutal, grant, base],
    playerOne: {
      clash: [brutal],
      clashground: [dominion],
      hand: [stripBrutal, grant],
      deck: [base, base],
    },
    playerTwo: { deck: [base, base] },
  });
  play(g, stripBrutal);
  g.playerOne.play(grant);
  settle(g);
  expect(keywordValue(g.state, g.playerOne.at(body, "clash").instanceId, "brutal")).toBe(1);
  g.playerOne.endTurn();
  settle(g);
  expect(keywordValue(g.state, g.playerOne.at(body, "clash").instanceId, "brutal")).toBe(5);
});

it("a second prohibition does not retain a grant already blocked by the first", () => {
  const compound: AcActionCard = {
    ...base,
    id: "split-compound",
    subtype: "quick",
    counterTags: ["counter-attack"],
    effects: [
      { type: "stripKeyword", target: chosen, keyword: "flight", duration: "endOfClash" },
      {
        type: "tutor",
        controller: "opponent",
        target: {
          type: "card",
          controller: "opponent",
          zones: ["oblivion"],
          cardTypes: ["accessory"],
        },
        destination: "accessoryZone",
      },
      { type: "stripKeyword", target: chosen, keyword: "flight", duration: "endOfTurn" },
    ],
  };
  const g = Spec.fromFixture({
    portalOpen: true,
    turnNumber: 3,
    definitions: [body, donor, compound, base],
    playerOne: { clash: [body], clashground: [dominion], oblivion: [donor], deck: [base, base] },
    playerTwo: { hand: [compound], deck: [base, base] },
  });
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.respond(compound, g.playerOne.at(body, "clash"));
  settle(g);
  expect(flight(g)).toBe(false);
  g.clashToDamage();
  settle(g);
  expect(g.state.clash).toBeNull();
  expect(flight(g)).toBe(false);
});

it("a suppressed static source cannot resume its grant before a longer prohibition expires", () => {
  const longStrip: AcActionCard = {
    ...strip,
    id: "split-long-strip",
    effects: [{ type: "stripKeyword", target: chosen, keyword: "flight", duration: "permanent" }],
  };
  const suppress: AcActionCard = {
    ...base,
    id: "split-suppress-donor",
    effects: [{ type: "suppressAbilities", target: chosen }],
  };
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, donor, longStrip, suppress, base],
    playerOne: {
      clash: [body],
      clashground: [dominion],
      accessory: [donor],
      hand: [longStrip, suppress],
      deck: [base, base],
    },
    playerTwo: { deck: [base, base] },
  });
  play(g, longStrip);
  expect(flight(g)).toBe(true);
  play(g, suppress, g.playerOne.at(donor, "accessory"));
  expect(flight(g)).toBe(false);
  g.playerOne.endTurn();
  settle(g);
  expect(
    g.playerOne.at(donor, "accessory").temporaryMods.some((mod) => mod.suppressAbilities),
  ).toBe(false);
  expect(flight(g)).toBe(false);
});
it("a shared donor that loses Flight cannot restore that grant on the same object", () => {
  const sharing: AcClashCard = {
    ...body,
    abilities: [{ kind: "static", text: "Shares Clash keywords", shareClashKeywords: true }],
  };
  const flying: AcClashCard = {
    ...body,
    id: "split-interrupted-flying",
    affiliation: "alpha",
    keywords: ["flight"],
  };
  const longStrip: AcActionCard = {
    ...strip,
    id: "split-long-shared",
    effects: [{ type: "stripKeyword", target: chosen, keyword: "flight", duration: "permanent" }],
  };
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [sharing, flying, longStrip, strip, base],
    playerOne: {
      clash: [sharing, flying],
      clashground: [dominion],
      hand: [longStrip, strip],
      deck: [base, base],
    },
    playerTwo: { deck: [base, base] },
  });
  play(g, longStrip);
  expect(flight(g)).toBe(true);
  play(g, strip, g.playerOne.at(flying, "clash"));
  expect(flight(g)).toBe(false);
  g.playerOne.endTurn();
  settle(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(flying, "clash").instanceId)).toContain(
    "flight",
  );
  expect(flight(g)).toBe(false);
});
it.each([false, true])(
  "an interrupted conditional grant stays blocked with atomic toggles=%s",
  (atomic) => {
    const conditional: AcAccessoryCard = {
      ...donor,
      id: "split-conditional",
      abilities: [
        {
          kind: "static",
          text: "Open Portal grants Flight",
          condition: { type: "portal", open: true },
          grantKeyword: {
            target: {
              type: "card",
              controller: "friendly",
              zones: ["clash"],
              cardTypes: ["clash"],
            },
            keyword: "flight",
          },
        },
      ],
    };
    const longStrip: AcActionCard = {
      ...strip,
      id: "split-long-conditional",
      effects: [{ type: "stripKeyword", target: chosen, keyword: "flight", duration: "permanent" }],
    };
    const toggle: AcActionCard = {
      ...base,
      id: "split-condition-toggle",
      effects: [
        { type: "activatePortal" },
        ...(atomic ? [{ type: "activatePortal" } as const] : []),
      ],
    };
    const g = Spec.fromFixture({
      portalOpen: true,
      definitions: [body, conditional, longStrip, toggle, base],
      playerOne: {
        clash: [body],
        clashground: [dominion],
        accessory: [conditional],
        hand: [longStrip, toggle, toggle],
        deck: [base, base],
      },
      playerTwo: { deck: [base, base] },
    });
    play(g, longStrip);
    expect(flight(g)).toBe(true);
    g.playerOne.play(toggle);
    settle(g);
    if (!atomic) {
      expect(flight(g)).toBe(false);
      g.playerOne.play(toggle);
      settle(g);
    }
    expect(g.state.portalOpen).toBe(true);
    expect(flight(g)).toBe(false);
  },
);
