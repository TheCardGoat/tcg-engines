import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const seeker = getCard("ac-ac3-138");
const red: AcActionCard = {
  id: "seeker-red",
  name: "Red play",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const quick: AcActionCard = {
  ...red,
  id: "seeker-quick",
  subtype: "quick",
  counterTags: ["counter-play", "counter-attack"],
};
const blue: AcActionCard = { ...red, id: "seeker-blue", colors: ["blue"] };
const otherDamage: AcActionCard = {
  ...red,
  id: "seeker-other-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "opponent" },
      amount: 5,
      damageType: "non-clash",
    },
  ],
};
const contender: AcContenderCard = {
  id: "seeker-contender",
  name: "Contender",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const defended: AcContenderCard = { ...contender, id: "seeker-defended", defense: 2 };
const found: AcClashCard = {
  id: "seeker-found",
  name: "Flare, Search Result",
  characterName: "Flare",
  cardType: "clash",
  colors: ["red"],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const second: AcClashCard = { ...found, id: "seeker-second", name: "Flare, Other Result" };
const other: AcClashCard = {
  ...found,
  id: "seeker-other",
  name: "Other Result",
  characterName: "Other",
};
const shield: AcClashCard = {
  ...other,
  id: "seeker-shield",
  name: "Shield",
  defense: 20,
  abilities: [
    {
      kind: "static",
      text: "Prevent non-clash damage",
      preventDamage: { target: { type: "self" }, damageType: "non-clash" },
    },
  ],
};
function answer(game: Spec, optionId: string): void {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function gameWithSeeker(defense = contender): Spec {
  return Spec.fromFixture({
    definitions: [red, blue, otherDamage, found, second, other, contender, defended, shield],
    playerOne: {
      contender,
      clash: [seeker],
      hand: [red, red, red, red, red, blue, otherDamage],
      deck: [found, second, other, seeker],
    },
    playerTwo: { contender: defense, clash: [other, shield] },
  });
}
function redReady(game: Spec): void {
  game.playerOne.play(red);
  answer(game, "yes");
  game.playerTwo.passRound();
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(true);
}
function ping(game: Spec, count: number): void {
  for (let i = 0; i < count; i++) {
    if (i > 0) redReady(game);
    game.playerOne.activate(seeker, 0, game.playerTwo.contender());
  }
}

it("Flare deals non-clash damage which persists for the Primary Phase", () => {
  const game = gameWithSeeker();
  const victim = game.playerTwo.at(other, "clash");
  game.playerOne.activate(seeker, 0, victim);
  expect(victim.phaseDamage).toBe(1);
  expect(victim.clashDamage).toBe(0);
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(false);
});

it("Five Flare damage opens a chosen search and shuffles only after the result enters play", () => {
  const game = gameWithSeeker();
  const source = game.playerOne.at(seeker, "clash");
  ping(game, 5);
  expect(game.playerTwo.health()).toBe(25);
  expect(game.state.damageDealtBySourceThisTurn[source.instanceId]).toBe(5);
  game.playerOne.endTurn();
  const rng = game.state.rngState;
  expect(game.state.phase.name).toBe("endOfTurn");
  answer(game, "0");
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "target") throw new Error("Missing search choice");
  const selected = game.playerOne.at(second, "deck");
  expect(choice.candidates).toEqual(
    expect.arrayContaining([selected.instanceId, game.playerOne.at(found, "deck").instanceId]),
  );
  expect(choice.candidates).not.toContain(game.playerOne.at(seeker, "deck").instanceId);
  expect(choice.candidates).not.toContain(game.playerOne.at(other, "deck").instanceId);
  expect(game.state.rngState).toBe(rng);
  answer(game, selected.instanceId);
  expect(game.zone(selected)).toBe("clash");
  expect(game.playerOne.ready(selected)).toBe(true);
  expect(game.state.deckOrder["player-one"]).not.toContain(selected.instanceId);
  expect(game.state.rngState).not.toBe(rng);
  expect(game.state.moveLog.filter((e) => e.type === "effect.shuffle")).toHaveLength(1);
});

it("Flare may find no card despite eligible results and must still shuffle", () => {
  const game = gameWithSeeker();
  ping(game, 5);
  game.playerOne.endTurn();
  const before = [...game.state.deckOrder["player-one"]];
  const rng = game.state.rngState;
  answer(game, "1");
  expect([...game.state.deckOrder["player-one"]].sort()).toEqual(before.sort());
  expect(game.state.rngState).not.toBe(rng);
  expect(game.playerOne.at(found, "deck").zone).toBe("deck");
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("Flare still shuffles when there is no eligible card to find", () => {
  const game = Spec.fromFixture({
    definitions: [red, other, contender],
    playerOne: { clash: [seeker], hand: [red, red, red, red], deck: [other, other, seeker] },
    playerTwo: { contender },
  });
  ping(game, 5);
  game.playerOne.endTurn();
  const rng = game.state.rngState;
  answer(game, "0");
  expect(game.state.rngState).not.toBe(rng);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.moveLog.filter((e) => e.type === "effect.shuffle")).toHaveLength(1);
});

it.each(["four", "other-source", "defense", "prevention"])(
  "Flare does not search for %s damage",
  (mode) => {
    const game = gameWithSeeker(mode === "defense" ? defended : contender);
    if (mode === "other-source") {
      game.playerOne.play(otherDamage);
      answer(game, "yes");
      game.playerTwo.passRound();
    } else if (mode === "prevention") {
      for (let i = 0; i < 5; i++) {
        if (i > 0) redReady(game);
        game.playerOne.activate(seeker, 0, game.playerTwo.at(shield, "clash"));
      }
      expect(game.playerTwo.at(shield, "clash").phaseDamage).toBe(0);
      expect(
        game.state.damageDealtBySourceThisTurn[game.playerOne.at(seeker, "clash").instanceId] ?? 0,
      ).toBe(0);
    } else ping(game, mode === "four" ? 4 : 5);
    game.playerOne.endTurn();
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.state.moveLog.filter((e) => e.type === "effect.shuffle")).toHaveLength(0);
  },
);

it("Flare's search choices and shuffle continuation survive a copied state", () => {
  const game = gameWithSeeker();
  ping(game, 5);
  game.playerOne.endTurn();
  answer(game, "0");
  const copy = Spec.fromState(structuredClone(game.state));
  const target = copy.playerOne.at(found, "deck");
  answer(copy, target.instanceId);
  expect(copy.zone(target)).toBe("clash");
  expect(copy.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(true);
  expect(game.playerOne.at(found, "deck").zone).toBe("deck");
  expect(game.state.pendingChoices).toHaveLength(1);
});

it("The damage threshold resets next turn", () => {
  const game = gameWithSeeker();
  ping(game, 5);
  game.playerOne.endTurn();
  answer(game, "1");
  game.playerTwo.turn("skip");
  game.playerTwo.endTurn();
  game.playerOne.turn("skip");
  game.playerOne.endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.moveLog.filter((e) => e.type === "effect.shuffle")).toHaveLength(1);
});

it("Playing a non-red card does not ready Flare; its red ready trigger can be declined", () => {
  const game = gameWithSeeker();
  game.playerOne.activate(seeker, 0, game.playerTwo.contender());
  game.playerOne.play(blue);
  game.playerTwo.passRound();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(false);
  game.playerOne.play(red);
  answer(game, "no");
  game.playerTwo.passRound();
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(false);
});

it("Playing a red Quick Action during the opponent's Primary Phase does not ready Flare", () => {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [red, quick],
    playerOne: { clash: [{ card: seeker, ready: false }], hand: [quick] },
    playerTwo: { hand: [red] },
  });
  game.playerTwo.play(red);
  game.playerOne.respond(quick);
  game.playerTwo.passRound();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(false);
});

it("Flare cannot use its Primary Phase ability in the pre-damage window", () => {
  const attacker: AcClashCard = { ...other, id: "seeker-attacker", attack: 1 };
  const game = Spec.fromFixture({
    definitions: [attacker, contender],
    playerOne: { clash: [seeker, attacker] },
    playerTwo: { contender },
  });
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.passRound();
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("beforeDamage");
  expect(game.playerOne.activateFail(seeker, 0, game.playerTwo.contender())).toContain(
    "Primary Phase",
  );
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(true);
});

it("Returning Flare to hand and replaying it clears the old object's damage history", () => {
  const bounce: AcActionCard = {
    ...blue,
    id: "seeker-bounce",
    effects: [
      {
        type: "returnToHand",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          chosen: true,
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [red, contender, bounce],
    playerOne: {
      clash: [seeker],
      hand: [red, red, red, red, bounce],
      resource: [red, red, red, red],
      deck: [red, red, red],
    },
    playerTwo: { contender },
  });
  ping(game, 5);
  game.playerOne.play(bounce, game.playerOne.at(seeker, "clash"));
  game.playerTwo.passRound();
  game.playerOne.play(seeker);
  game.playerTwo.passRound();
  game.playerOne.endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(false);
});

it("Clash damage dealt by Flare also counts toward its five damage threshold", () => {
  const pump: AcActionCard = {
    ...blue,
    id: "seeker-pump",
    effects: [
      {
        type: "modifyStats",
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
        attack: 5,
        defense: 0,
        duration: "endOfTurn",
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [pump, contender, found],
    playerOne: { clash: [seeker], hand: [pump], deck: [found] },
    playerTwo: { contender },
  });
  const source = game.playerOne.at(seeker, "clash");
  game.playerOne.play(pump, source);
  game.playerTwo.passRound();
  game.playerOne.attack(source, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(25);
  expect(game.state.damageDealtBySourceThisTurn[source.instanceId]).toBe(5);
  game.playerOne.endTurn();
  expect(game.state.pendingChoices[0]?.kind).toBe("modal");
});

it("A red Quick Action played during the Clash Phase does not ready Flare", () => {
  const attacker: AcClashCard = { ...other, id: "seeker-clash-attacker", attack: 1 };
  const game = Spec.fromFixture({
    definitions: [attacker, quick, contender],
    playerOne: { clash: [{ card: seeker, ready: false }, attacker], hand: [quick] },
    playerTwo: { contender, hand: [quick] },
  });
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(quick);
  game.playerOne.respond(quick);
  game.playerTwo.passRound();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.ready(game.playerOne.at(seeker, "clash"))).toBe(false);
});

it("Original Flare's printed once-per-turn limit survives ready effects and resets next turn", () => {
  const original = getCard("ac-ac1-099");
  const ready: AcActionCard = {
    ...blue,
    id: "seeker-ready",
    effects: [
      {
        type: "ready",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          chosen: true,
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [ready, contender],
    playerOne: { clash: [original], hand: [ready] },
    playerTwo: { contender },
  });
  const source = game.playerOne.at(original, "clash");
  game.playerOne.activate(source, 0, game.playerTwo.contender());
  game.playerOne.play(ready, source);
  game.playerTwo.passRound();
  expect(game.playerOne.ready(source)).toBe(true);
  expect(game.playerOne.activateFail(source, 0, game.playerTwo.contender())).toContain(
    "already been activated",
  );
  expect(game.playerOne.ready(source)).toBe(true);
  expect(game.playerTwo.health()).toBe(29);
  game.playerOne.endTurn();
  game.playerTwo.turn("skip");
  game.playerTwo.endTurn();
  game.playerOne.turn("skip");
  game.playerOne.activate(source, 0, game.playerTwo.contender());
  expect(game.playerTwo.health()).toBe(28);
});
