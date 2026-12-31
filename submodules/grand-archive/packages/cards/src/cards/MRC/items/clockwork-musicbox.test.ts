import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { songOfNurturing } from "../../DOA/actions/song-of-nurturing.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { steadyVerse } from "../../FTC/actions/steady-verse.ts";
import { clockworkMusicbox } from "./clockwork-musicbox.ts";

/** @covers q2svdv3zb9-a2 */
/** @covers q2svdv3zb9-a3 */
for (const branch of ["no bonus", "decline banishment", "replay", "cannot pay"] as const) {
  it(`tracks the resolving Melody and pays for the second activation, ${branch}`, () => {
    const { game, p, object, pay } = cardScenario(clockworkMusicbox, {
      matching: branch !== "no bonus",
      reserve: branch === "cannot pay" ? 2 : 4,
      zones: {
        field: [clockworkMusicbox],
        hand: [steadyVerse],
        banishment: [steadyVerse],
        "main-deck": copies(3),
      },
    });
    const card = p.card(steadyVerse, { zone: "hand" });
    const other = p.card(steadyVerse, { zone: "banishment" });
    p.activate(card, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (branch !== "no bonus") {
      expect(object(card).zone).toBe("effects-stack");
      answerDecision(game, "resolve-optional-effect", branch !== "decline banishment");
      passEffectsStack(game);
    }
    expect(p.zone("memory")).toHaveLength(3);
    if (branch === "no bonus" || branch === "decline banishment") {
      expect(object(card).zone).toBe("graveyard");
      return;
    }
    expect(object(card).zone).toBe("banishment");
    p.activateAbility(clockworkMusicbox, "q2svdv3zb9-a3");
    expect(object(p.card(clockworkMusicbox)).states.has("rested")).toBe(true);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    if (game.state.decision?.kind === "resolve-effect-choice") {
      expect(() => answerDecision(game, "resolve-effect-choice", [other.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [card.objectId]);
    }
    const restored = resumeScenario(game);
    if (branch === "replay") {
      expect(restored.game.state.decision).toMatchObject({
        kind: "announce-effect-activation",
        cardId: card.objectId,
      });
      const before = restored.game.state;
      expect(() => answerDecision(restored.game, "announce-effect-activation", {})).toThrow();
      expect(restored.game.state).toEqual(before);
      answerDecision(restored.game, "announce-effect-activation", {
        reservePayment: restored.pay(2),
      });
      passEffectsStack(restored.game);
    } else {
      // There is no legal announcement. Do not trap the player at a payment prompt.
      expect(restored.game.state.stack).toHaveLength(0);
    }
    expect(restored.game.state.decision).toBeNull();
    expect(restored.object(card).zone).toBe(branch === "replay" ? "graveyard" : "banishment");
    expect(restored.object(other).zone).toBe("banishment");
    expect(restored.p.zone("memory")).toHaveLength(branch === "replay" ? 6 : 3);
  });
}

describe("Clockwork Musicbox", () => {
  for (const actor of ["p1", "p2"]) {
    const other = actor === "p1" ? "p2" : "p1";
    for (const card of [empoweringHarmony, songOfNurturing]) {
      for (const outcome of [
        "wrong class",
        "decline banishment",
        "decline replay",
        "play",
      ] as const) {
        it(`${actor}: ${card.slug} from hand, ${outcome}`, () => {
          const champion = createClassBonusTestChampion(
            clockworkMusicbox,
            outcome !== "wrong class",
            "activation-discount",
          );
          const setup = (id: string) => ({
            id,
            champion,
            zones: {
              field: [clockworkMusicbox],
              hand: [card, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
              banishment: [card],
            },
          });
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: setup(actor),
            playerTwo: setup(other),
          });
          const player = () => game.player(actor);
          const box = player().card(clockworkMusicbox);
          const subject = player().card(card, { zone: "hand" });
          const unrelated = player().card(card, { zone: "banishment" });
          const payment = () =>
            player()
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          player().activate(subject, { reservePayment: payment() });
          passEffectsStack(game);
          if (outcome !== "wrong class") {
            expect(game.state.objects[subject.objectId]?.zone).toBe("effects-stack");
            expect(game.state.decision).toMatchObject({
              kind: "resolve-optional-effect",
              playerId: actor,
            });
            answerDecision(game, "resolve-optional-effect", outcome !== "decline banishment");
            passEffectsStack(game);
          }
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          expect(player().zone("memory")).toHaveLength(2);
          if (outcome === "wrong class" || outcome === "decline banishment") {
            expect(game.state.objects[subject.objectId]?.zone).toBe("graveyard");
            return;
          }
          expect(game.state.objects[subject.objectId]).toMatchObject({
            zone: "banishment",
            banishedBy: { sourceId: box.objectId },
          });
          game = restoreImbuedEntry(game);
          player().activateAbility(box, "q2svdv3zb9-a3");
          expect(game.state.objects[box.objectId]?.states.has("rested")).toBe(true);
          passEffectsStack(game);
          if (outcome === "decline replay") {
            answerDecision(game, "resolve-optional-effect", false);
            passEffectsStack(game);
            expect(game.state.objects[subject.objectId]?.zone).toBe("banishment");
            expect(player().zone("memory")).toHaveLength(2);
          } else {
            answerDecision(game, "resolve-optional-effect", true);
            const before = game.state;
            expect(() =>
              answerDecision(game, "resolve-effect-choice", [unrelated.objectId]),
            ).toThrow();
            expect(game.state).toEqual(before);
            answerDecision(game, "resolve-effect-choice", [subject.objectId]);
            game = restoreImbuedEntry(game);
            const unpaid = game.state;
            expect(() =>
              answerDecision(game, "announce-effect-activation", {
                reservePayment: payment().slice(1),
              }),
            ).toThrow();
            expect(game.state).toEqual(unpaid);
            answerDecision(game, "announce-effect-activation", { reservePayment: payment() });
            passEffectsStack(game);
            expect(game.state.objects[subject.objectId]?.zone).toBe("graveyard");
            expect(player().zone("memory")).toHaveLength(4);
          }
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.objects[unrelated.objectId]?.zone).toBe("banishment");
          const rested = game.state;
          expect(() => player().activateAbility(box, "q2svdv3zb9-a3")).toThrow();
          expect(game.state).toEqual(rested);
        });
      }
    }
  }
});
