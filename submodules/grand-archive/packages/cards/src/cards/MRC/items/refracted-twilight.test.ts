import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { razorvine } from "../../ALC/tokens/razorvine.ts";
import { silvershine } from "../../ALC/tokens/silvershine.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { combustiblePotion } from "../../RDO/items/combustible-potion.ts";
import { refractedTwilight } from "./refracted-twilight.ts";

/** @covers me0xxw0plq-a2 */
for (const actor of ["p1", "p2"])
  for (const retarget of [false, true])
    it(`${actor} copies a sacrificed Potion ability twice, retarget=${retarget}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(refractedTwilight, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: { field: [refractedTwilight, combustiblePotion, woodlandSquirrels] },
      };
      const foe = { champion, zones: { field: [woodlandSquirrels] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(refractedTwilight),
        potion = p.card(combustiblePotion),
        target = q.card(champion),
        alternative = p.card(champion);
      expect(() =>
        p.activateAbility(source, "me0xxw0plq-a2", {
          targets: { "target-potion": [p.card(woodlandSquirrels, { zone: "field" }).objectId] },
        }),
      ).toThrow();
      p.activateAbility(source, "me0xxw0plq-a2", {
        targets: { "target-potion": [potion.objectId] },
      });
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      passEffectsStack(game);
      const wait = game.waitState();
      if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
      p.activateAbility(potion, "GPsEkAfDjy-a3", { targets: { "target-1": [target.objectId] } });
      expect(game.state.objects[potion.objectId]!.zone).toBe("graveyard");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      for (let step = 0; step < 20 && (game.state.stack.length || game.state.decision); step++) {
        passEffectsStack(game);
        const d = game.state.decision;
        if (d?.kind === "resolve-optional-effect")
          answerDecision(game, "resolve-optional-effect", retarget);
        else if (d?.kind === "retarget-stack-item")
          answerDecision(game, "retarget-stack-item", {
            targets: { "target-1": [alternative.objectId] },
          });
        else if (d) throw new Error(`Unexpected decision ${d.kind}`);
      }
      expect(game.state.stack).toHaveLength(0);
      expect(game.markedDamage(target.objectId)).toBe(retarget ? 2 : 6);
      expect(game.markedDamage(alternative.objectId)).toBe(retarget ? 4 : 0);
    });

// A repeatable Potion isolates trigger consumption without paying another card's sacrifice cost.
for (const expired of [false, true])
  it(`copies only the next activation of the named Potion; expired=${expired}`, () => {
    const face = requireSingleFace(combustiblePotion);
    const ability = face.abilities.find((a) => a.id === "GPsEkAfDjy-a3")!;
    if (ability.kind !== "activated") throw new Error("Expected activated ability");
    const repeatable = {
      ...combustiblePotion,
      canonicalId: "repeatable-potion-test",
      slug: "repeatable-potion-test",
      layout: {
        kind: "single-faced" as const,
        face: {
          ...face,
          id: "repeatable-potion-test:face:default" as const,
          catalogId: "repeatable-potion-test",
          abilities: [
            {
              ...ability,
              id: "repeatable-potion-test-a1" as const,
              cost: { kind: "pay-reserve" as const, amount: 0 },
            },
          ],
        },
      },
    };
    const champion = enableAllTestElements(
      createClassBonusTestChampion(refractedTwilight, false, "activation-discount"),
    );
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [refractedTwilight, repeatable, combustiblePotion],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      },
      playerTwo: {
        champion,
        zones: { "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels) },
      },
    });
    let p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.card(refractedTwilight),
      chosen = p.card(repeatable),
      other = p.card(combustiblePotion),
      target = q.card(champion);
    p.activateAbility(source, "me0xxw0plq-a2", { targets: { "target-potion": [chosen.objectId] } });
    passEffectsStack(game);
    if (expired) advanceToMain(game, p.id, game.state.turn.number);
    let wait = game.waitState();
    if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
    p.activateAbility(other, "GPsEkAfDjy-a3", { targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(game.markedDamage(target.objectId)).toBe(2);
    for (let n = 0; n < 2; n++) {
      wait = game.waitState();
      if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
      p.activateAbility(chosen, "repeatable-potion-test-a1", {
        targets: { "target-1": [target.objectId] },
      });
      game = restoreImbuedEntry(game);
      p = game.player("player-one");
      q = game.player("player-two");
      for (let step = 0; step < 20 && (game.state.stack.length || game.state.decision); step++) {
        passEffectsStack(game);
        const d = game.state.decision;
        if (d?.kind === "resolve-optional-effect")
          answerDecision(game, "resolve-optional-effect", false);
        else if (d) throw new Error(`Unexpected decision ${d.kind}`);
      }
      expect(game.markedDamage(target.objectId)).toBe(2 + 2 * (n + 1) + (!expired ? 4 : 0));
    }
  });

/** @covers me0xxw0plq-a1 */
proveBrewPotion({
  card: refractedTwilight,
  ingredients: [springleaf, silvershine, razorvine, silvershine, fraysia],
  wrongIngredients: [springleaf, silvershine, razorvine, fraysia, fraysia],
  reserveCost: 6,
});
