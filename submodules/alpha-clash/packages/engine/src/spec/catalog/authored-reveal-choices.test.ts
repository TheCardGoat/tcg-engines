import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const moxie = getCard("ac-ac1-006");
const haven = getCard("ac-ac2-085");
const hero: AcContenderCard = {
  id: "reveal-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "reveal-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black", "blue"],
  cost: { total: 0 },
  effects: [],
};
const webber: AcClashCard = {
  id: "reveal-webber",
  name: "Webber, First",
  characterName: "Webber",
  cardType: "clash",
  colors: [],
  cost: { total: 2 },
  attack: 2,
  defense: 20,
};
const edwards: AcClashCard = {
  ...webber,
  id: "reveal-edwards",
  name: "Edwards, Second",
  characterName: "Edwards",
  cost: { total: 3 },
};
const expensive: AcClashCard = {
  ...webber,
  id: "reveal-expensive",
  name: "Webber, Expensive",
  cost: { total: 4 },
};
const wrong: AcClashCard = {
  ...webber,
  id: "reveal-wrong",
  name: "Other",
  characterName: "Other",
  cost: { total: 1 },
};
const relic: AcAccessoryCard = {
  id: "reveal-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const otherRelic: AcAccessoryCard = { ...relic, id: "reveal-other-relic", name: "Other Relic" };
const bounce: AcActionCard = {
  ...resource,
  id: "reveal-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
    },
  ],
};
const diminish: AcActionCard = {
  ...bounce,
  id: "reveal-diminish",
  name: "Diminish",
  effects: [{ type: "diminish", controller: "opponent", amount: 1 }],
};
function game(
  card = moxie,
  deck: readonly AcCardDefinition[] = [webber, edwards, resource, wrong],
  relics: readonly AcAccessoryCard[] = [],
  health = 20,
) {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [
      hero,
      resource,
      webber,
      edwards,
      expensive,
      wrong,
      relic,
      otherRelic,
      bounce,
      diminish,
      ...deck,
    ],
    playerOne: {
      contender: hero,
      health,
      hand: [card],
      deck,
      accessory: relics,
      resource: [resource, resource],
    },
    playerTwo: { contender: hero, hand: [bounce, diminish], accessory: [relic] },
  });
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
function modal(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal");
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  answer(g, option.id);
}
function revealMoxie(g: Spec) {
  g.playerOne.play(moxie);
  settle(g);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  answer(g, "yes");
}
function revealHaven(g: Spec) {
  g.playerOne.play(haven);
  settle(g);
}
function chooseRelic(g: Spec, chosen = relic) {
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
  answer(g, g.playerOne.at(chosen, "accessory").instanceId);
}

it("Moxie offers each eligible revealed card and can choose the second", () => {
  const g = game();
  revealMoxie(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal");
  expect(choice.options.map((o) => o.label)).toEqual([webber.name, edwards.name, "Take no card"]);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(3);
  expect(g.playerOne.at(webber, "deck")).toBeDefined();
  modal(g, edwards.name);
  expect(g.playerOne.at(edwards, "clash").ready).toBe(false);
  expect(g.playerOne.at(webber, "oblivion")).toBeDefined();
  expect(g.playerOne.at(resource, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    wrong.id,
  ]);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(3);
});
it("Moxie may reveal but decline putting an eligible card into play", () => {
  const g = game();
  revealMoxie(g);
  modal(g, "Take no card");
  for (const card of [webber, edwards, resource])
    expect(g.playerOne.at(card, "oblivion")).toBeDefined();
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("Moxie may decline the entire reveal before any cards are shown or moved", () => {
  const g = game();
  const order = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(moxie);
  settle(g);
  answer(g, "no");
  expect(g.state.deckOrder["player-one"]).toEqual(order);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Moxie excludes expensive, wrong-name and below-window cards", () => {
  const g = game(moxie, [expensive, wrong, resource, webber]);
  revealMoxie(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(webber, "deck")).toBeDefined();
  for (const card of [expensive, wrong, resource])
    expect(g.playerOne.at(card, "oblivion")).toBeDefined();
});
it.each([0, 1, 2])("Moxie handles a deck with %i remaining cards without a draw loss", (count) => {
  const g = game(moxie, [webber, edwards].slice(0, count));
  revealMoxie(g);
  if (count) modal(g, "Take no card");
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.phase.name).not.toBe("complete");
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(count);
});
it("Moxie does not offer a matching card that cannot be put into play", () => {
  const blocked: AcClashCard = { ...webber, cannotPutIntoPlay: true };
  const g = game(moxie, [blocked, edwards, resource]);
  revealMoxie(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal");
  expect(choice.options.map((o) => o.label)).toEqual([edwards.name, "Take no card"]);
  modal(g, "Take no card");
  expect(g.playerOne.at(webber, "oblivion")).toBeDefined();
});
it("Moxie's selected card fires Enter after the revealed remainder has moved", () => {
  const entering: AcClashCard = {
    ...edwards,
    abilities: [
      {
        kind: "triggered",
        text: "Enter: draw one.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = game(moxie, [webber, entering, resource, wrong]);
  revealMoxie(g);
  modal(g, edwards.name);
  expect(g.playerOne.at(wrong, "hand")).toBeDefined();
  expect(g.playerOne.at(webber, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
});
it("Moxie's saved revealed-card choice preserves ownership and rejects invalid answers", () => {
  const g = game();
  revealMoxie(g);
  const copy = Spec.fromState(structuredClone(g.state));
  const choice = copy.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal");
  const before = structuredClone(copy.state);
  copy.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: choice.id,
    optionId: choice.options[0].id,
  });
  expect(copy.state).toEqual(before);
  copy.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: choice.id,
    optionId: "not-revealed",
  });
  expect(copy.state).toEqual(before);
  modal(copy, edwards.name);
  expect(copy.playerOne.at(edwards, "clash").ready).toBe(false);
  expect(g.playerOne.at(edwards, "deck")).toBeDefined();
});
it("Haven reveals before its target and health-payment choices; declining keeps the card on top", () => {
  const g = game(haven, [edwards, resource], [relic]);
  revealHaven(g);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(1);
  expect(g.playerOne.health()).toBe(20);
  chooseRelic(g);
  answer(g, "no");
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.at(relic, "accessory").counters.collection ?? 0).toBe(0);
  expect(g.state.deckOrder["player-one"][0]).toBe(g.playerOne.at(edwards, "deck").instanceId);
});
it("Haven pays the initial cost, adds counters only to the selected Relic and takes the revealed card", () => {
  const g = game(haven, [edwards, resource], [relic, otherRelic]);
  revealHaven(g);
  chooseRelic(g, otherRelic);
  answer(g, "yes");
  expect(g.playerOne.health()).toBe(17);
  expect(g.playerOne.at(otherRelic, "accessory").counters.collection).toBe(2);
  expect(g.playerOne.at(relic, "accessory").counters.collection ?? 0).toBe(0);
  expect(g.playerOne.at(edwards, "hand")).toBeDefined();
  expect(g.state.moveLog.filter((e) => e.type === "ability.cost.health")).toHaveLength(1);
  expect(g.state.moveLog.filter((e) => e.type === "effect.damage")).toHaveLength(0);
});
it("Haven still reveals without a friendly Relic but cannot pay or receive the card", () => {
  const g = game(haven, [edwards, resource]);
  revealHaven(g);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.at(edwards, "deck")).toBeDefined();
});
it("Haven's empty-deck reveal creates no payment or target choice", () => {
  const g = game(haven, [], [relic]);
  revealHaven(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.phase.name).not.toBe("complete");
  expect(g.playerOne.health()).toBe(20);
});
it.each([1, 2, 3])(
  "Haven requires a full three-health payment with %i health available",
  (health) => {
    const g = game(haven, [edwards, resource], [relic], health);
    revealHaven(g);
    chooseRelic(g);
    answer(g, "yes");
    if (health < 3) {
      expect(g.playerOne.health()).toBe(health);
      expect(g.playerOne.at(edwards, "deck")).toBeDefined();
      expect(g.playerOne.at(relic, "accessory").counters.collection ?? 0).toBe(0);
    } else {
      expect(g.playerOne.health()).toBe(0);
      expect(g.playerOne.at(edwards, "hand")).toBeDefined();
      expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two" });
    }
  },
);
it("Haven can pay a zero initial cost without losing health", () => {
  const g = game(haven, [resource], [relic], 1);
  revealHaven(g);
  chooseRelic(g);
  answer(g, "yes");
  expect(g.playerOne.health()).toBe(1);
  expect(g.playerOne.at(resource, "hand")).toBeDefined();
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(2);
});
it("A saved Haven payment keeps the revealed binding, target and cost", () => {
  const g = game(haven, [edwards, resource], [relic]);
  revealHaven(g);
  chooseRelic(g);
  const copy = Spec.fromState(structuredClone(g.state));
  const choice = copy.state.pendingChoices[0];
  const before = structuredClone(copy.state);
  copy.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: choice.id,
    optionId: "yes",
  });
  expect(copy.state).toEqual(before);
  answer(copy, "yes");
  expect(copy.playerOne.health()).toBe(17);
  expect(copy.playerOne.at(edwards, "hand")).toBeDefined();
  expect(g.playerOne.health()).toBe(20);
});
it("A response removing Haven's only friendly Relic prevents its payment and card receipt", () => {
  const g = game(haven, [edwards, resource], [relic]);
  g.playerOne.play(haven);
  g.playerTwo.respond(bounce, g.playerOne.at(relic, "accessory"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.at(edwards, "deck")).toBeDefined();
});
it("A response changes the card Haven reveals and the initial cost it pays", () => {
  const g = game(haven, [expensive, edwards, resource], [relic]);
  g.playerOne.play(haven);
  g.playerTwo.respond(diminish);
  settle(g);
  chooseRelic(g);
  answer(g, "yes");
  expect(g.playerOne.health()).toBe(17);
  expect(g.playerOne.at(edwards, "hand")).toBeDefined();
  expect(g.playerOne.at(expensive, "oblivion")).toBeDefined();
});
it.each([0, 3])("Activated abilities pay a %i health cost before their effects", (amount) => {
  const payer: AcClashCard = {
    ...wrong,
    id: "reveal-health-payer",
    name: "Health Payer",
    abilities: [
      {
        kind: "activated",
        text: "Pay health: get +1/+0.",
        cost: { kind: "health", amount },
        effects: [
          {
            type: "modifyStats",
            target: { type: "source" },
            attack: 1,
            defense: 0,
            duration: "endOfTurn",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, payer],
    playerOne: { contender: hero, health: 5, clash: [payer] },
  });
  g.playerOne.activate(payer, 0);
  expect(g.playerOne.health()).toBe(5 - amount);
  expect(g.playerOne.atk(payer)).toBe(3);
  expect(g.state.moveLog.find((entry) => entry.type === "ability.cost.health")?.message).toContain(
    `${amount} health`,
  );
});
it("An activated health cost rejects before effects or mutation when health is insufficient", () => {
  const payer: AcClashCard = {
    ...wrong,
    id: "reveal-health-payer",
    name: "Health Payer",
    abilities: [
      {
        kind: "activated",
        text: "Pay three health: get +1/+0.",
        cost: { kind: "health", amount: 3 },
        effects: [
          {
            type: "modifyStats",
            target: { type: "source" },
            attack: 1,
            defense: 0,
            duration: "endOfTurn",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, payer],
    playerOne: { contender: hero, health: 2, clash: [payer] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(payer, 0)).toContain("health cost");
  expect(g.state).toEqual(before);
});

it("Moxie uses printed character names instead of title substrings (205, AC1-006)", () => {
  const misleading: AcClashCard = {
    ...webber,
    id: "moxie-misleading",
    name: "Webber's Impostor",
    characterName: "Impostor",
  };
  const hiddenWebber: AcClashCard = {
    ...webber,
    id: "moxie-alias",
    name: "A Different Title",
    characterName: "Webber",
  };
  const hiddenEdwards: AcClashCard = {
    ...edwards,
    id: "moxie-other-alias",
    name: "Another Title",
    characterName: "Edwards",
  };
  const g = game(moxie, [misleading, hiddenWebber, hiddenEdwards]);
  revealMoxie(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected revealed choice");
  expect(c.options.map((o) => o.label)).toEqual([
    hiddenWebber.name,
    hiddenEdwards.name,
    "Take no card",
  ]);
  modal(g, hiddenEdwards.name);
  expect(g.playerOne.at(hiddenEdwards, "clash").ready).toBe(false);
  expect(g.playerOne.zone(misleading)).toBe("oblivion");
  expect(g.playerOne.zone(hiddenWebber)).toBe("oblivion");
});
it("Moxie preserves the exact second same-name selection through JSON", () => {
  const g = game(moxie, [webber, webber, resource]);
  const ids = [...g.state.deckOrder["player-one"]];
  revealMoxie(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  const c = saved.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected revealed choice");
  answer(saved, c.options[1].id);
  expect(saved.state.cards[ids[1]]).toMatchObject({ zone: "clash", ready: false });
  expect(saved.state.cards[ids[0]].zone).toBe("oblivion");
});
