import { white } from "./nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const harbinger = getCard("ac-ac2-121");
const rare = getCard("ac-ac2-128");
const ally = clashCard({
  id: "harbinger-ally",
  name: "Sendable ally",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  keywords: ["safeguard"],
});
const resource = getCard("ac-ac1-019");
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error(`Expected modal choice, got ${choice?.kind}`);
  const option = choice.options.find((entry) => entry.label === label);
  if (!option) throw new Error(`Missing ${label}: ${JSON.stringify(choice.options)}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
}
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected pending choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
const send = action({
  id: "harbinger-send",
  name: "Send ally",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash"], nameIncludes: "Sendable ally" },
    },
  ],
});
const defeat = action({
  id: "harbinger-defeat",
  name: "Defeat ally",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", zones: ["clash"], nameIncludes: "Sendable ally" },
      amount: 20,
      damageType: "non-clash",
    },
  ],
});

it.each([harbinger, rare])(
  "$name only offers sendable opposing Clash cards at resolution (605.2b)",
  (card) => {
    const g = Spec.fromFixture({
      definitions: [ally],
      playerOne: {
        hand: [card],
        resource: [resource, resource, resource, resource, white, white],
        clash: [ally],
      },
      playerTwo: { clash: [{ card: harbinger, ready: false }, ally] },
    });
    g.playerOne.play(card);
    settle(g);
    const choice = g.state.pendingChoices[0];
    expect(choice).toMatchObject({ kind: "modal", playerId: "player-two" });
    if (choice?.kind !== "modal") throw new Error("Expected opponent selection");
    expect(choice.options.map((option) => option.label)).toEqual([ally.name]);
    // Safeguard does not protect against an untargeted send chosen by the opponent.
    choose(g, ally.name);
    expect(g.playerTwo.zone(ally)).toBe("oblivion");
    expect(g.playerTwo.zone(harbinger)).toBe("clash");
    expect(g.playerOne.zone(ally)).toBe("clash");
  },
);

it("Harbinger finishes Enter without an impossible choice when all opposing Clash cards are protected", () => {
  const g = Spec.fromFixture({
    playerOne: {
      hand: [harbinger],
      resource: [resource, resource, resource, resource, white, white],
    },
    playerTwo: { clash: [{ card: harbinger, ready: false }] },
  });
  g.playerOne.play(harbinger);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(harbinger)).toBe("clash");
  expect(g.state.responseWindow).toBeNull();
});

it.each([send, defeat])(
  "Harbinger can heal on an opponent's Clash being lost to $name during its controller's turn",
  (loss) => {
    const g = Spec.fromFixture({
      definitions: [ally, loss],
      playerOne: { clash: [harbinger], hand: [loss], health: 20 },
      playerTwo: { clash: [ally] },
    });
    g.playerOne.play(loss);
    settle(g);
    expect(g.playerTwo.zone(ally)).toBe("oblivion");
    choose(g, "Gain two health");
    answer(g, "yes");
    settle(g);
    expect(g.playerOne.health()).toBe(22);
    expect(g.playerTwo.health()).toBe(25);
  },
);

it("Harbinger can decline the optional benefit", () => {
  const g = Spec.fromFixture({
    definitions: [ally, send],
    playerOne: { clash: [harbinger, ally], hand: [send], health: 20 },
  });
  g.playerOne.play(send);
  settle(g);
  choose(g, "Gain two health");
  answer(g, "no");
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("Harbinger's Foretell mode can bottom the viewed card before drawing and survives persistence", () => {
  const g = Spec.fromFixture({
    definitions: [ally, send],
    playerOne: { clash: [harbinger, ally], hand: [send], deck: [resource, ally], health: 20 },
  });
  g.playerOne.play(send);
  settle(g);
  choose(g, "Foretell one, then draw");
  answer(g, "yes");
  const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(restored, "1");
  settle(restored);
  expect(restored.playerOne.zone(resource)).toBe("deck");
  expect(restored.playerOne.at(ally, "hand")).toBeTruthy();
  expect(restored.state.deckOrder["player-one"]).toEqual([
    restored.playerOne.at(resource, "deck").instanceId,
  ]);
  expect(restored.playerOne.health()).toBe(20);
});

it("Harbinger shares the once-per-turn limit across defeat and send events", () => {
  const g = Spec.fromFixture({
    definitions: [ally, send, defeat],
    playerOne: { clash: [harbinger], hand: [send, defeat, ally], health: 20 },
    playerTwo: { clash: [ally] },
  });
  g.playerOne.play(defeat);
  settle(g);
  choose(g, "Gain two health");
  answer(g, "yes");
  settle(g);
  g.playerOne.play(ally);
  settle(g);
  g.playerOne.play(send);
  settle(g);
  expect(g.playerOne.zone(ally)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(22);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("Harbinger does not offer its loss benefit on the opponent's turn", () => {
  const g = Spec.fromFixture({
    definitions: [ally, send],
    playerOne: { hand: [send], clash: [ally] },
    playerTwo: { clash: [harbinger], health: 20 },
  });
  g.playerOne.play(send);
  settle(g);
  expect(g.playerOne.zone(ally)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(20);
});

it.each([false, true])(
  "An engaged Harbinger still dies to lethal damage; own-turn=%s",
  (ownTurn) => {
    const kill = action({
      ...defeat,
      id: "harbinger-kill",
      effects: [
        {
          type: "dealDamage",
          target: { type: "card", zones: ["clash"] },
          amount: 20,
          damageType: "non-clash",
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [kill],
      playerOne: { hand: [kill], clash: ownTurn ? [{ card: harbinger, ready: false }] : [] },
      playerTwo: { clash: ownTurn ? [] : [{ card: harbinger, ready: false }] },
    });
    g.playerOne.play(kill);
    settle(g);
    expect(g.asPlayer(ownTurn ? "player-one" : "player-two").zone(harbinger)).toBe("oblivion");
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
