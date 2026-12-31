import {
  previewGrandArchiveCardActivation,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";
import {
  requireSingleFace,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { regulusBlitz } from "./regulus-blitz.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { createLineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  answerDecision,
  declareResolvedAttack,
  passEffectsStack,
  advanceToMain,
} from "../../../testing/decisions.ts";
import { skeweringAdvance } from "../../DTR/attacks/skewering-advance.ts";
import { snowWhiteWeissQueen } from "../../DTR/allies/snow-white-weiss-queen.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";

/** @covers y7o97Xbidv-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const count of [1, 2])
      for (const pays of [false, true])
        it(`${actor}: intent ability taxes an ${count} opposing activations, pays=${pays}`, () => {
          const champion = enableAllTestElements(
            createLineageTestChampion(regulusBlitz, bonus ? "Mordred" : "Other"),
          );
          const ownSpell = entryConditionResponse("regulus-own", {
            kind: "draw",
            player: "controller",
            amount: 0,
          });
          const owner = {
            champion,
            zones: {
              hand: [
                regulusBlitz,
                ownSpell,
                favorableWinds,
                ...Array.from({ length: 3 }, () => woodlandSquirrels),
              ],
              graveyard: [favorableWinds, woodlandSquirrels],
            },
          };
          const foe = {
            champion,
            zones: {
              hand: [
                ...Array.from({ length: count }, () => fireball),
                ...Array.from({ length: count * 6 }, () => woodlandSquirrels),
              ],
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const hero = p.card(champion).objectId,
            target = q.card(champion).objectId;
          const source = p.card(regulusBlitz).objectId,
            fuel = p.card(favorableWinds, { zone: "graveyard" }).objectId;
          const pay = (id: string, n: number) =>
            game
              .player(id)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const inHand = structuredClone(game.state);
          expect(() =>
            p.activateAbility(regulusBlitz, "y7o97Xbidv-a1", { costSelections: [[fuel]] }),
          ).toThrow();
          expect(game.state).toEqual(inHand);
          p.activate(regulusBlitz, { reservePayment: pay(actor, 3), attackAttackerId: hero });
          passEffectsStack(game);
          expect(game.state.decision?.kind).toBe("declare-resolved-attack");
          declareResolvedAttack(game, hero, target, "Regulus attack");
          p.pass();
          const activations: Array<(typeof game.state.stack)[number]["id"]> = [];
          for (let index = 0; index < count; index++) {
            q.activate(q.cards(fireball, { zone: "hand" })[0]!, {
              targets: { "target-1": [hero] },
              reservePayment: pay(q.id, 4),
            });
            activations.push(game.state.stack.at(-1)!.id);
          }
          q.pass();
          p.activate(ownSpell);
          const ownActivation = game.state.stack.at(-1)!.id;
          const before = structuredClone(game.state);
          for (const invalid of [
            p.card(favorableWinds, { zone: "hand" }).objectId,
            p.card(woodlandSquirrels, { zone: "graveyard" }).objectId,
          ]) {
            expect(() =>
              p.activateAbility(regulusBlitz, "y7o97Xbidv-a1", { costSelections: [[invalid]] }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          if (!bonus) {
            expect(() =>
              p.activateAbility(regulusBlitz, "y7o97Xbidv-a1", { costSelections: [[fuel]] }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(regulusBlitz, "y7o97Xbidv-a1", { costSelections: [[fuel]] });
          expect(game.state.objects[fuel]?.zone).toBe("banishment");
          expect(game.state.objects[source]?.zone).toBe("intent");
          passEffectsStack(game);
          // “Each” fixes the complete set. The only choices are the separate payments.
          expect(game.state.decision?.kind).toBe("resolve-effect-payment");
          const choosing = structuredClone(game.state);
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [...activations, ownActivation]),
          ).toThrow();
          expect(game.state).toEqual(choosing);
          for (let index = 0; index < count; index++) {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-effect-payment",
              playerId: q.id,
            });
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                serializeGrandArchiveMatchSnapshot(game.state),
              ),
            );
            const pending = structuredClone(game.state);
            expect(() =>
              answerDecision(game, "resolve-effect-payment", { reservePayment: pay(q.id, 1) }),
            ).toThrow();
            expect(game.state).toEqual(pending);
            const accepts = index === 0 ? pays : !pays;
            answerDecision(
              game,
              "resolve-effect-payment",
              accepts ? { reservePayment: pay(q.id, 2) } : false,
            );
          }
          expect(game.state.decision).toBeNull();
          expect(game.state.stack.some((item) => item.id === ownActivation)).toBe(true);
          passEffectsStack(game);
          expect(game.markedDamage(hero)).toBe(count === 2 ? 1 : pays ? 1 : 0);
          expect(game.state.zones[q.id].memory).toHaveLength(
            count * 4 + (count === 2 ? 2 : pays ? 2 : 0),
          );
        });

it("keeps Regulus Blitz compiler output reproducible", () => {
  const face = requireSingleFace(regulusBlitz);
  const compiled = compileGrandArchiveAbilities({
    canonicalId: regulusBlitz.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});

/** @covers y7o97Xbidv-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const commandFirst of [false, true])
      for (const expired of [false, true])
        it(`${actor}: next non-Command attack skips resting only once, bonus=${bonus}, expired=${expired}, Command first=${commandFirst}`, () => {
          const champion = enableAllTestElements(
            createLineageTestChampion(regulusBlitz, bonus ? "Mordred" : "Other"),
          );
          const owner = {
            champion,
            zones: {
              field: [snowWhiteWeissQueen],
              hand: [
                regulusBlitz,
                skeweringAdvance,
                recklessSlash,
                recklessSlash,
                ...Array.from({ length: 8 }, () => woodlandSquirrels),
              ],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: { "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels) },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            other = actor === "p1" ? "p2" : "p1";
          const hero = p.card(champion).objectId,
            target = game.player(other).card(champion).objectId;
          const pay = () =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const unpaid = structuredClone(game.state);
          expect(() =>
            p.activateAbility(regulusBlitz, "y7o97Xbidv-a2", { reservePayment: pay().slice(0, 1) }),
          ).toThrow();
          expect(game.state).toEqual(unpaid);
          if (!bonus) {
            expect(() =>
              p.activateAbility(regulusBlitz, "y7o97Xbidv-a2", { reservePayment: pay() }),
            ).toThrow();
            expect(game.state).toEqual(unpaid);
            return;
          }
          p.activateAbility(regulusBlitz, "y7o97Xbidv-a2", { reservePayment: pay() });
          expect(p.card(regulusBlitz, { zone: "graveyard" })).toBeDefined();
          passEffectsStack(game);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          if (expired) advanceToMain(game, actor, game.state.turn.number);
          if (commandFirst) {
            const ally = game.player(actor).card(snowWhiteWeissQueen).objectId;
            game
              .player(actor)
              .activate(skeweringAdvance, { reservePayment: pay(), attackAttackerId: ally });
            expect(game.state.objects[ally]?.states.has("rested")).toBe(true);
            passEffectsStack(game);
            declareResolvedAttack(game, ally, target, "Command control");
            game.resolveCombatWithoutRetaliation();
          }

          for (let index = 0; index < (expired ? 1 : 2); index++) {
            game
              .player(actor)
              .activate(game.player(actor).cards(recklessSlash, { zone: "hand" })[0]!, {
                reservePayment: pay(),
                attackAttackerId: hero,
              });
            expect(game.state.objects[hero]?.states.has("rested")).toBe(expired || index === 1);
            passEffectsStack(game);
            declareResolvedAttack(game, hero, target, "Regulus no-rest follow-up");
            game.resolveCombatWithoutRetaliation();
            expect(game.state.objects[hero]?.states.has("rested")).toBe(expired || index === 1);
          }
        });

for (const actor of ["p1", "p2"])
  for (const opponentAttack of [false, true])
    it(`${actor}: no-rest waiver scopes correctly, opposing attacker=${opponentAttack}`, () => {
      const champion = enableAllTestElements(createLineageTestChampion(regulusBlitz, "Mordred"));
      const setup = entryConditionResponse(
        `regulus-scope-${opponentAttack}`,
        opponentAttack
          ? { kind: "draw", player: "controller", amount: 0 }
          : { kind: "rest", subject: { kind: "champion", player: "controller" } },
      );
      const other = actor === "p1" ? "p2" : "p1";
      const owner = {
        champion,
        zones: {
          hand: [
            regulusBlitz,
            recklessSlash,
            setup,
            ...Array.from({ length: 4 }, () => woodlandSquirrels),
          ],
        },
      };
      const foe = {
        champion,
        zones: { hand: [setup, recklessSlash, woodlandSquirrels, woodlandSquirrels] },
      };
      const first = opponentAttack ? other : actor;
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: first === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(other);
      const pay = (id: string) =>
        game
          .player(id)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 2)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      if (opponentAttack) {
        q.activate(setup);
        q.pass();
      } else {
        p.activate(setup);
        passEffectsStack(game);
        expect(game.state.objects[p.card(champion).objectId]?.states.has("rested")).toBe(true);
      }
      p.activateAbility(regulusBlitz, "y7o97Xbidv-a2", { reservePayment: pay(actor) });
      passEffectsStack(game);
      const attacker = opponentAttack ? q : p;
      const hero = attacker.card(champion).objectId;
      const previewBefore = structuredClone(game.state);
      const preview = previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: attacker.id,
        expectedStateVersion: game.state.stateVersion,
        command: {
          move: "activate-card",
          cardId: attacker.card(recklessSlash).objectId,
          reservePayment: pay(attacker.id),
          attackAttackerId: hero,
        },
      });
      expect(preview.status).toBe("ready");
      expect(game.state).toEqual(previewBefore);
      attacker.activate(recklessSlash, {
        reservePayment: pay(attacker.id),
        attackAttackerId: hero,
      });
      expect(game.state.objects[hero]?.states.has("rested")).toBe(true);
      // The opponent must pay rest; an already-rested controller must not pay it again.
      passEffectsStack(game);
      expect(game.state.decision?.kind).toBe("declare-resolved-attack");
    });
