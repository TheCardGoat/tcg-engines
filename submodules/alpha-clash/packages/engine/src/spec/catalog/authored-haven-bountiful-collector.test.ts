import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const hero: AcContenderCard = {
  id: "collector-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "collector-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const gift: AcActionCard = { ...resource, id: "collector-gift", name: "Gift" };
const defeat: AcActionCard = {
  ...resource,
  id: "collector-defeat",
  name: "Defeat",
  effects: [
    {
      type: "dealDamage",
      damageType: "non-clash",
      amount: 2,
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const accessory: AcAccessoryCard = {
  id: "collector-accessory",
  name: "Accessory",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const other: AcAccessoryCard = { ...accessory, id: "collector-other", name: "Other Accessory" };
const trap = getCard("ac-ac3-046");
const printings = ["ac-ac1-094", "ac-ac1-095"];
function fixture(id: string, gifts = true) {
  const card = getCard(id);
  const g = Spec.fromFixture({
    definitions: [hero, resource, gift, defeat, accessory, other],
    playerOne: {
      contender: hero,
      hand: gifts ? [card, gift, defeat, getCard(printings.find((p) => p !== id)!)] : [card],
      resource: [resource, resource, resource, resource],
      oblivion: [accessory, other, trap, resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [getCard(printings.find((p) => p !== id)!)],
      resource: [resource, resource],
      oblivion: [accessory],
      deck: [resource, resource],
    },
  });
  return { g, card };
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  const option =
    choice?.kind === "target"
      ? choice.candidates
          .map((id) => ({ id, label: g.state.definitions[g.state.cards[id].definitionId].name }))
          .find((o) => o.label === label)
      : choice && (choice.kind === "option" || choice.kind === "modal")
        ? choice.options.find((o) => o.label === label)
        : undefined;
  if (!choice || !option) throw new Error("Missing choice: " + label);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
}
it.each(printings)("%s puts a selected hand card into resources engaged", (id) => {
  const { g, card } = fixture(id);
  const selected = g.playerOne.at(gift, "hand");
  g.playerOne.play(card);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(1);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "Yes");
  choose(saved, "Gift");
  expect(saved.state.cards[selected.instanceId]).toMatchObject({
    zone: "resource",
    ready: false,
    faceDown: false,
  });
  expect(saved.playerOne.at(defeat, "hand").zone).toBe("hand");
  expect(g.zone(selected)).toBe("hand");
});
it.each(printings)("%s can decline the resource placement", (id) => {
  const { g, card } = fixture(id);
  const selected = g.playerOne.at(gift, "hand");
  g.playerOne.play(card);
  settle(g);
  choose(g, "No");
  expect(g.zone(selected)).toBe("hand");
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource",
    ),
  ).toHaveLength(4);
});
it.each(printings)("%s does not offer a card selection with an empty hand", (id) => {
  const { g, card } = fixture(id, false);
  g.playerOne.play(card);
  settle(g);
  choose(g, "Yes");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(card, "clash").zone).toBe("clash");
});
it.each(printings)("%s selects a friendly non-Trap Accessory on Defeat", (id) => {
  const { g, card } = fixture(id);
  const selected = g.playerOne.at(other, "oblivion");
  const unselected = g.playerOne.at(accessory, "oblivion");
  const played = g.playerOne.play(card);
  settle(g);
  choose(g, "No");
  g.playerOne.play(defeat, played);
  settle(g);
  const choice = g.state.pendingChoices[0];
  expect(
    choice.kind === "target"
      ? choice.candidates
          .map((id) => g.state.definitions[g.state.cards[id].definitionId].name)
          .sort()
      : [],
  ).toEqual(["Accessory", "Other Accessory"].sort());
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "Other Accessory");
  expect(saved.state.cards[selected.instanceId].zone).toBe("hand");
  expect(saved.state.cards[unselected.instanceId].zone).toBe("oblivion");
  expect(saved.state.cards[played.instanceId].zone).toBe("oblivion");
  expect(saved.playerTwo.at(accessory, "oblivion").zone).toBe("oblivion");
});
it.each(printings)("%s consumes the family limit even after Defeat", (id) => {
  const { g, card } = fixture(id);
  const second = getCard(printings.find((p) => p !== id)!);
  const played = g.playerOne.play(card);
  settle(g);
  choose(g, "No");
  g.playerOne.play(defeat, played);
  settle(g);
  choose(g, "Accessory");
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(second)).toContain("named play limit");
  expect(g.state).toEqual(before);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.pass();
  g.playerTwo.play(second);
  settle(g);
  expect(g.playerTwo.at(second, "clash").zone).toBe("clash");
});
