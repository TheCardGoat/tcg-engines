import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aethercloakSentinel } from "../../DTR/allies/aethercloak-sentinel.ts";
import { cosmicBolt } from "../../SP4/actions/cosmic-bolt.ts";
import { revealingMesmer } from "./revealing-mesmer.ts";

/** @covers l7pnn9jw7c-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: removes spellshroud from each champion only until end of turn`, () => {
    const base = enableAllTestElements(
      createClassBonusTestChampion(revealingMesmer, false, "activation-discount"),
    );
    const champion = {
      ...base,
      layout: {
        kind: "single-faced" as const,
        face: {
          ...requireSingleFace(base),
          abilities: [
            ...requireSingleFace(base).abilities,
            {
              id: "mesmer-shroud-test-a1" as const,
              kind: "static" as const,
              staticKind: "intrinsic" as const,
              text: "Spellshroud",
              keyword: { name: "spellshroud" as const },
            },
          ],
        },
      },
    };
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [revealingMesmer],
        hand: [cosmicBolt, cosmicBolt, ...Array.from({ length: 10 }, () => woodlandSquirrels)],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { field: [aethercloakSentinel], "main-deck": deck } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const source = p.card(revealingMesmer),
      own = p.card(champion),
      enemy = q.card(champion),
      ally = q.card(aethercloakSentinel);
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const shroud = (id: typeof source.objectId) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[id]!).some(
        (k) => k.name === "spellshroud",
      );
    const bolt = (target: typeof source.objectId) =>
      game.player(actor).activate(game.player(actor).cards(cosmicBolt, { zone: "hand" })[0]!, {
        reservePayment: pay(3),
        targets: { "target-1": [target] },
      });
    const initial = structuredClone(game.state);
    for (const target of [own.objectId, enemy.objectId, ally.objectId])
      expect(() => bolt(target)).toThrow();
    expect(game.state).toEqual(initial);
    expect(() => p.activateAbility(source, "l7pnn9jw7c-a1", { reservePayment: pay(1) })).toThrow();
    expect(game.state).toEqual(initial);
    p.activateAbility(source, "l7pnn9jw7c-a1", { reservePayment: pay(2) });
    expect(shroud(own.objectId)).toBe(true);
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(shroud(own.objectId)).toBe(false);
    expect(shroud(enemy.objectId)).toBe(false);
    expect(shroud(ally.objectId)).toBe(true);
    const after = structuredClone(game.state);
    expect(() => bolt(ally.objectId)).toThrow();
    expect(game.state).toEqual(after);
    bolt(enemy.objectId);
    passEffectsStack(game);
    expect(game.markedDamage(enemy.objectId)).toBe(4);
    advanceToMain(game, actor, game.state.turn.number);
    expect(shroud(own.objectId)).toBe(true);
    expect(shroud(enemy.objectId)).toBe(true);
    const expired = structuredClone(game.state);
    expect(() => bolt(enemy.objectId)).toThrow();
    expect(game.state).toEqual(expired);
  });

import { answerDecision } from "../../../testing/decisions.ts";
import { disenchant } from "../../P25/actions/disenchant.ts";
import { gloriousPresence } from "./glorious-presence.ts";

/** @covers l7pnn9jw7c-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: redirects an opposing activation targeting a controlled phantasia`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(revealingMesmer, false, "activation-discount"),
    );
    const owner = {
      champion,
      zones: {
        field: [revealingMesmer, gloriousPresence],
        hand: [woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { hand: [disenchant, woodlandSquirrels, woodlandSquirrels] } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(revealingMesmer),
      original = p.card(gloriousPresence);
    q.activate(disenchant, {
      targets: { "target-1": [original.objectId] },
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    const activation = game.state.stack.at(-1);
    if (activation?.kind !== "card-activation") throw new Error("Expected activation");
    q.pass();
    const before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(source, "l7pnn9jw7c-a2", {
        targets: { "target-stack-item": [activation.id] },
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 1)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activateAbility(source, "l7pnn9jw7c-a2", {
      targets: { "target-stack-item": [activation.id] },
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    if (game.state.decision?.kind === "retarget-stack-item")
      answerDecision(game, "retarget-stack-item", { targets: { "target-1": [source.objectId] } });
    passEffectsStack(game);
    expect(game.state.objects[original.objectId]!.zone).toBe("field");
    expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
  });

import { mysticPurifier } from "../../P26/allies/mystic-purifier.ts";

for (const actor of ["p1", "p2"])
  it(`${actor}: redirects a trigger targeting a controlled phantasia`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(revealingMesmer, false, "activation-discount"),
    );
    const owner = {
      champion,
      zones: {
        field: [revealingMesmer, gloriousPresence],
        hand: [woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = {
      champion,
      zones: { hand: [mysticPurifier, ...Array.from({ length: 4 }, () => woodlandSquirrels)] },
    };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(revealingMesmer),
      original = p.card(gloriousPresence);
    const pay = (player: typeof p, n: number) =>
      player
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    q.activate(mysticPurifier, { reservePayment: pay(q, 2) });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-payment", { reservePayment: pay(q, 2) });
    expect(game.state.decision?.kind).toBe("announce-triggered-ability");
    answerDecision(game, "announce-triggered-ability", {
      targets: { "target-1": [original.objectId] },
    });
    const trigger = game.state.stack.at(-1);
    if (trigger?.kind !== "triggered-ability") throw new Error("Expected trigger");
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    if (wait.playerId !== p.id) game.player(wait.playerId).pass();
    p.activateAbility(source, "l7pnn9jw7c-a2", {
      targets: { "target-stack-item": [trigger.id] },
      reservePayment: pay(p, 2),
    });
    passEffectsStack(game);
    if (game.state.decision?.kind === "retarget-stack-item")
      answerDecision(game, "retarget-stack-item", { targets: { "target-1": [source.objectId] } });
    passEffectsStack(game);
    expect(game.state.objects[original.objectId]!.zone).toBe("field");
    expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
  });
