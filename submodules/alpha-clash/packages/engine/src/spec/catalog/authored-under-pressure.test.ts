import { describe, expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { previewResourceCost } from "../../index.ts";

const hero: AcContenderCard = {
  id: "pressure-hero",
  name: "Black Hero",
  cardType: "contender",
  colors: ["black"],
  health: 30,
  attack: 0,
  defense: 0,
};
const ally: AcClashCard = {
  id: "pressure-ally",
  name: "Ally",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 4,
};
const resource = getCard("ac-ac1-021");
const bounce: AcActionCard = {
  id: "pressure-bounce",
  name: "Bounce",
  cardType: "action",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
      },
    },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "pressure-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
describe.each([
  ["Under Pressure", getCard("ac-ac4-006")],
  ["Under Pressure Iconic Rare", getCard("ac-ac4-158")],
])("%s", (_name, pressure) => {
  function game(count = 0, hand = 2, contender = hero, deck = 8, resourcesReady = true) {
    const g = Spec.fromFixture({
      turnNumber: 2,
      definitions: [hero, contender, ally, resource, bounce, negate],
      playerOne: {
        contender,
        clash: [ally],
        hand: [pressure, ...Array.from({ length: hand }, () => ally)],
        resource: [{ card: resource, ready: resourcesReady }],
        oblivion: Array.from({ length: count }, () => resource),
        deck: Array.from({ length: deck }, () => resource),
      },
      playerTwo: { contender: hero, clash: [ally], hand: [bounce, negate] },
    });
    if (deck > 0)
      expect(
        Object.values(g.state.cards).filter(
          (card) => card.owner === "player-one" && card.zone === "oblivion",
        ),
      ).toHaveLength(count);
    g.playerOne.attack(g.playerOne.at(ally, "clash"), g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    return g;
  }
  function settle(g: Spec) {
    while (g.state.responseWindow && !g.state.pendingChoices.length)
      g.asPlayer(g.state.responseWindow.openFor).passRound();
  }
  function answer(g: Spec, option: string) {
    const choice = g.state.pendingChoices[0];
    if (!choice) throw new Error("Missing choice");
    g.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: option,
    });
  }
  function start(g: Spec, contender = false) {
    g.playerOne.play(pressure, contender ? g.playerOne.contender() : g.playerOne.at(ally, "clash"));
    settle(g);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    expect(g.playerOne.at(pressure, "standby")).toBeDefined();
  }
  function discard(g: Spec) {
    answer(g, "yes");
    if (g.state.pendingChoices[0]?.kind === "target")
      answer(g, g.playerOne.at(ally, "hand").instanceId);
    settle(g);
  }
  it.each([true, false])(
    "Clash Buff quotes its exact resource cost without consuming the window or changing state (payable: %s)",
    (ready) => {
      const g = game(14, 2, hero, 8, ready);
      const before = structuredClone(g.state);
      expect(
        previewResourceCost(g.state, {
          type: "playCard",
          playerId: "player-one",
          cardId: g.playerOne.hand(pressure).instanceId,
          targetId: g.playerOne.contender().instanceId,
        }),
      ).toEqual({ total: 1, pips: { black: 1 } });
      expect(g.state).toEqual(before);
    },
  );
  it.each([false, true])(
    "Under Pressure applies its bonus without a discard (Contender=%s)",
    (contender) => {
      const g = game();
      const target = contender ? g.playerOne.contender() : g.playerOne.at(ally, "clash");
      start(g, contender);
      answer(g, "no");
      settle(g);
      expect(g.atk(target)).toBe(contender ? 1 : 3);
      expect(g.dfn(target)).toBe(contender ? 1 : 5);
      expect(g.playerOne.handCount()).toBe(2);
      expect(g.playerTwo.atk(g.playerTwo.at(ally, "clash"))).toBe(2);
      g.clashToDamage();
      g.playerOne.endTurn();
      settle(g);
      expect(g.atk(target)).toBe(contender ? 0 : 2);
      expect(g.dfn(target)).toBe(contender ? 0 : 4);
    },
  );
  it.each([0, 13, 14, 15])(
    "Under Pressure checks Magnitude after discarding with %s cards initially in Oblivion",
    (count) => {
      const g = game(count);
      start(g);
      discard(g);
      expect(g.playerOne.handCount()).toBe(3);
      expect(g.playerOne.at(ally, "oblivion")).toBeDefined();
      expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(count >= 14 ? 4 : 3);
      expect(g.playerOne.dfn(g.playerOne.at(ally, "clash"))).toBe(count >= 14 ? 6 : 5);
    },
  );
  it.each([14, 15])(
    "Under Pressure does not count itself in Magnitude while resolving (%s)",
    (count) => {
      const g = game(count);
      start(g);
      answer(g, "no");
      settle(g);
      expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(count === 15 ? 4 : 3);
      expect(g.playerOne.at(pressure, "oblivion")).toBeDefined();
    },
  );
  it.each([0, 1])("Under Pressure handles %s cards available to discard", (hand) => {
    const g = game(14, hand);
    start(g);
    discard(g);
    expect(g.playerOne.handCount()).toBe(hand ? 2 : 0);
    expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(hand ? 4 : 3);
    expect(g.state.pendingChoices).toHaveLength(0);
  });
  it.each([{ colors: [] }, { colors: ["red"] }, { colors: ["black", "red"] }] as const)(
    "Under Pressure enforces its printed Contender color requirement (%s)",
    ({ colors }) => {
      const contender: AcContenderCard = {
        ...hero,
        id: `pressure-color-${colors.join("-")}`,
        colors,
      };
      const g = game(0, 2, contender);
      const before = structuredClone(g.state);
      if (colors.some((color) => color === "black")) {
        start(g);
        answer(g, "no");
        settle(g);
        expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(3);
      } else {
        expect(g.playerOne.playFail(pressure, g.playerOne.contender())).toBeTruthy();
        expect(g.state).toEqual(before);
      }
    },
  );
  it.each(["missing", "opponent", "hand"] as const)(
    "Under Pressure rejects a %s target before payment",
    (kind) => {
      const g = game();
      const before = structuredClone(g.state);
      const target =
        kind === "missing"
          ? undefined
          : kind === "opponent"
            ? g.playerTwo.contender()
            : g.playerOne.at(ally, "hand");
      expect(g.playerOne.playFail(pressure, target)).toBeTruthy();
      expect(g.state).toEqual(before);
    },
  );
  it("Under Pressure skips its whole compound effect when its declared target leaves", () => {
    const g = game(14);
    g.playerOne.play(pressure, g.playerOne.at(ally, "clash"));
    g.playerTwo.respond(bounce, g.playerOne.at(ally, "clash"));
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.handCount()).toBe(3);
    expect(g.playerOne.at(pressure, "oblivion")).toBeDefined();
  });
  it.each(["optional", "discard"] as const)(
    "Under Pressure preserves the target and Magnitude through a copied %s choice",
    (step) => {
      const g = game(14);
      start(g, true);
      if (step === "discard") answer(g, "yes");
      const copy = Spec.fromState(structuredClone(g.state));
      if (step === "optional") answer(copy, "yes");
      answer(copy, copy.playerOne.at(ally, "hand").instanceId);
      settle(copy);
      expect(copy.playerOne.atk(copy.playerOne.contender())).toBe(2);
      expect(copy.playerOne.dfn(copy.playerOne.contender())).toBe(2);
      expect(copy.playerOne.handCount()).toBe(3);
      expect(g.playerOne.atk(g.playerOne.contender())).toBe(0);
    },
  );
  it("Under Pressure rejects another player and invalid discard answers without mutation", () => {
    const g = game();
    start(g);
    answer(g, "yes");
    const choice = g.state.pendingChoices[0];
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: "player-two",
        choiceId: choice.id,
        optionId: g.playerOne.at(ally, "hand").instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: g.playerTwo.at(ally, "clash").instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  });
  it("Under Pressure still attempts its required draw when the deck is empty", () => {
    const g = game(0, 1, hero, 0);
    start(g);
    discard(g);
    expect(g.state.phase.name).toBe("complete");
    expect(g.playerOne.at(ally, "oblivion")).toBeDefined();
  });

  it("Under Pressure fixes its bonus at resolution even when it later brings Magnitude to 15", () => {
    const g = game(14);
    start(g);
    answer(g, "no");
    settle(g);
    expect(
      Object.values(g.state.cards).filter(
        (card) => card.owner === "player-one" && card.zone === "oblivion",
      ),
    ).toHaveLength(15);
    expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(3);
    g.clashToDamage();
    expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(3);
  });
  it("Negated Under Pressure does not offer a discard, draw cards, or change stats", () => {
    const g = game(14);
    g.playerOne.play(pressure, g.playerOne.contender());
    g.playerTwo.respond(negate);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.handCount()).toBe(2);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(0);
  });
  it("Under Pressure can resolve in the defending player's buff step", () => {
    const g = Spec.fromFixture({
      turnNumber: 2,
      definitions: [hero, ally],
      playerOne: { contender: hero, clash: [ally] },
      playerTwo: {
        contender: hero,
        clash: [{ card: ally, ready: false }],
        hand: [pressure],
        resource: [resource],
      },
    });
    const target = g.playerTwo.at(ally, "clash");
    g.playerOne.attack(g.playerOne.at(ally, "clash"), target);
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    g.playerOne.passRound();
    expect(g.state.clash?.step).toBe("defenderBuff");
    g.playerTwo.play(pressure, target);
    settle(g);
    answer(g, "no");
    settle(g);
    expect(g.playerTwo.atk(target)).toBe(3);
    expect(g.playerTwo.dfn(target)).toBe(5);
  });
  it.each(["primary", "unpaid"] as const)(
    "Under Pressure rejects an illegal %s play without mutation",
    (kind) => {
      const g =
        kind === "primary"
          ? Spec.fromFixture({
              definitions: [hero],
              playerOne: { contender: hero, hand: [pressure], resource: [resource] },
            })
          : game(0, 2, hero, 8, false);
      const before = structuredClone(g.state);
      expect(g.playerOne.playFail(pressure, g.playerOne.contender())).toBeTruthy();
      expect(g.state).toEqual(before);
    },
  );
});
