import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { entrenchedFortress } from "../cards/RDO/domains/entrenched-fortress.ts";
import { glacierRemnants } from "../cards/RDO/domains/glacier-remnants.ts";
import { airshipCaptain } from "../cards/MRC/allies/airship-captain.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../cards/AMB/weapons/training-sword.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

export function proveDomainEntryDamage(captain: boolean) {
  for (const actor of ["p1", "p2"])
    for (const ownTarget of [false, true])
      for (const variant of captain
        ? ["own-domain", "opponent-domain", "ally", "absent"]
        : ["champion", "ally"])
        it(`${actor}: ${variant}, own target=${ownTarget}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const card = captain ? airshipCaptain : entrenchedFortress;
          const champion = enableAllTestElements(
            createClassBonusTestChampion(card, false, "activation-discount"),
          );
          const entry = captain
            ? variant === "ally"
              ? woodlandSquirrels
              : glacierRemnants
            : entrenchedFortress;
          const cost = variant === "ally" && captain ? 0 : 3;
          const entrant = variant === "opponent-domain" ? other : actor;
          const zones = () => ({
            field: [giantTortoise, trainingSword],
            hand: [entry, ...Array.from({ length: cost }, () => woodlandSquirrels)],
          });
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: entrant === actor ? "playerOne" : "playerTwo",
            playerOne: {
              id: actor,
              champion,
              zones: {
                ...zones(),
                field: [...zones().field, ...(captain && variant !== "absent" ? [card] : [])],
                graveyard: captain && variant === "absent" ? [card] : [],
              },
            },
            playerTwo: { id: other, champion, zones: zones() },
          });
          const chosenPlayer = game.player(ownTarget ? actor : other);
          const target = chosenPlayer.card(
            !captain && variant === "ally" ? giantTortoise : champion,
          ).objectId;
          const p = game.player(entrant);
          const entryRef = p.cards(entry, { zone: "hand" })[0]!;
          p.activate(entryRef, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .filter((ref) => ref.objectId !== entryRef.objectId)
              .slice(0, cost)
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          p.pass();
          game.player(entrant === actor ? other : actor).pass();
          const enabled = !captain || variant === "own-domain";
          expect(game.markedDamage(target)).toBe(0);
          if (enabled) {
            expect(game.state.decision).toMatchObject({
              kind: "announce-triggered-ability",
              playerId: actor,
            });
            const bad = [game.player(actor).card(trainingSword).objectId, entryRef.objectId];
            if (captain) bad.push(game.player(actor).card(giantTortoise).objectId);
            for (const ids of [[], ...bad.map((id) => [id]), [target, target]]) {
              const before = game.state;
              expect(() =>
                answerDecision(game, "announce-triggered-ability", {
                  targets: { "target-1": ids },
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-1": [target] },
            });
            expect(game.markedDamage(target)).toBe(0);
            passEffectsStack(game);
          } else expect(game.state.decision).toBeNull();
          expect(game.markedDamage(target)).toBe(enabled ? (captain ? 2 : 3) : 0);
          for (const owner of [actor, other])
            for (const unit of [champion, giantTortoise]) {
              const id = game.player(owner).card(unit).objectId;
              if (id !== target) expect(game.markedDamage(id)).toBe(0);
            }
          expect(game.state.decision).toBeNull();
        });
}
