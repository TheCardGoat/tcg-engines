import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const dragon = getCard("ac-sotv-038");
const resource = getCard("ac-ac1-019");
const body = clashCard({
  id: "anzudak-body",
  name: "Ground body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const flier = clashCard({
  ...body,
  affiliation: "alpha",
  id: "anzudak-flier",
  name: "Flying body",
  keywords: ["flight"],
});
const interceptor = clashCard({
  ...body,
  affiliation: "alpha",
  id: "anzudak-interceptor",
  name: "Intercepting body",
  keywords: ["interception"],
});
const wrath = action({
  id: "anzudak-wrath",
  name: "Wrath fixture",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    { type: "wrath", effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }] },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
it.each([flier, interceptor])(
  "Anzudak rejects a ground obstructor but accepts $name",
  (obstructor) => {
    const g = Spec.fromFixture({
      definitions: [body, obstructor],
      playerOne: { clash: [dragon] },
      playerTwo: { clash: [body, obstructor] },
    });
    g.playerOne.attack(dragon, g.playerTwo.contender());
    g.playerTwo.passRound();
    const before = structuredClone(g.state);
    expect(g.playerTwo.obstructFail([body])).toContain("Flight or Interception");
    expect(g.state).toEqual(before);
    g.playerTwo.obstruct([obstructor]);
    expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(obstructor, "clash").instanceId]);
  },
);
it.each([body, flier])("Anzudak itself may obstruct $name", (attacker) => {
  const g = Spec.fromFixture({
    definitions: [attacker],
    playerOne: { clash: [attacker] },
    playerTwo: { clash: [dragon] },
  });
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([dragon]);
  expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(dragon, "clash").instanceId]);
});
it.each(["yes", "no"])(
  "Anzudak's optional Wrath draw resolves after bottoming and survives JSON (%s)",
  (choice) => {
    const g = Spec.fromFixture({
      definitions: [wrath],
      playerOne: { hand: [wrath, dragon], deck: [resource], health: 20 },
    });
    g.playerOne.play(wrath);
    settle(g);
    const c = g.state.pendingChoices[0];
    if (c?.kind !== "modal") throw new Error("Expected Wrath selection");
    const o = c.options.find((o) => o.label.includes("Anzudak"));
    if (!o) throw new Error("Missing dragon");
    answer(g, o.id);
    settle(g);
    expect(g.playerOne.zone(dragon)).toBe("deck");
    expect(g.state.deckOrder["player-one"].at(-1)).toBe(g.playerOne.at(dragon, "deck").instanceId);
    expect(g.playerOne.health()).toBe(21);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, choice);
    settle(saved);
    expect(saved.playerOne.handCount()).toBe(choice === "yes" ? 1 : 0);
    expect(saved.playerOne.zone(dragon)).toBe("deck");
  },
);
