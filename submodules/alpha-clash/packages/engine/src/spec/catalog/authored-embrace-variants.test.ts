import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const body: AcClashCard = {
  id: "embrace-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 30,
};
const hero: AcContenderCard = {
  id: "embrace-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const hit: AcActionCard = {
  id: "embrace-hit",
  name: "Hit",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      target: { type: "contenderOrClash", chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const shield: AcActionCard = {
  ...hit,
  id: "embrace-shield",
  name: "Shield",
  effects: [
    {
      type: "grantProtection",
      target: { type: "contenderOrClash", chosen: true },
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
};
for (const id of ["ac-ac3-124", "ac-ac3-143"]) {
  const torque = getCard(id);
  function setup(activePlayer: "player-one" | "player-two" = "player-one") {
    return Spec.fromFixture({
      activePlayer,
      definitions: [body, hero, hit, shield],
      playerOne: { contender: hero, clash: [torque, body], hand: [hit, shield], deck: [hit] },
      playerTwo: { contender: hero, clash: [body], hand: [hit], deck: [hit] },
    });
  }
  it.each(["clash", "contender"] as const)(`${id} counts opposing damage to a %s`, (kind) => {
    const game = setup("player-two");
    game.playerTwo.playAndResolve(
      hit,
      kind === "clash" ? game.playerOne.at(body, "clash") : game.playerOne.contender(),
    );
    expect(game.playerOne.atk(torque)).toBe(3);
    game.playerTwo.endTurn();
    expect(game.playerOne.atk(torque)).toBe(0);
  });
  it(`${id} strikes a Clash with current attack and counts its own damage`, () => {
    const game = setup();
    const target = game.playerTwo.at(body, "clash");
    game.playerOne.playAndResolve(hit, target);
    expect(game.playerOne.atk(torque)).toBe(3);
    game.playerOne.activate(torque, 1, target);
    expect(target.phaseDamage).toBe(6);
    expect(game.playerOne.atk(torque)).toBe(6);
    expect(game.playerOne.at(torque, "clash").ready).toBe(false);
    expect(game.playerOne.activateFail(torque, 1, target)).toContain("already");
  });
  it(`${id} rejects Contenders before paying the engage cost`, () => {
    const game = setup();
    expect(game.playerOne.activateFail(torque, 1, game.playerTwo.contender())).toContain(
      "not legal",
    );
    expect(game.playerOne.at(torque, "clash").ready).toBe(true);
    game.playerOne.activate(torque, 1, game.playerTwo.at(body, "clash"));
    expect(game.playerOne.at(torque, "clash").ready).toBe(false);
  });
  it(`${id} does not count prevented damage`, () => {
    const game = setup();
    const target = game.playerTwo.at(body, "clash");
    game.playerOne.playAndResolve(shield, target);
    game.playerOne.playAndResolve(hit, target);
    expect(target.phaseDamage).toBe(0);
    expect(game.playerOne.atk(torque)).toBe(0);
  });
  it(`${id} does not count clash damage`, () => {
    const game = setup();
    game.playerOne.attack(body, game.playerTwo.contender());
    game.clashToDamage();
    expect(game.playerTwo.health()).toBe(28);
    expect(game.playerOne.atk(torque)).toBe(0);
  });
}
