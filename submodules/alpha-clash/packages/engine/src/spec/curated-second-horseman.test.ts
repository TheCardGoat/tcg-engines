import { expect, it } from "vite-plus/test";
import { clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const horseman = getCard("ac-ac2-123");
const hero = getCard("ac-ac2-098");
const first = clashCard({
  id: "horseman-first",
  name: "First ally",
  colors: [],
  affiliation: "alpha",
  cost: { total: 0 },
  attack: 1,
  defense: 5,
});
const second = clashCard({
  ...first,
  id: "horseman-second",
  name: "Second ally",
  affiliation: "alpha",
  keywords: ["safeguard"],
});
const guarded = clashCard({
  ...first,
  id: "horseman-guarded",
  name: "Guarded ally",
  affiliation: "alpha",
  abilities: [
    {
      kind: "static",
      text: "Cannot be sent by opposing effects",
      moveGuard: { target: { type: "self" }, destinations: ["oblivion"], opponentsOnly: true },
    },
  ],
});
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function begin(allies = [first, second]) {
  const g = Spec.fromFixture({
    definitions: [first, second, guarded],
    playerOne: { contender: hero, clash: [horseman] },
    playerTwo: { contender: hero, clash: allies },
  });
  g.playerOne.attack(horseman, g.playerTwo.contender());
  return g;
}
it("Horseman's defender chooses which ally to send, including an untargeted Safeguard ally", () => {
  const g = begin();
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  expect(c?.playerId).toBe("player-two");
  if (c?.kind !== "modal") throw Error("Expected card selection");
  const pick = c.options.find((o) => o.label === second.name);
  if (!pick) throw Error("Missing second ally");
  const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(restored, pick.id);
  expect(restored.playerTwo.zone(first)).toBe("clash");
  expect(restored.playerTwo.zone(second)).toBe("oblivion");
  expect(restored.playerTwo.health()).toBe(30);
});
it("Horseman excludes cards protected from the original opponent's effect", () => {
  const g = begin([guarded]);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(guarded)).toBe("clash");
  expect(g.playerTwo.health()).toBe(28);
});
it("Horseman leaves the defender's cards in play when the send is declined", () => {
  const g = begin();
  answer(g, "no");
  expect(g.playerTwo.health()).toBe(28);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.zone(first)).toBe("clash");
  expect(g.playerTwo.zone(second)).toBe("clash");
});
it("Horseman charges the penalty when the selected send is replaced by banishment", () => {
  const banished = clashCard({
    ...first,
    id: "horseman-banished",
    name: "Banished ally",
    affiliation: "alpha",
    abilities: [
      { kind: "static", text: "Banish on leave", banishOnLeave: { target: { type: "self" } } },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [banished],
    playerOne: { contender: hero, clash: [horseman] },
    playerTwo: { contender: hero, clash: [banished] },
  });
  g.playerOne.attack(horseman, g.playerTwo.contender());
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected card selection");
  answer(g, c.options[0].id);
  expect(g.playerTwo.zone(banished)).toBe("banished");
  expect(g.playerTwo.health()).toBe(28);
});
