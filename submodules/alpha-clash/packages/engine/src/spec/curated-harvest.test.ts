import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const harvest = getCard("ac-ac4-029"),
  body = getCard("ac-ac3-007"),
  black = getCard("ac-ac4-008"),
  titan = getCard("ac-ac6-175");
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected Harvest selection");
  const option = c.options.find((o) =>
    id === "Done"
      ? o.label === "Done"
      : o.effects.some((e) => e.type === "eachPlayerBanishDraw" && e.chosenCardIds?.at(-1) === id),
  );
  if (!option) throw Error("Missing card " + id);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
}
function start() {
  const g = Spec.fromFixture({
    playerOne: {
      hand: [harvest],
      resource: [black, black],
      oblivion: [body, body],
      deck: [black, black, black],
    },
    playerTwo: { oblivion: [body, body], deck: [black, black, black] },
  });
  g.playerOne.playAndResolve(harvest);
  return g;
}
it("Harvest collects both players' choices before banishing, preserves duplicate identities, and resumes from JSON", () => {
  let g = start();
  const a = g.playerOne.instances(body).filter((c) => c.zone === "oblivion"),
    b = g.playerTwo.instances(body).filter((c) => c.zone === "oblivion");
  choose(g, a[1].instanceId);
  choose(g, "Done");
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  expect(g.state.cards[a[1].instanceId].zone).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(0);
  g = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  choose(g, b[0].instanceId);
  choose(g, "Done");
  expect(g.state.cards[a[0].instanceId].zone).toBe("oblivion");
  expect(g.state.cards[a[1].instanceId].zone).toBe("banished");
  expect(g.state.cards[b[0].instanceId].zone).toBe("banished");
  expect(g.state.cards[b[1].instanceId].zone).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(1);
});
it("Harvest lets both players choose zero without banishing or drawing", () => {
  const g = start();
  choose(g, "Done");
  choose(g, "Done");
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.playerOne.instances(body).every((c) => c.zone === "oblivion")).toBe(true);
  expect(g.playerTwo.instances(body).every((c) => c.zone === "oblivion")).toBe(true);
});
it("Harvest can banish every eligible card, excludes Actions, and draws independently for each player", () => {
  const g = start();
  const a = g.playerOne.instances(body),
    b = g.playerTwo.instances(body);
  for (const c of a) choose(g, c.instanceId);
  for (const c of b) choose(g, c.instanceId);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(2);
  expect(g.playerOne.zone(harvest)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Harvest cannot select an opponent's card or resolve the other seat's choice", () => {
  const g = start(),
    c = g.state.pendingChoices[0],
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: c.id,
      optionId: g.playerTwo.at(body, "oblivion").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "0" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Harvest's untargeted selection is legal through opposing Dread Titan protection", () => {
  const g = Spec.fromFixture({
    playerOne: { hand: [harvest], resource: [black, black], deck: [black] },
    playerTwo: { oblivion: [titan, body], deck: [black] },
  });
  g.playerOne.playAndResolve(harvest);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  choose(g, g.playerTwo.at(body, "oblivion").instanceId);
  choose(g, "Done");
  expect(g.playerTwo.zone(body)).toBe("banished");
  expect(g.playerTwo.zone(titan)).toBe("oblivion");
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.handCount()).toBe(0);
});
