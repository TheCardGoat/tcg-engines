import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcEffect } from "@tcg/alpha-clash-types";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { staged, white, blue, triggers, resolve, select, roundTrip } from "./nexus-helpers.ts";

const valen = staged(91),
  breed = staged(138),
  plan = staged(141);
const target = {
  type: "card",
  zones: ["clash"],
  controller: "opponent",
  cardTypes: ["clash"],
  chosen: true,
} as const;
const engage: AcEffect = { type: "engage", target };
const spell = action({
  id: "redirect-simple",
  name: "Engage",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [engage],
});
const strong = clashCard({
  id: "big",
  name: "Big",
  colors: [],
  affiliation: "alpha",
  attack: 5,
  defense: 6,
  cost: { total: 0 },
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Engage an opposing Clash card.",
      effects: [engage],
    },
    { kind: "activated", text: "Engage an opposing Clash card.", effects: [engage] },
  ],
});
const safe = clashCard({
  ...strong,
  id: "safe",
  name: "Safe",
  affiliation: "alpha",
  keywords: ["safeguard"],
  abilities: [],
});
const other = clashCard({
  ...strong,
  id: "other",
  name: "Other",
  affiliation: "rogue",
  abilities: [],
});
const modal: AcActionCard = {
  ...spell,
  id: "modes",
  name: "Modes",
  effects: [],
  modes: [
    { label: "Ready", effects: [{ type: "ready", target }] },
    { label: "Engage", effects: [engage] },
  ],
};
const multi: AcActionCard = {
  ...spell,
  id: "multiple",
  name: "Pair",
  targetDeclaration: { target, min: 2, max: 2 },
  effects: [{ type: "engage", target: { type: "selected" } }],
};
const definitions = [...stagedCardData, spell, strong, safe, other, modal, multi];

it.each(["play", "activate", "trigger", "modal"] as const)(
  "91 uses the original %s selector after a paid change and a reload",
  (kind) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [kind === "trigger" ? strong : kind === "modal" ? modal : spell],
        clash: kind === "trigger" ? [] : [strong],
      },
      playerTwo: { clash: [valen, hawk, safe, other], resource: [white, white] },
    });
    const victim = g.playerTwo.at(hawk, "clash");
    if (kind === "trigger") {
      g.playerOne.play(strong);
      for (let n = 0; n < 6 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
        g.asPlayer(g.state.responseWindow.openFor).passRound();
      resolve(g, victim.instanceId);
    }
    if (kind === "activate") g.playerOne.activate(strong, 1, victim);
    if (kind === "play") g.playerOne.play(spell, victim);
    if (kind === "modal")
      g.run({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.hand(modal).instanceId,
        modeIndex: 1,
        targetId: victim.instanceId,
      });
    const decision = g.state.pendingChoices[0];
    expect(decision?.playerId).toBe("player-two");
    expect(decision?.kind).toBe("option");
    g = roundTrip(g);
    resolve(g, "yes");
    g = roundTrip(g);
    const choices = g.state.pendingChoices[0];
    if (choices?.kind !== "modal") throw Error("Expected replacement target");
    expect(choices.options.map((o) => o.label).sort()).toEqual(
      [valen.name, other.name, "Decline"].sort(),
    );
    select(g, other.name);
    triggers(g);
    expect(g.playerTwo.ready(hawk)).toBe(true);
    expect(g.playerTwo.ready(other)).toBe(false);
    expect(g.playerTwo.ready(safe)).toBe(true);
    expect(g.playerOne.ready(strong)).toBe(true);
    expect(g.state.moveLog.filter((m) => m.type === "effect.changeTarget")).toHaveLength(1);
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.zone === "resource" && c.controller === "player-two" && !c.ready,
      ),
    ).toHaveLength(2);
  },
);
it.each(["decline", "decline-after-pay", "unpaid"])(
  "91 keeps the original target when %s",
  (mode) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [spell] },
      playerTwo: {
        clash: [valen, hawk],
        resource: mode === "unpaid" ? [white, blue] : [white, white],
      },
    });
    g.playerOne.play(spell, g.playerTwo.at(hawk, "clash"));
    if (mode === "decline") resolve(g, "no");
    if (mode === "decline-after-pay") {
      resolve(g, "yes");
      select(g, "Decline");
    }
    triggers(g);
    expect(g.playerTwo.ready(hawk)).toBe(false);
    expect(g.playerTwo.ready(valen)).toBe(true);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("91 cannot reuse the other target in a pair and does not change the other slot", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [multi] },
    playerTwo: { clash: [valen, hawk, other], resource: [white, white] },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.hand(multi).instanceId,
    targetId: g.playerTwo.at(hawk, "clash").instanceId,
    targetIds: [g.playerTwo.at(other, "clash").instanceId],
  });
  g.resolveTriggerOrder();
  resolve(g, "yes");
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("Expected alternatives");
  expect(p.options.map((o) => o.label).sort()).toEqual([valen.name, "Decline"].sort());
  select(g, valen.name);
  triggers(g);
  expect(g.playerTwo.ready(valen)).toBe(false);
  expect([hawk, other].filter((c) => g.playerTwo.ready(c))).toHaveLength(1);
});
it.each([true, false])(
  "138 moves only in response to a play targeting its host, with optional redirect (%s)",
  (move) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [strong, hawk], accessory: [breed], resource: [blue, blue] },
      playerTwo: { hand: [spell, spell] },
    });
    g.playerOne.attach(breed, hawk);
    expect(g.playerOne.dfn(hawk)).toBe(4);
    g.playerOne.endTurn();
    triggers(g);
    g.playerTwo.pass();
    g.playerTwo.play(spell, g.playerOne.at(strong, "clash"));
    expect(g.playerOne.activateFail(breed, 1)).toBeTruthy();
    triggers(g);
    g.playerTwo.play(spell, g.playerOne.at(hawk, "clash"));
    g.playerOne.activate(breed, 1);
    triggers(g);
    g = roundTrip(g);
    select(g, move ? strong.name : "Decline");
    triggers(g);
    expect(g.playerOne.ready(hawk)).toBe(move);
    expect(g.playerOne.at(breed, "clash").attachedTo).toBe(
      g.playerOne.at(move ? strong : hawk, "clash").instanceId,
    );
    expect(g.playerOne.dfn(strong)).toBe(move ? 8 : 6);
    g.playerTwo.endTurn();
    triggers(g);
    expect(g.playerOne.zone(breed)).toBe("accessory");
    expect(g.playerOne.at(breed, "accessory").attachedTo).toBeUndefined();
  },
);
it("141 shuffles only the answered object into its owner's deck, making the play lose its target", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [spell] },
    playerTwo: { hand: [plan], resource: [blue, blue], clash: [hawk, other] },
  });
  const id = g.playerTwo.at(hawk, "clash").instanceId;
  g.playerOne.play(spell, g.playerTwo.at(hawk, "clash"));
  g.playerTwo.respond(plan);
  triggers(g);
  expect(g.state.cards[id].zone).toBe("deck");
  expect(g.state.deckOrder["player-two"].filter((card) => card === id)).toHaveLength(1);
  expect(g.playerTwo.ready(other)).toBe(true);
});
