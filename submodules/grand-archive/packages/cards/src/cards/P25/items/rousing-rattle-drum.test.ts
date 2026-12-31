import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { eagerPage } from "../../DOA/allies/eager-page.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { rousingRattleDrum } from "./rousing-rattle-drum.ts";

it("rejects a rested Animal ally that is not defending", () => {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(rousingRattleDrum, false, "activation-discount"),
  );
  const rest = entryConditionResponse("rattle-rest", {
    kind: "rest",
    subject: {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "controller",
        filter: { kind: "type", oneOf: ["ALLY"] },
      },
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { champion, zones: { field: [rousingRattleDrum, woodlandSquirrels], hand: [rest] } },
    playerTwo: { champion },
  });
  const p = game.player("player-one"),
    source = p.card(rousingRattleDrum),
    ally = p.card(woodlandSquirrels, { zone: "field" });
  p.activate(rest);
  passEffectsStack(game);
  expect(game.state.objects[ally.objectId]!.states.has("rested")).toBe(true);
  const wait = game.waitState();
  if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
  const before = game.state;
  expect(() =>
    p.activateAbility(source, "nxm05jkjxg-a1", { targets: { "target-1": [ally.objectId] } }),
  ).toThrow();
  expect(game.state).toEqual(before);
});

/** @covers nxm05jkjxg-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor} wakes only the defending Animal during combat`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(rousingRattleDrum, false, "activation-discount"),
    );
    const rest = entryConditionResponse("rattle-combat-rest", {
      kind: "rest",
      subject: {
        kind: "each",
        collection: {
          zones: ["field"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ALLY"] },
        },
      },
    });
    const owner = {
      champion,
      zones: {
        field: [rousingRattleDrum, woodlandSquirrels, woodlandSquirrels],
        hand: [rest],
        "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
      },
    };
    const foe = {
      champion,
      zones: {
        field: [woodlandSquirrels],
        "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
      },
    };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const source = p.card(rousingRattleDrum),
      [defender, other] = p.cards(woodlandSquirrels, { zone: "field" }),
      attacker = q.card(woodlandSquirrels, { zone: "field" });
    p.activate(rest);
    passEffectsStack(game);
    advanceToMain(game, q.id);
    q.declareAttack(attacker, defender!);
    expect(game.state.objects[defender!.objectId]!.states.has("defending")).toBe(true);
    expect(game.state.objects[defender!.objectId]!.states.has("rested")).toBe(true);
    q.pass();
    const before = game.state;
    for (const invalid of [
      [],
      [other!.objectId],
      [attacker.objectId],
      [p.card(champion).objectId],
    ]) {
      expect(() =>
        p.activateAbility(source, "nxm05jkjxg-a1", { targets: { "target-1": invalid } }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activateAbility(source, "nxm05jkjxg-a1", { targets: { "target-1": [defender!.objectId] } });
    expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(game.state.objects[defender!.objectId]!.states.has("rested")).toBe(false);
    expect(game.state.objects[other!.objectId]!.states.has("rested")).toBe(true);
  });

for (const [name, defenderCard, permitted] of [
  ["Beast", grayWolf, true],
  ["Human", eagerPage, false],
] as const)
  it(`accepts a defending ${name} only when its subtype matches`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(rousingRattleDrum, false, "activation-discount"),
    );
    const rest = entryConditionResponse("rattle-subtype-rest", {
      kind: "rest",
      subject: {
        kind: "each",
        collection: {
          zones: ["field"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ALLY"] },
        },
      },
    });
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [rousingRattleDrum, defenderCard],
          hand: [rest],
          "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
        },
      },
      playerTwo: {
        champion,
        zones: {
          field: [woodlandSquirrels],
          "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
        },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      source = p.card(rousingRattleDrum),
      defender = p.card(defenderCard),
      attacker = q.card(woodlandSquirrels, { zone: "field" });
    p.activate(rest);
    passEffectsStack(game);
    advanceToMain(game, q.id);
    q.declareAttack(attacker, defender);
    q.pass();
    const before = game.state;
    if (!permitted) {
      expect(() =>
        p.activateAbility(source, "nxm05jkjxg-a1", {
          targets: { "target-1": [defender.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    } else {
      p.activateAbility(source, "nxm05jkjxg-a1", { targets: { "target-1": [defender.objectId] } });
      passEffectsStack(game);
      expect(game.state.objects[defender.objectId]!.states.has("rested")).toBe(false);
    }
  });
