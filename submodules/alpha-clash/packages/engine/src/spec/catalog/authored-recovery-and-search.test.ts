import { expect, it } from "vite-plus/test";
import type { AcActionCard } from "@tcg/alpha-clash-types";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../../testing/index.ts";
import { drainChoices, resolveTargetChoice, VANILLA_CLASH } from "./helpers.ts";

const mill: AcActionCard = {
  id: "test-opponent-mill",
  name: "Mill test action",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [{ type: "diminish", controller: "friendly", amount: 2 }],
};

it.each([false, true])(
  "LINN, Scheming Cyborg: opponent diminishes with Portal open=%s",
  (portalOpen) => {
    const linn = getCard("ac-ac4-100");
    const game = Spec.fromFixture({
      definitions: [mill],
      activePlayer: "player-two",
      portalOpen,
      playerOne: { clash: [linn] },
      playerTwo: { hand: [mill, mill] },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    const handBefore = p1.handCount();
    p2.play(mill);
    p1.passRound();
    drainChoices(game, "yes");
    expect(p1.handCount()).toBe(handBefore + (portalOpen ? 0 : 1));
    p2.play(mill);
    p1.passRound();
    drainChoices(game, "yes");
    expect(p1.handCount()).toBe(handBefore + (portalOpen ? 0 : 1));
  },
);

it("LINN, Scheming Cyborg: friendly diminish does not draw", () => {
  const game = Spec.fromFixture({
    definitions: [mill],
    playerOne: { clash: [getCard("ac-ac4-100")], hand: [mill] },
  });
  const handBefore = game.playerOne.handCount();
  game.playerOne.play(mill);
  game.playerTwo.passRound();
  drainChoices(game, "yes");
  expect(game.playerOne.handCount()).toBe(handBefore - 1);
});

it.each(["ac-ac5-054", "ac-ac6-096"])(
  "Windhoof, Bowmaster: Challenge sacrifices itself to find %s",
  (weaponId) => {
    const windhoof = getCard("ac-ac6-084");
    const weapon = getCard(weaponId);
    const game = Spec.fromFixture({
      playerOne: { clash: [windhoof], deck: [weapon, VANILLA_CLASH] },
      playerTwo: { clash: [{ card: VANILLA_CLASH, ready: false }] },
    });
    const p1 = game.playerOne;
    const source = p1.at(windhoof, "clash");
    const found = p1.at(weapon, "deck");
    p1.attack(source, game.playerTwo.at(VANILLA_CLASH, "clash"));
    drainChoices(game, "yes");
    resolveTargetChoice({ game, p1, p2: game.playerTwo }, found);
    expect(game.zone(source)).toBe("oblivion");
    expect(game.zone(p1.at(weapon, "accessory"))).toBe("accessory");
    expect(game.state.clash).toBeNull();
  },
);

it("Windhoof, Bowmaster: a Contender attack does not offer a sacrifice", () => {
  const windhoof = getCard("ac-ac6-084");
  const game = Spec.fromFixture({ playerOne: { clash: [windhoof] } });
  game.playerOne.attack(windhoof, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("703.9b Windhoof: a hidden-zone search may find no card, even with a matching Weapon", () => {
  const windhoof = getCard("ac-ac6-084");
  const bow = getCard("ac-ac5-054");
  const game = Spec.fromFixture({
    playerOne: { clash: [windhoof], deck: [bow, VANILLA_CLASH] },
    playerTwo: { clash: [{ card: VANILLA_CLASH, ready: false }] },
  });
  const source = game.playerOne.at(windhoof, "clash");
  const deckBefore = [...game.state.deckOrder[game.playerOne.playerId]];
  game.playerOne.attack(source, game.playerTwo.at(VANILLA_CLASH, "clash"));
  const sacrifice = game.state.pendingChoices[0];
  if (!sacrifice) throw new Error("Missing sacrifice choice");
  game.run({
    type: "resolveChoice",
    playerId: sacrifice.playerId,
    choiceId: sacrifice.id,
    optionId: "yes",
  });
  const search = game.state.pendingChoices[0];
  if (!search || search.kind !== "modal") throw new Error("Missing search choice");
  game.run({
    type: "resolveChoice",
    playerId: search.playerId,
    choiceId: search.id,
    optionId: "1",
  });
  expect(game.zone(source)).toBe("oblivion");
  expect(game.zone(game.playerOne.at(bow, "deck"))).toBe("deck");
  expect(game.state.deckOrder[game.playerOne.playerId]).toEqual(deckBefore);
  expect(game.state.clash).toBeNull();
});

it.each(["ac-ac2-007", "ac-ac1-016"])(
  "Death, Dwelling in Darkness: defeated reveal routes %s by its printed name/type",
  (topId) => {
    const death = getCard("ac-ac4-007");
    const top = getCard(topId);
    const attacker = getCard("ac-ac1-032");
    const game = Spec.fromFixture({
      activePlayer: "player-two",
      playerOne: { clash: [{ card: death, ready: false }], deck: [top, VANILLA_CLASH] },
      playerTwo: { clash: [attacker] },
    });
    const source = game.playerOne.at(death, "clash");
    game.playerTwo.attack(attacker, source);
    game.playerOne.passRound();
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.zone(source)).toBe("oblivion");
    const expected = top.cardType === "clash" && top.name.includes("Death") ? "hand" : "oblivion";
    expect(game.zone(game.playerOne.at(top, expected))).toBe(expected);
  },
);

it("Machina, Heavy Brawler: Attack chooses a cheap non-Trap Accessory to return", () => {
  const machina = getCard("ac-st2-008");
  const weapon = getCard("ac-ac1-016");
  const game = Spec.fromFixture({ playerOne: { clash: [machina], oblivion: [weapon] } });
  const target = game.playerOne.at(weapon, "oblivion");
  game.playerOne.attack(machina, game.playerTwo.contender());
  resolveTargetChoice({ game, p1: game.playerOne, p2: game.playerTwo }, target);
  expect(game.zone(target)).toBe("accessory");
});

it("Webber, Holding Ground: Enter returns a Weapon and its static buffs only friendly Moxie", () => {
  const webber = getCard("ac-st3-003");
  const moxie = getCard("ac-ac1-009");
  const weapon = getCard("ac-ac1-016");
  if (moxie.cardType !== "clash") throw new Error("Missing Moxie");
  const game = Spec.fromFixture({
    playerOne: {
      hand: [webber],
      resource: [webber, webber, webber],
      clash: [moxie, VANILLA_CLASH],
      oblivion: [weapon],
    },
    playerTwo: { clash: [moxie] },
  });
  const target = game.playerOne.at(weapon, "oblivion");
  const source = game.playerOne.play(webber);
  game.playerTwo.passRound();
  resolveTargetChoice({ game, p1: game.playerOne, p2: game.playerTwo }, target);
  expect(game.zone(target)).toBe("accessory");
  expect(game.playerOne.dfn(moxie)).toBe(moxie.defense + 1);
  expect(game.playerTwo.dfn(moxie)).toBe(moxie.defense);
  expect(game.playerOne.dfn(source)).toBe(webber.cardType === "clash" ? webber.defense : 0);
});
