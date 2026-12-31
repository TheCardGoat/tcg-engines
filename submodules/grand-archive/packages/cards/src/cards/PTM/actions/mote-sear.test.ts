import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fracturedMemories } from "../../P25/masteries/fractured-memories.ts";
import { moteSear } from "./mote-sear.ts";

/** @covers 0G32Pp5atK-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const sheen of [-1, 0, 1, 2, 3])
      for (const pay of [false, true])
        it(`${actor}: target=${own ? "own" : "opponent"}, sheen=${sheen}, pay=${pay}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(moteSear, false, "activation-discount"),
          );
          const setup = entryConditionResponse(
            "mote-sheen",
            sheen < 0
              ? { kind: "no-op" }
              : {
                  kind: "sequence",
                  effects: [
                    { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
                    {
                      kind: "add-counter",
                      subject: {
                        kind: "mastery",
                        player: "controller",
                        name: "Fractured Memories",
                      },
                      counter: { named: "sheen" },
                      amount: sheen,
                    },
                  ],
                },
          );
          const owner = {
            champion,
            zones: {
              hand: [moteSear, setup, woodlandSquirrels, woodlandSquirrels],
              "main-deck": [woodlandSquirrels],
            },
          };
          const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [fracturedMemories],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          let p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(moteSear),
            target = (own ? p : q).card(champion),
            other = (own ? q : p).card(champion);
          p.activate(setup);
          passEffectsStack(game);
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== p.id)
            game.player(wait.playerId).pass();
          p.activate(source, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((c) => ({ kind: "card", cardId: c.objectId })),
            targets: { "target-unit": [target.objectId] },
          });
          const history = game.state.eventHistory.length;
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(2);
          if (sheen >= 2) {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-optional-effect",
              playerId: p.id,
            });
            game = restoreImbuedEntry(game);
            p = game.player(actor);
            q = game.player(q.id);
            answerDecision(game, "resolve-optional-effect", pay);
          } else expect(game.state.decision).toBeNull();
          passEffectsStack(game);
          const paid = pay && sheen >= 2;
          expect(game.markedDamage(target.objectId)).toBe(paid ? 4 : 2);
          expect(game.markedDamage(other.objectId)).toBe(0);
          expect(game.state.players[p.id]!.mastery?.counters["named:sheen"] ?? 0).toBe(
            Math.max(0, sheen) - (paid ? 2 : 0),
          );
          const hits = game.state.eventHistory
            .slice(history)
            .filter((e) => e.type === "damage-marked" && e.objectId === target.objectId);
          expect(hits).toHaveLength(paid ? 2 : 1);
          expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        });

for (const sheen of [-1, 0, 1, 2, 3])
  it(`a mandatory mastery counter cost requires and spends two counters; initial=${sheen}`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(moteSear, false, "activation-discount"),
    );
    const setup = entryConditionResponse(
      "mandatory-mastery-setup",
      sheen < 0
        ? { kind: "no-op" }
        : {
            kind: "sequence",
            effects: [
              { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
              {
                kind: "add-counter",
                subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
                counter: { named: "sheen" },
                amount: sheen,
              },
            ],
          },
    );
    const paid = entryConditionResponse("mandatory-mastery-cost", {
      kind: "pay",
      player: "controller",
      cost: {
        kind: "remove-counter",
        subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
        counter: { named: "sheen" },
        amount: 2,
      },
      then: {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "opponent" },
        amount: 1,
      },
    });
    const game = GrandArchiveTestEngine.startFixture({
      definitions: [fracturedMemories],
      playerOne: { champion, zones: { hand: [setup, paid] } },
      playerTwo: { champion },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      target = q.card(champion);
    p.activate(setup);
    passEffectsStack(game);
    const wait = game.waitState();
    if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
    p.activate(paid);
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({ kind: "resolve-effect-payment", playerId: p.id });
    if (sheen < 2) {
      const before = game.state;
      expect(() => answerDecision(game, "resolve-effect-payment", {})).toThrow();
      expect(game.state).toEqual(before);
    } else {
      answerDecision(game, "resolve-effect-payment", {});
      passEffectsStack(game);
      expect(game.state.players[p.id]!.mastery!.counters["named:sheen"] ?? 0).toBe(sheen - 2);
      expect(game.markedDamage(target.objectId)).toBe(1);
    }
  });
