import { describe, expect, it } from "vite-plus/test";
import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import {
  hawk,
  hotspur,
  powerGauntlet,
  skirmisher,
  titan,
  vanguard,
  warden,
} from "@tcg/alpha-clash-cards";
import { Spec } from "./index.ts";

function contenderHealth(card: AcCardDefinition): number {
  if (card.cardType !== "contender") throw new Error(`${card.name} is not a Contender`);
  return card.health;
}

describe("Alpha Clash test harness", () => {
  it("places an imported Clash card and numeric resources, then attacks through a player driver", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher], resource: 2 },
    });

    expect(game.state.phase).toEqual({ name: "primary" });
    expect(game.state.turnNumber).toBe(3);
    expect(game.state.activePlayer).toBe("player-one");
    expect(game.playerOne.at(skirmisher, "clash").zone).toBe("clash");
    expect(
      Object.values(game.state.cards).filter(
        (card) => card.controller === "player-one" && card.zone === "resource" && card.ready,
      ),
    ).toHaveLength(2);

    const attacker = game.playerOne.at(skirmisher, "clash");
    game.playerOne.attack(attacker, game.playerTwo.contender());
    game.clashToDamage();

    expect(game.playerTwo.health()).toBe(contenderHealth(warden) - 1);
    expect(game.zone(attacker)).toBe("oblivion");
    expect(game.state.phase).toEqual({ name: "primary" });
  });

  it("starts from documented defaults when optional fixture fields are omitted", () => {
    const game = Spec.fromFixture();

    expect(game.state.phase).toEqual({ name: "primary" });
    expect(game.state.turnNumber).toBe(3);
    expect(game.state.activePlayer).toBe("player-one");
    expect(game.playerOne.contender().definitionId).toBe(titan.id);
    expect(game.playerTwo.contender().definitionId).toBe(warden.id);
    expect(game.playerOne.health()).toBe(contenderHealth(titan));
    expect(game.playerTwo.health()).toBe(contenderHealth(warden));
    expect(game.playerOne.handCount()).toBe(0);
    expect(
      Object.values(game.state.cards).filter(
        (card) => card.controller === "player-one" && card.zone === "clash",
      ),
    ).toHaveLength(0);
    expect(game.state.portalOpen).toBe(false);

    game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
    game.clashToDamage();
    expect(game.playerTwo.health()).toBeLessThan(contenderHealth(warden));
  });

  it("resolves card references from imported definition objects, not string ids", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [hawk] },
      playerTwo: { clash: [vanguard] },
    });
    expect(game.playerOne.inst(hawk).definitionId).toBe(hawk.id);
    expect(game.playerTwo.at(vanguard, "clash").definitionId).toBe(vanguard.id);
    expect(game.playerOne.attackFail(hawk, vanguard)).toContain("Close Combat");
  });

  it("attacks with the driver's own copy when both players have the same definition in play", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher] },
      playerTwo: { clash: [skirmisher] },
    });
    game.playerOne.attack(skirmisher, game.playerTwo.contender());
    expect(game.playerOne.at(skirmisher, "clash").ready).toBe(false);
    expect(game.playerTwo.at(skirmisher, "clash").ready).toBe(true);
  });

  it("treats an explicit deck array as exclusive and ordered", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher], deck: [hawk, vanguard] },
    });
    const deck = game.state.deckOrder["player-one"].map((id) => game.state.cards[id]);
    expect(deck.map((card) => card.definitionId)).toEqual([hawk.id, vanguard.id]);
    expect(
      Object.values(game.state.cards).filter(
        (card) => card.controller === "player-one" && card.zone === "deck",
      ),
    ).toHaveLength(2);
  });

  it("throws instead of spinning when turn() is called during a clash", () => {
    const game = Spec.fromFixture({
      playerOne: { clash: [skirmisher] },
    });
    game.playerOne.attack(skirmisher, game.playerTwo.contender());
    expect(() => game.playerTwo.turn("skip")).toThrow(/clash/);
  });

  it("attaches the requested weapon instance when two copies are in the accessory zone", () => {
    const game = Spec.fromFixture({
      playerOne: {
        clash: [skirmisher],
        accessory: [powerGauntlet, powerGauntlet],
        resource: [hotspur, hotspur],
      },
    });
    const p1 = game.playerOne;
    const [first, second] = p1.instances(powerGauntlet);
    const host = p1.at(skirmisher, "clash");
    p1.attach(second, host);
    expect(game.state.cards[second.instanceId].attachedTo).toBe(host.instanceId);
    expect(game.state.cards[first.instanceId].attachedTo).toBeUndefined();
  });
});
