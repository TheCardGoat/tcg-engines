import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcAccessoryCard, AcAbility, AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const place = getCard("ac-ac3-031");
const resource: AcActionCard = {
  id: "defiled-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const other: AcClashCard = {
  id: "defiled-other",
  name: "Other",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 9,
};
function clash(abilities: readonly AcAbility[], extra: Partial<AcClashCard> = {}): AcClashCard {
  return { ...other, id: "defiled-clash", name: "Enter Card", abilities, ...extra };
}
const draw: AcAbility = {
  kind: "triggered",
  text: "Enter: draw one",
  trigger: { event: "enterPlay" },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
function setup(card: AcClashCard, friendly = false) {
  return Spec.fromFixture({
    definitions: [resource, card, other],
    playerOne: {
      hand: [place],
      resource: [resource, resource, resource, resource],
      clash: friendly ? [card, other] : [other],
      deck: [resource, resource, resource],
    },
    playerTwo: { clash: friendly ? [other] : [card, other], deck: [resource, resource] },
  });
}
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function play(game: Spec, card: AcClashCard, friendly = false) {
  game.playerOne.play(place);
  game.playerTwo.passRound();
  answer(game, (friendly ? game.playerOne : game.playerTwo).at(card, "clash").instanceId);
}
it("Defiled Place replays an opposing Enter draw for its own player without transferring the card", () => {
  const card = clash([draw]);
  const game = setup(card);
  const original = structuredClone(game.playerTwo.at(card, "clash"));
  play(game, card);
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.playerTwo.handCount()).toBe(0);
  expect(game.playerTwo.at(card, "clash")).toEqual(original);
  expect(game.playerOne.atk(other)).toBe(4);
  expect(game.playerTwo.atk(other)).toBe(4);
});
it("A friendly Enter effect also resolves again", () => {
  const card = clash([draw]);
  const game = setup(card, true);
  play(game, card, true);
  expect(game.playerOne.handCount()).toBe(1);
});
it("A card without Enter effects remains a legal target", () => {
  const card = clash([]);
  const game = setup(card);
  play(game, card);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.handCount()).toBe(0);
});
it("Optional Enter effects are answered by Defiled Place's controller", () => {
  const card = clash([{ ...draw, optional: true }]);
  const game = setup(card);
  play(game, card);
  expect(game.state.pendingChoices[0]?.playerId).toBe("player-one");
  answer(game, "no");
  expect(game.playerOne.handCount()).toBe(0);
});
it("A paid Enter option uses the replay controller's resources", () => {
  const card = clash([
    {
      ...draw,
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { green: 1 } } },
    },
  ]);
  const game = setup(card);
  play(game, card);
  answer(game, "yes");
  expect(game.playerOne.handCount()).toBe(1);
  expect(
    Object.values(game.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("Conditional Enter effects use the replay controller's health", () => {
  const card = clash([
    {
      ...draw,
      effects: [
        {
          type: "conditional",
          condition: {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 10 },
          },
          then: draw.effects,
        },
      ],
    },
  ]);
  const game = setup(card);
  game.state.players["player-one"].health = 10;
  game.state.players["player-two"].health = 30;
  play(game, card);
  expect(game.playerOne.handCount()).toBe(1);
});
it("Replayed chosen effects ask for a new legal target", () => {
  const card = clash([
    {
      ...draw,
      effects: [
        {
          type: "addCounters",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
          counter: "temper",
          amount: 1,
        },
      ],
    },
  ]);
  const game = setup(card);
  play(game, card);
  const choice = game.state.pendingChoices[0];
  expect(choice.kind).toBe("target");
  answer(game, game.playerOne.at(other, "clash").instanceId);
  expect(game.playerOne.at(other, "clash").counters.temper).toBe(1);
  expect(game.playerTwo.at(other, "clash").counters.temper).toBeUndefined();
});
it("Several Enter abilities wait for earlier choices before continuing", () => {
  const card = clash([{ ...draw, optional: true }, draw]);
  const game = setup(card);
  play(game, card);
  expect(game.playerOne.handCount()).toBe(0);
  answer(game, "no");
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("A copied match retains replay control through nested choices", () => {
  const card = clash([
    {
      ...draw,
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          effects: [
            {
              type: "conditional",
              condition: {
                type: "contenderHealth",
                controller: "friendly",
                comparison: { operator: "lte", value: 10 },
              },
              then: draw.effects,
            },
          ],
        },
      ],
    },
  ]);
  const game = setup(card);
  game.state.players["player-one"].health = 10;
  game.state.players["player-two"].health = 30;
  play(game, card);
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, copy.playerOne.at(other, "clash").instanceId);
  expect(copy.playerOne.handCount()).toBe(1);
  expect(game.playerOne.handCount()).toBe(0);
});
it("Attack and Defeat abilities are not replayed", () => {
  const card = clash([
    { ...draw, trigger: { event: "attackDeclared" } },
    { ...draw, trigger: { event: "defeated" } },
  ]);
  const game = setup(card);
  play(game, card);
  expect(game.playerOne.handCount()).toBe(0);
});
it("Safeguard prevents choosing an opposing card", () => {
  const card = clash([draw], { keywords: ["safeguard"] });
  const game = setup(card);
  game.playerOne.play(place);
  game.playerTwo.passRound();
  const choice = game.state.pendingChoices[0];
  if (choice.kind !== "target") throw new Error("Expected target choice");
  expect(choice.candidates).not.toContain(game.playerTwo.at(card, "clash").instanceId);
  answer(game, game.playerOne.at(other, "clash").instanceId);
});
it("Awe Factor is an Enter effect and uses the replay controller", () => {
  const card = clash([], { keywords: ["awe-factor"], keywordValues: { "awe-factor": 2 } });
  const game = setup(card);
  play(game, card);
  expect(game.playerOne.atk(other)).toBe(4);
  expect(game.playerTwo.atk(other)).toBe(2);
  expect(game.playerTwo.atk(card)).toBe(4);
});
it("Suppressed Enter abilities do not resolve", () => {
  const card = clash([draw]);
  const game = setup(card);
  game.playerTwo
    .at(card, "clash")
    .temporaryMods.push({ suppressAbilities: true, expires: "endOfTurn" });
  play(game, card);
  expect(game.playerOne.handCount()).toBe(0);
});
it("Later effects retain the new target instead of asking for it again", () => {
  const target = {
    type: "card",
    controller: "friendly",
    cardTypes: ["clash"],
    chosen: true,
  } as const;
  const card = clash([
    {
      ...draw,
      effects: [
        { type: "addCounters", target, counter: "temper", amount: 1 },
        { type: "engage", target },
      ],
    },
  ]);
  const game = setup(card);
  play(game, card);
  answer(game, game.playerOne.at(other, "clash").instanceId);
  expect(game.playerOne.at(other, "clash").counters.temper).toBe(1);
  expect(game.playerOne.at(other, "clash").ready).toBe(false);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("An event caused by replay resolves another card's trigger for its actual controller", () => {
  const card = clash([
    {
      ...draw,
      effects: [
        { type: "engage", target: { type: "card", controller: "opponent", cardTypes: ["clash"] } },
      ],
    },
  ]);
  const watcher: AcClashCard = {
    ...other,
    id: "defiled-watcher",
    abilities: [{ ...draw, trigger: { event: "becomesEngaged" } }],
  };
  const game = Spec.fromFixture({
    definitions: [resource, card, watcher],
    playerOne: {
      hand: [place],
      resource: [resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: { clash: [card, watcher], deck: [resource, resource] },
  });
  play(game, card);
  expect(game.playerOne.handCount()).toBe(0);
  expect(game.playerTwo.handCount()).toBe(1);
});
it("Explicit event-source player choices retain replay control", () => {
  const card = clash([{ ...draw, optional: true, choicePlayer: "eventSource" }]);
  const game = setup(card);
  play(game, card);
  expect(game.state.pendingChoices[0]?.playerId).toBe("player-one");
  answer(game, "yes");
  expect(game.playerOne.handCount()).toBe(1);
});

it("Replayed Moxie lets the player choose their Weapon for the selected card", () => {
  const card = getCard("ac-ac1-011");
  if (card.cardType !== "clash") throw new Error("Expected Moxie");
  const weapon: AcAccessoryCard = {
    id: "defiled-weapon",
    name: "Weapon",
    cardType: "accessory",
    subtype: "weapon",
    colors: [],
    cost: { total: 0 },
    attachCost: {},
  };
  const game = Spec.fromFixture({
    definitions: [resource, weapon],
    playerOne: { hand: [place], resource: [resource, resource, resource], accessory: [weapon] },
    playerTwo: { clash: [card] },
  });
  play(game, card);
  answer(game, "yes");
  answer(game, game.playerOne.at(weapon, "accessory").instanceId);
  expect(game.playerOne.at(weapon, "clash").attachedTo).toBe(
    game.playerTwo.at(card, "clash").instanceId,
  );
  expect(game.playerTwo.at(card, "clash").controller).toBe("player-two");
});
it("Replayed two-target attachment keeps its chosen Weapon while choosing the host", () => {
  const weapon: AcAccessoryCard = {
    id: "defiled-two-target-weapon",
    name: "Weapon",
    cardType: "accessory",
    subtype: "weapon",
    colors: [],
    cost: { total: 0 },
    attachCost: {},
  };
  const card = clash([
    {
      ...draw,
      effects: [
        {
          type: "attach",
          weapon: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            zones: ["accessory"],
            chosen: true,
          },
          host: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ]);
  const game = Spec.fromFixture({
    definitions: [resource, weapon, card, other],
    playerOne: {
      hand: [place],
      resource: [resource, resource, resource],
      clash: [other],
      accessory: [weapon],
    },
    playerTwo: { clash: [card] },
  });
  play(game, card);
  answer(game, game.playerOne.at(weapon, "accessory").instanceId);
  answer(game, game.playerOne.at(other, "clash").instanceId);
  expect(game.playerOne.at(weapon, "clash").attachedTo).toBe(
    game.playerOne.at(other, "clash").instanceId,
  );
});
