import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcClashgroundCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac5-056");
const green: AcActionCard = {
  id: "avenging-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "avenging-red", colors: ["red"] };
const body: AcClashCard = {
  id: "avenging-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const other: AcClashCard = { ...body, id: "avenging-other", name: "Other" };
const safe: AcClashCard = { ...body, id: "avenging-safe", name: "Safe", keywords: ["safeguard"] };
const ambush: AcClashCard = {
  ...body,
  id: "avenging-ambush",
  keywords: ["ambush"],
  ambushCost: { default: { total: 0 } },
  counterTags: ["counter-attack"],
};
const trap: AcAccessoryCard = {
  id: "avenging-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: ["green"],
  cost: { total: 0 },
  counterTags: ["counter-attack"],
  effects: [],
};
const relic: AcAccessoryCard = {
  id: "avenging-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["green"],
  cost: { total: 0 },
  abilities: [],
};
const ground: AcClashgroundCard = {
  id: "avenging-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 0 },
  abilities: [],
};
const bounce: AcActionCard = {
  ...green,
  id: "avenging-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash", "clashground", "accessory"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "avenging-negate", effects: [{ type: "negate" }] };
function fixture(
  location: "friendly" | "enemy" | "none" = "none",
  resources: readonly AcActionCard[] = [green, green, green],
  readyEnemy = true,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [green, red, body, other, safe, ambush, trap, relic, ground, bounce, negate],
    playerOne: {
      hand: [action],
      clash: [body],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      clashground: location === "friendly" ? [ground] : [],
      resource: resources,
      deck: [green, green, green],
    },
    playerTwo: {
      hand: [bounce, negate],
      clash: [{ card: other, ready: readyEnemy }, safe],
      accessory: [
        { card: trap, faceDown: true, setOnTurn: 1 },
        { card: ambush, faceDown: true, setOnTurn: 1 },
        relic,
      ],
      clashground: location === "enemy" ? [ground] : [],
      deck: [green, green, green],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function cast(g: Spec, mode = 0, id = g.playerOne.at(body, "clash").instanceId, second?: string) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(action, "hand").instanceId,
    modeIndex: mode,
    targetId: id,
    targetIds: second ? [second] : undefined,
  });
}
function pick(g: Spec, id: string) {
  const c = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it("grant mode creates no immediate distraction, then its attack trigger chooses an opposing ready Clash", () => {
  const g = fixture();
  cast(g);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  settle(g);
  const choice = g.state.pendingChoices[0];
  expect(choice?.kind).toBe("target");
  if (!choice || choice.kind !== "target") throw new Error("Expected target choice");
  expect(choice.candidates).toEqual([g.playerTwo.at(other, "clash").instanceId]);
  pick(g, g.playerTwo.at(other, "clash").instanceId);
  expect(g.playerTwo.at(other, "clash").distracted).toBe(true);
  if (g.state.clash?.step === "counter") g.playerTwo.passRound();
  expect(g.playerTwo.obstructFail([g.playerTwo.at(other, "clash")])).toContain("Distracted");
  g.clashToDamage();
  expect(g.playerTwo.at(other, "clash").distracted).toBe(false);
});
it("the granted trigger persists across turns because its printed text has no expiry", () => {
  const g = fixture();
  cast(g);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
});
it("granting an opposing Clash puts target selection under that Clash controller", () => {
  const g = fixture();
  cast(g, 0, g.playerTwo.at(other, "clash").instanceId);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.attack(g.playerTwo.at(other, "clash"), g.playerOne.contender());
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  pick(g, g.playerOne.at(body, "clash").instanceId);
  expect(g.playerOne.at(body, "clash").distracted).toBe(true);
});
for (const side of ["player-one", "player-two"] as const)
  it(`Trap mode sends a set Trap controlled by ${side}`, () => {
    const g = fixture();
    const card = g.asPlayer(side).at(trap, "accessory");
    cast(g, 1, card.instanceId);
    settle(g);
    expect(g.zone(card)).toBe("oblivion");
    expect(g.playerOne.at(action, "oblivion")).toBeDefined();
  });
it("a set Ambush is a Trap for the removal mode", () => {
  const g = fixture();
  const card = g.playerTwo.at(ambush, "accessory");
  cast(g, 1, card.instanceId);
  settle(g);
  expect(g.zone(card)).toBe("oblivion");
});
it("both mode declares distinct typed targets and resolves both instructions", () => {
  const g = fixture("friendly");
  cast(
    g,
    2,
    g.playerOne.at(body, "clash").instanceId,
    g.playerTwo.at(trap, "accessory").instanceId,
  );
  settle(g);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
});
for (const location of ["none", "enemy"] as const)
  it(`both mode requires a friendly Clashground (${location})`, () => {
    const g = fixture(location);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(action, "hand").instanceId,
        modeIndex: 2,
        targetId: g.playerOne.at(body, "clash").instanceId,
        targetIds: [g.playerTwo.at(trap, "accessory").instanceId],
      }),
    ).toContain("condition");
  });
it("the both-mode permission is checked at declaration, so a later bounced ground does not undo it", () => {
  const g = fixture("friendly");
  cast(
    g,
    2,
    g.playerOne.at(body, "clash").instanceId,
    g.playerTwo.at(trap, "accessory").instanceId,
  );
  g.playerTwo.respond(bounce, g.playerOne.at(ground, "clashground"));
  settle(g);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  expect(g.playerOne.at(body, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(true);
});
it("requires a legal mode before payment", () => {
  const g = fixture();
  expect(g.playerOne.playFail(action, g.playerOne.at(body, "clash"))).toContain("mode");
  expect(g.playerOne.at(action, "hand")).toBeDefined();
});
it("Trap mode rejects a Relic, Clash and Contender", () => {
  for (const target of ["relic", "clash", "contender"] as const) {
    const g = fixture();
    const id =
      target === "relic"
        ? g.playerTwo.at(relic, "accessory").instanceId
        : target === "clash"
          ? g.playerTwo.at(other, "clash").instanceId
          : g.playerTwo.contender().instanceId;
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(action, "hand").instanceId,
        modeIndex: 1,
        targetId: id,
      }),
    ).toContain("legal");
  }
});
it("grant mode rejects an opposing Safeguard Clash", () => {
  const g = fixture();
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      modeIndex: 0,
      targetId: g.playerTwo.at(safe, "clash").instanceId,
    }),
  ).toContain("legal");
});
for (const lost of ["grant", "trap"] as const)
  it(`losing the ${lost} target does not stop the independent other mode`, () => {
    const g = fixture("friendly");
    cast(
      g,
      2,
      g.playerOne.at(body, "clash").instanceId,
      g.playerTwo.at(trap, "accessory").instanceId,
    );
    g.playerTwo.respond(
      bounce,
      lost === "grant" ? g.playerOne.at(body, "clash") : g.playerTwo.at(trap, "accessory"),
    );
    settle(g);
    if (lost === "grant") expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
    else
      expect(g.playerOne.at(body, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(true);
  });
it("negation prevents both modes", () => {
  const g = fixture("friendly");
  cast(
    g,
    2,
    g.playerOne.at(body, "clash").instanceId,
    g.playerTwo.at(trap, "accessory").instanceId,
  );
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.at(trap, "accessory")).toBeDefined();
  expect(g.playerOne.at(body, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(false);
});
it("saved Standby retains the both-mode declarations", () => {
  const g = fixture("friendly");
  cast(
    g,
    2,
    g.playerOne.at(body, "clash").instanceId,
    g.playerTwo.at(trap, "accessory").instanceId,
  );
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerTwo.at(trap, "oblivion")).toBeDefined();
  expect(resumed.playerOne.at(body, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(
    true,
  );
});
for (const resources of [
  [green, green],
  [green, red, red],
])
  it("failed resource payment does not grant the ability", () => {
    const g = fixture("none", resources);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(action, "hand").instanceId,
        modeIndex: 0,
        targetId: g.playerOne.at(body, "clash").instanceId,
      }),
    ).toBeTruthy();
    expect(g.playerOne.at(body, "clash").temporaryMods.some((m) => m.grantedAbility)).toBe(false);
  });
it("saved trigger target choice retains the host controller and candidates", () => {
  const g = fixture();
  cast(g);
  settle(g);
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  settle(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  pick(resumed, resumed.playerTwo.at(other, "clash").instanceId);
  expect(resumed.playerTwo.at(other, "clash").distracted).toBe(true);
});

it("both mode requires its second target even though the first mode is independently playable", () => {
  const g = fixture("friendly");
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      modeIndex: 2,
      targetId: g.playerOne.at(body, "clash").instanceId,
    }),
  ).toContain("target");
});
it("the attack trigger has no choice when every opposing Clash is engaged or protected", () => {
  const g = fixture("none", [green, green, green], false);
  cast(g);
  settle(g);
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(other, "clash").distracted).not.toBe(true);
});
