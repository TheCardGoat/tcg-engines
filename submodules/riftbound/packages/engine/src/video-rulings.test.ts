import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  keyword,
  previewCombatDamage,
  runeBoard,
  testRunes,
} from "./index.ts";
import type { FixtureCard } from "./index.ts";

const battlefield = "battlefield:0";
const otherBattlefield = "battlefield:1";
const fields = ["ogn-297-298", "ogn-297-298"];
const clockworkKeeper = "ogn-044-298";

// Scenarios from https://www.youtube.com/watch?v=pFxr-plWInY
describe("Five Riftbound rules interactions", () => {
  // Core Rules 370.4
  it("recalls four smaller allies when the opponent's Unchecked Power kills Soraka", () => {
    const soraka = "sfd-173-221";
    const uncheckedPower = "ogn-123-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [uncheckedPower], board: runeBoard(9, ["mind"]) },
        p2: {
          board: [
            { cardId: soraka, location: battlefield },
            ...Array.from(
              { length: 4 },
              (): FixtureCard => ({
                cardId: clockworkKeeper,
                location: battlefield,
              }),
            ),
          ],
        },
      },
      fields,
    );
    const allies = game.ids("p2", clockworkKeeper, "board");

    game.playerOne.energy(7).power(testRunes.mind, 2).play(uncheckedPower);
    let result = game.settle();
    for (const ally of allies) {
      if (result.reason === "idle") break;
      if (result.reason !== "prompt" || result.prompt.type !== "deathReplacement")
        throw new Error("Expected Soraka's death replacement order");
      const choice = result.prompt.options.find((option) => option.unit === ally);
      if (!choice) throw new Error(`Missing Soraka replacement for ${ally}`);
      game.playerTwo.chooseDeathReplacement(ally, choice.id);
      result = game.settle();
    }

    expect(result).toEqual({ reason: "idle" });
    expect(game.playerTwo.card(soraka, "trash").zone).toBe("trash");
    for (const ally of allies) {
      expect(game.card(ally)).toMatchObject({
        zone: "board",
        location: "p2:base",
        ready: false,
        damage: 0,
      });
    }
  });

  // Core Rules 187.12, 403.4, 405.2, 830.1
  it("lets the player decline all four Bomb Deathknells against Kayle's Deflect 3", () => {
    const bomb = "token:bomb";
    const kayle = "ven-134-166";
    const game = new RiftboundTestEngine(
      {
        p1: {
          deck: [clockworkKeeper],
          board: [{ cardId: kayle, location: battlefield }, ...runeBoard(9, ["calm"])],
        },
        p2: {
          deck: [clockworkKeeper],
          board: [
            ...Array.from(
              { length: 4 },
              (): FixtureCard => ({
                cardId: bomb,
                location: battlefield,
              }),
            ),
            ...Array.from(
              { length: 4 },
              (): FixtureCard => ({
                cardId: bomb,
                location: otherBattlefield,
              }),
            ),
            ...runeBoard(12, ["mind"]),
          ],
        },
      },
      fields,
    );
    const kayleId = game.playerOne.id(kayle, "board");
    const [localBombs, remoteBombs] = [battlefield, otherBattlefield].map((location) =>
      game.ids("p2", bomb, "board").filter((id) => game.card(id).location === location),
    );
    const runes = game.ids("p2", testRunes.mind, "board");
    for (let i = 0; i < 3; i++) {
      game.playerOne.energy(3).activate(kayleId, game.abilityId(kayleId, "empower"));
      expect(game.settle()).toEqual({ reason: "idle" });
    }
    expect(keyword(game.state, game.card(kayleId), "deflect")).toBe(3);
    game.playerOne.endTurn();
    expect(game.settle()).toEqual({ reason: "idle" });

    game.playerTwo.endTurn();
    const deathknellSources: string[] = [];
    for (let i = 0; i < localBombs.length; i++) {
      const result = game.settle({ triggerOrder: "listed" });
      if (result.reason !== "prompt" || result.prompt.type !== "targets")
        throw new Error("Expected a Bomb Deathknell target choice");
      expect(result.prompt).toMatchObject({ player: "p2", candidates: [[kayleId]] });
      deathknellSources.push(result.prompt.trigger.source.id);
      game.playerTwo.expectFailure(
        { type: "chooseTargets", targets: [[]], payCost: false },
        "Incorrect target count",
      );
      game.playerTwo.chooseTargets([[kayleId]], { payCost: false });
      expect(
        game.state.chain.some((item) => item.source.cardId === bomb && item.targets.length > 0),
      ).toBe(false);
    }

    expect(game.settle()).toEqual({ reason: "idle" });
    expect(deathknellSources).toHaveLength(4);
    expect(new Set(deathknellSources)).toEqual(new Set(localBombs));
    expect(game.card(kayleId).damage).toBe(0);
    expect(game.ids("p2", testRunes.mind, "board")).toEqual(runes);
    expect(game.ids("p2", bomb, "board")).toEqual(remoteBombs);
  });

  // Core Rules 337.2, 383.2, 466.2
  it("keeps both Kha'Zix and Fiora triggers after Nidalee and Rengar Ambush", () => {
    const khazix = "unl-143-219";
    const fiora = "sfd-110-221";
    const nidalee = "unl-114-219";
    const rengar = "unl-120-219";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [nidalee], board: [{ cardId: khazix }, ...runeBoard(4, ["body"])] },
        p2: {
          hand: [rengar],
          board: [{ cardId: fiora, location: battlefield }, ...runeBoard(6, ["body"])],
        },
      },
      fields,
    );

    game.playerOne.move([khazix], battlefield);
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([khazix, fiora]);
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.energy(3).power(testRunes.body).play(nidalee, { location: battlefield });
    if (game.state.priority !== "p2") game.pass();
    game.playerTwo.energy(5).power(testRunes.body).play(rengar, { location: battlefield });

    expect(game.playerOne.card(nidalee, "board").location).toBe(battlefield);
    expect(game.playerTwo.card(rengar, "board").location).toBe(battlefield);
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([khazix, fiora]);

    expect(game.settle()).toEqual({ reason: "idle" });
    expect(game.playerOne.might(khazix)).toBe(6);
    expect(game.playerTwo.might(fiora)).toBe(6);
    expect(game.playerOne.state.xp).toBe(2);
  });

  // Core Rules 467.2.c and Riot's Unleashed FAQ, "Lethal Damage Modification"
  it("trades the defending Elder Dragon for four attackers with 12 total Might", () => {
    const firstMate = "ogn-132-298";
    const elderDragon = "unl-118-219";
    const game = new RiftboundTestEngine(
      {
        p1: { points: 7, board: Array.from({ length: 4 }, () => ({ cardId: firstMate })) },
        p2: { board: [{ cardId: elderDragon, location: battlefield }] },
      },
      fields,
    );
    const attackers = game.ids("p1", firstMate, "board");
    const dragon = game.playerTwo.id(elderDragon, "board");

    game.playerOne.move(attackers, battlefield);
    expect(game.settle({ showdown: true })).toMatchObject({
      reason: "prompt",
      prompt: { type: "damage", player: "p1", amount: 12 },
    });
    game.playerOne.assignDamage([dragon]);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 10 });
    const assignment = previewCombatDamage(game.state, "p2", attackers);
    expect(assignment).toMatchObject({
      status: "ready",
      entries: attackers.map((id, index) => ({
        id,
        damage: index === attackers.length - 1 ? 7 : 1,
        lethal: true,
      })),
    });
    game.playerTwo.assignDamage(attackers);

    expect(game.settle()).toEqual({ reason: "idle" });
    for (const id of [...attackers, dragon]) expect(game.card(id).zone).toBe("trash");
    expect(game.playerOne.state.points).toBe(7);
  });

  // Core Rules 758.1 and Riot's Vendetta FAQ, "Akali, Silent"
  it("returns Ferrous Forerunner while attacking Akali escapes Star-Crossed with Flash", () => {
    const akali = "ven-038-166";
    const forerunner = "sfd-021-221";
    const starCrossed = "unl-128-219";
    const flash = "ogs-011-024";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [flash], board: [{ cardId: akali }, ...runeBoard(2, ["chaos"])] },
        p2: {
          hand: [starCrossed],
          board: [{ cardId: forerunner, location: battlefield }, ...runeBoard(4, ["chaos"])],
        },
      },
      fields,
    );
    const attacker = game.playerOne.id(akali, "board");
    const defender = game.playerTwo.id(forerunner, "board");

    game.playerOne.move([attacker], battlefield);
    expect(game.settle()).toEqual({ reason: "idle" });
    if (game.state.priority !== "p2") game.pass();
    game.playerTwo
      .energy(3)
      .power(testRunes.chaos)
      .play(starCrossed, {
        targets: [[defender], [attacker]],
      });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.energy(2).play(flash, { targets: [[attacker]] });

    expect(game.settle()).toEqual({ reason: "idle" });
    expect(game.card(defender).zone).toBe("hand");
    expect(game.card(attacker)).toMatchObject({ zone: "board", location: "p1:base" });
  });
});
