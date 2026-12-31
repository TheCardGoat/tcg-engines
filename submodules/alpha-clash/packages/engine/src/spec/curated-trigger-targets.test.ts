import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const linn = getCard("ac-ac3-092");
const victim = getCard("ac-ac1-055");
const filler = getCard("ac-ac1-019");
function game(targets = 2) {
  const g = Spec.fromFixture({
    playerOne: { hand: [linn], resource: [linn, linn, linn] },
    playerTwo: { clash: Array.from({ length: targets }, () => victim), deck: [filler, filler] },
  });
  g.playerOne.play(linn);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  return g;
}
function answer(g: Spec, optionId?: string) {
  const choice = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}

it("LINN declares its opponent and optional Bounty target before diminishing", () => {
  const g = game();
  const choice = g.state.pendingChoices[0]!;
  expect(choice).toMatchObject({ kind: "target", candidates: ["player-two"] });
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id }),
  ).toContain("target is required");
  expect(g.state).toEqual(before);
  answer(g, "player-two");
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "target", optional: true });
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
  const [first, second] = g.playerTwo.instances(victim);
  answer(g, second.instanceId);
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  expect(second.counters.bounty ?? 0).toBe(0);
  answer(g, "yes");
  expect(second.counters.bounty).toBe(1);
  expect(first.counters.bounty ?? 0).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("LINN can omit its optional target while still diminishing the declared opponent", () => {
  const g = game();
  answer(g, "player-two");
  answer(g);
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
  expect(g.playerTwo.instances(victim).every((card) => !card.counters.bounty)).toBe(true);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.pendingTriggers).toHaveLength(0);
});

it("LINN may decline placing a Counter even after declaring a Bounty target", () => {
  const g = game();
  answer(g, "player-two");
  answer(g, g.playerTwo.instances(victim)[0].instanceId);
  answer(g, "no");
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
  expect(g.playerTwo.instances(victim).every((card) => !card.counters.bounty)).toBe(true);
});

it("an unavailable optional Bounty target does not remove LINN's mandatory diminish", () => {
  const g = game(0);
  answer(g, "player-two");
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((entry) => entry.type === "trigger.illegal")).toBe(false);
});

it("a restored optional declaration rejects invalid targets and can then be omitted", () => {
  const g = game();
  answer(g, "player-two");
  const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  const choice = restored.state.pendingChoices[0]!;
  const before = structuredClone(restored.state);
  expect(
    restored.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "invalid",
    }),
  ).toContain("legal candidate");
  expect(restored.state).toEqual(before);
  answer(restored);
  expect(restored.state.deckOrder["player-two"]).toHaveLength(1);
  expect(restored.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
});

const colonel = getCard("ac-ac5-011");
const weapon = getCard("ac-ac1-016");
function colonelGame(reattach = false) {
  const g = Spec.fromFixture({
    playerOne: {
      hand: [colonel],
      clash: [victim],
      accessory: [weapon],
      resource: Array.from({ length: reattach ? 2 : 1 }, () => filler),
    },
  });
  if (reattach) g.playerOne.attach(weapon, g.playerOne.at(victim, "clash"));
  g.playerOne.play(colonel);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  return g;
}
function attachChoice(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0]!;
  if (choice.kind !== "modal") throw new Error("Expected attachment choice");
  const option = choice.options.find((option) => option.label.includes(label));
  if (!option) throw new Error("Missing attachment option");
  answer(g, option.id);
}

it("Colonel declares the host before choosing a Weapon and attaches without resources", () => {
  const g = colonelGame();
  const host = g.playerOne.at(victim, "clash");
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "target", optional: true });
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  answer(g, host.instanceId);
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  attachChoice(g, weapon.name);
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(host.instanceId);
  expect(g.playerOne.instances(filler).every((card) => !card.ready)).toBe(true);
});

it.each(["declaration", "resolution"])("Colonel may decline the attachment at %s", (stage) => {
  const g = colonelGame();
  if (stage === "declaration") answer(g);
  else {
    answer(g, g.playerOne.at(victim, "clash").instanceId);
    attachChoice(g, "Do not attach");
  }
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("Colonel can move an already attached Weapon to its declared host", () => {
  const g = colonelGame(true);
  const previous = g.playerOne.at(victim, "clash");
  const host = g.playerOne.at(colonel, "clash");
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(previous.instanceId);
  answer(g, host.instanceId);
  attachChoice(g, weapon.name);
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(host.instanceId);
  expect(g.state.pendingChoices).toHaveLength(0);
});
