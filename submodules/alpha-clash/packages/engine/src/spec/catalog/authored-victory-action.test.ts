import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcCardDefinition,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveDefense } from "../../index.ts";

const victory = getCard("ac-ac4-085");
const white: AcActionCard = {
  id: "victory-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "victory-conquest",
  name: "Conquest, the Indestructible",
  cardType: "contender",
  colors: ["white"],
  health: 30,
  attack: 3,
  defense: 0,
};
const other = { ...hero, id: "victory-other", name: "Other" };
const body: AcClashCard = {
  id: "victory-body",
  name: "Body",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 0 },
  attack: 4,
  defense: 10,
  keywords: ["close-combat"],
};
const weak: AcClashCard = { ...body, id: "victory-weak", name: "Weak", attack: 1, defense: 1 };
const extra: AcClashCard = { ...body, id: "victory-extra", name: "Extra" };
const remove: AcActionCard = {
  ...white,
  id: "victory-remove",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...remove, id: "victory-negate", effects: [{ type: "negate" }] };
function fixture(
  portalOpen = false,
  resources: readonly AcCardDefinition[] = [white, white, white],
  face = other,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen,
    definitions: [white, hero, other, body, weak, extra, remove, negate, ...resources, face],
    playerOne: { contender: face, hand: [victory], clash: [body], resource: resources },
    playerTwo: {
      hand: [remove, negate],
      clash: [
        { card: weak, ready: false },
        { card: extra, ready: portalOpen },
      ],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function command(g: Spec, contender = false) {
  return {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(victory, "hand").instanceId,
    targetIds: [
      (contender ? g.playerOne.contender() : g.playerOne.at(body, "clash")).instanceId,
      g.playerTwo.at(extra, "clash").instanceId,
    ],
  } as const;
}
function play(g: Spec, contender = false) {
  g.run(command(g, contender));
  settle(g);
}
function choose(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
function win(g: Spec, contender = false) {
  g.playerOne.attack(
    contender ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
    g.playerTwo.at(weak, "clash"),
  );
  settle(g);
  g.clashToDamage();
  settle(g);
}
it.each([false, true])(
  "gives +1/+1 to a friendly Contender or Clash: Contender=%s",
  (contender) => {
    const g = fixture();
    play(g, contender);
    const target = contender ? g.playerOne.contender() : g.playerOne.at(body, "clash");
    expect(g.playerOne.atk(target)).toBe(contender ? 4 : 5);
    expect(effectiveDefense(g.state, target.instanceId)).toBe(contender ? 1 : 11);
  },
);
it("engages the second declared target when the Portal is open", () => {
  const g = fixture(true);
  play(g);
  expect(g.playerTwo.at(extra, "clash").ready).toBe(false);
});
it.each([false, true])(
  "the granted Victory trigger can exhaust an engaged opposing Clash: Contender=%s",
  (contender) => {
    const g = fixture();
    play(g, contender);
    win(g, contender);
    choose(g, "yes");
    choose(g, g.playerTwo.at(extra, "clash").instanceId);
    expect(g.playerTwo.at(extra, "clash").exhausted).toBe(true);
  },
);
it("the granted Victory trigger can exhaust its engaged friendly source", () => {
  const g = fixture();
  play(g);
  win(g);
  choose(g, "yes");
  choose(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerOne.at(body, "clash").exhausted).toBe(true);
});
it("the Victory trigger may be declined", () => {
  const g = fixture();
  play(g);
  win(g);
  choose(g, "no");
  expect(g.playerTwo.at(extra, "clash").exhausted).not.toBe(true);
});
it("the Portal instruction survives the first target leaving during a response", () => {
  const g = fixture(true);
  g.run(command(g));
  g.playerTwo.respond(remove, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(extra, "clash").ready).toBe(false);
});
it("the first instruction survives the Portal target leaving during a response", () => {
  const g = fixture(true);
  g.run(command(g));
  g.playerTwo.respond(remove, g.playerTwo.at(extra, "clash"));
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
  expect(g.playerTwo.at(extra, "oblivion")).toBeDefined();
});
it("negation prevents stats and the granted trigger", () => {
  const g = fixture(true);
  g.run(command(g));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(4);
  win(g);
  expect(g.state.pendingChoices).toEqual([]);
});
it("stats and the Victory grant expire at turn end", () => {
  const g = fixture();
  play(g);
  g.playerOne.endTurn();
  g.playerOne.turn("skip");
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(4);
  win(g);
  expect(g.state.pendingChoices).toEqual([]);
});
it("retains the grant in a saved state", () => {
  const g = fixture();
  play(g);
  const copy = Spec.fromState(structuredClone(g.state));
  win(copy);
  choose(copy, "yes");
  choose(copy, copy.playerTwo.at(extra, "clash").instanceId);
  expect(copy.playerTwo.at(extra, "clash").exhausted).toBe(true);
  expect(g.playerTwo.at(extra, "clash").exhausted).not.toBe(true);
});
it("reduces the total cost and white pip with a Conquest Contender", () => {
  const red = { ...white, id: "victory-red", colors: ["red"] as const };
  const g = fixture(false, [white, red], hero);
  play(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
});
it("does not discount another Contender", () => {
  const g = fixture(false, [white, white]);
  const before = structuredClone(g.state);
  expect(g.fail(command(g))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["missing", "opposing"])("rejects an invalid first target: %s", (kind) => {
  const g = fixture(true);
  const before = structuredClone(g.state);
  const cmd = command(g);
  expect(
    g.fail({
      ...cmd,
      targetIds: [
        kind === "missing" ? "invalid" : g.playerTwo.contender().instanceId,
        cmd.targetIds[1],
      ],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
