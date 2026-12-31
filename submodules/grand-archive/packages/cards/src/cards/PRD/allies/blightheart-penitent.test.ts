import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blightheartPenitent } from "./blightheart-penitent.ts";

for (const actor of ["p1", "p2"])
  it(`${actor}: an activation without an Elysian object fails before paying its cost`, () => {
    const champion = createClassBonusTestChampion(
      blightheartPenitent,
      false,
      "activation-discount",
    );
    const owner = { champion, zones: { field: [blightheartPenitent, woodlandSquirrels] } };
    const foe = { champion };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(blightheartPenitent),
      target = p.card(woodlandSquirrels);
    expect(() =>
      p.activateAbility(source, "v2OmQJWXqX-a1", {
        targets: { "protected-unit": [target.objectId] },
      }),
    ).toThrow();
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
    passEffectsStack(game);
    expect(game.state.replacementEffects).toHaveLength(0);
  });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { pureCytosynth } from "./pure-cytosynth.ts";

for (const actor of ["p1", "p2"])
  for (const initial of [false, true])
    for (const change of [false, true])
      it(`${actor}: Elysian present=${initial}, changed in response=${change}`, () => {
        const champion = createClassBonusTestChampion(
          blightheartPenitent,
          false,
          "activation-discount",
        );
        const elysianObjects = {
          kind: "each" as const,
          collection: {
            zones: [initial ? ("field" as const) : ("hand" as const)],
            player: "controller" as const,
            filter: { kind: "subtype" as const, oneOf: ["ELYSIAN" as const] },
          },
        };
        const changeState = entryConditionResponse(`penitent-${initial}`, {
          kind: "move",
          subject: elysianObjects,
          from: initial ? "field" : "hand",
          destination: { zone: initial ? "banishment" : "field" },
        });
        const owner = {
          champion,
          zones: {
            field: [blightheartPenitent, ...(initial ? [pureCytosynth] : [])],
            hand: [changeState, ...(!initial ? [pureCytosynth] : [])],
          },
        };
        const foe = { champion };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor);
        const activate = () =>
          p.activateAbility(p.card(blightheartPenitent), "v2OmQJWXqX-a1", {
            targets: { "protected-unit": [p.card(champion).objectId] },
          });
        if (!initial) expect(activate).toThrow();
        else activate();
        if (change) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          if (wait.playerId !== actor) game.player(wait.playerId).pass();
          p.activate(changeState);
        }
        passEffectsStack(game);
        if (!initial && change) {
          activate();
          passEffectsStack(game);
        }
        expect(game.state.replacementEffects).toHaveLength(Number(initial || change));
      });

import { advanceToMain } from "../../../testing/decisions.ts";

/** @covers v2OmQJWXqX-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: cascade prevents two damage, then adds buff counters on activations two and three`, () => {
    const champion = createClassBonusTestChampion(
      blightheartPenitent,
      false,
      "activation-discount",
    );
    const damage = entryConditionResponse("penitent-damage", {
      kind: "deal-damage",
      source: { kind: "source" },
      recipient: { kind: "champion", player: "controller" },
      amount: 1,
    });
    const deck = Array.from({ length: 10 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [blightheartPenitent, pureCytosynth, woodlandSquirrels],
        hand: [damage, damage, damage],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(blightheartPenitent),
      hero = p.card(champion),
      ally = p.card(woodlandSquirrels, { zone: "field" });
    p.activateAbility(source, "v2OmQJWXqX-a1", { targets: { "protected-unit": [hero.objectId] } });
    passEffectsStack(game);
    for (let n = 0; n < 3; n++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      if (wait.playerId !== actor) game.player(wait.playerId).pass();
      p.activate(p.cards(damage, { zone: "hand" })[0]!);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(n === 2 ? 1 : 0);
    }
    for (let n = 1; n <= 2; n++) {
      advanceToMain(game, actor, game.state.turn.number);
      p.activateAbility(source, "v2OmQJWXqX-a1", { targets: { "buffed-ally": [ally.objectId] } });
      passEffectsStack(game);
      expect(game.state.objects[ally.objectId]!.counters.buff).toBe(n);
    }
  });

for (const actor of ["p1", "p2"])
  it(`${actor}: a refused activation does not advance cascade`, () => {
    const champion = createClassBonusTestChampion(
      blightheartPenitent,
      false,
      "activation-discount",
    );
    const addElysian = entryConditionResponse("penitent-add-elysian-next-turn", {
      kind: "move",
      subject: {
        kind: "each",
        collection: {
          zones: ["hand"],
          player: "controller",
          filter: { kind: "subtype", oneOf: ["ELYSIAN"] },
        },
      },
      from: "hand",
      destination: { zone: "field" },
    });
    const deck = Array.from({ length: 10 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [blightheartPenitent, woodlandSquirrels],
        hand: [addElysian, pureCytosynth],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(blightheartPenitent),
      ally = p.card(woodlandSquirrels, { zone: "field" });
    expect(() =>
      p.activateAbility(source, "v2OmQJWXqX-a1", {
        targets: { "protected-unit": [ally.objectId] },
      }),
    ).toThrow();
    passEffectsStack(game);
    expect(game.state.replacementEffects).toHaveLength(0);
    advanceToMain(game, actor, game.state.turn.number);
    p.activate(addElysian);
    passEffectsStack(game);
    p.activateAbility(source, "v2OmQJWXqX-a1", { targets: { "protected-unit": [ally.objectId] } });
    passEffectsStack(game);
    expect(game.state.replacementEffects).toHaveLength(1);
    expect(game.state.objects[ally.objectId]!.counters.buff ?? 0).toBe(0);
  });
