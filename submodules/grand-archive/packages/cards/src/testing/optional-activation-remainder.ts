import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  previewGrandArchiveEffectActivation,
  projectGrandArchiveViewerLog,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { takeAim } from "../cards/ALC/actions/take-aim.ts";
import { empoweringHarmony } from "../cards/DOA/actions/empowering-harmony.ts";
import { idleThoughts } from "../cards/DOA/actions/idle-thoughts.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { silvieWildsWhisperer } from "../cards/DOA/champions/silvie-wilds-whisperer.ts";
import { silvieWithThePack } from "../cards/DOA/champions/silvie-with-the-pack.ts";
import { spiritOfWind } from "../cards/DOA/champions/spirit-of-wind.ts";
import { dianaAetherDilettante } from "../cards/DTR/champions/diana-aether-dilettante.ts";
import { dianaJudgmentsArrow } from "../cards/DTR/champions/diana-judgments-arrow.ts";
import { berthaSpryHowitzer } from "../cards/MRC/allies/bertha-spry-howitzer.ts";
import { limitlessSlime } from "../cards/P24/allies/limitless-slime.ts";
import { rollingChorus } from "../cards/PRD/actions/rolling-chorus.ts";
import { wutheringSforzando } from "../cards/PRD/actions/wuthering-sforzando.ts";
import { tributeSinger } from "../cards/PRD/allies/tribute-singer.ts";
import { mobVantage } from "../cards/RDO/actions/mob-vantage.ts";
import { slimeCalling } from "../cards/RDO/actions/slime-calling.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

function expectPrivateLook(
  game: GrandArchiveTestEngine,
  actor: string,
  other: string,
  names: readonly string[],
) {
  const playerId = game.player(actor).id;
  expect(projectGrandArchiveViewerLog(game.program, game.state, playerId)).toContainEqual(
    expect.objectContaining({
      key: "grand-archive.cards.looked-at.private",
      values: { playerId, cardNames: names.join(", ") },
    }),
  );
  const opposing = projectGrandArchiveViewerLog(game.program, game.state, game.player(other).id);
  expect(opposing).toContainEqual(
    expect.objectContaining({
      key: "grand-archive.cards.looked-at",
      values: { playerId, count: names.length },
    }),
  );
  expect(opposing.some((entry) => entry.key === "grand-archive.cards.looked-at.private")).toBe(
    false,
  );
}

function restore(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
function acceptConfirmation(game: GrandArchiveTestEngine) {
  if (game.state.decision?.kind === "resolve-optional-effect")
    answerDecision(game, "resolve-optional-effect", true);
}

export function proveLookedCardActivation(
  source: typeof tributeSinger | typeof berthaSpryHowitzer,
) {
  for (const actor of ["p1", "p2"]) {
    for (const lineage of source === berthaSpryHowitzer
      ? [[dianaAetherDilettante], [silvieWildsWhisperer, silvieWithThePack]]
      : [[]]) {
      it(`${actor}: ${source.slug} leaves the top five untouched without the required class or level (${lineage.length})`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion: spiritOfWind,
            lineage,
            preserveMainDeckOrder: true,
            zones: {
              hand: [source, idleThoughts, idleThoughts, idleThoughts],
              "main-deck": [
                takeAim,
                empoweringHarmony,
                woodlandSquirrels,
                woodlandSquirrels,
                woodlandSquirrels,
                woodlandSquirrels,
              ],
            },
          },
          playerTwo: { id: other, champion: spiritOfWind },
        });
        const player = game.player(actor);
        const deck = player.zone("main-deck").map((c) => c.objectId);
        player.activate(source, {
          reservePayment: player
            .cards(idleThoughts, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        expect(player.cards(source, { zone: "field" })).toHaveLength(1);
        expect(player.zone("main-deck").map((c) => c.objectId)).toEqual(deck);
      });
    }

    if (source === tributeSinger)
      it(`${actor}: Tribute Singer at level one reduces a seven-reserve Harmony by exactly three`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion: spiritOfWind,
            lineage: [dianaAetherDilettante],
            preserveMainDeckOrder: true,
            zones: {
              hand: [source, ...Array.from({ length: 7 }, () => idleThoughts)],
              field: [woodlandSquirrels],
              "main-deck": [
                wutheringSforzando,
                ...Array.from({ length: 6 }, () => woodlandSquirrels),
              ],
            },
          },
          playerTwo: { id: other, champion: spiritOfWind },
        });
        const p = game.player(actor);
        const deck = p.zone("main-deck").map((c) => c.objectId);
        const payment = p
          .cards(idleThoughts, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        p.activate(source, { reservePayment: payment.slice(0, 3) });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [deck[0]]);
        acceptConfirmation(game);
        const targets = { "target-1": [p.card(woodlandSquirrels, { zone: "field" }).objectId] };
        const before = game.state;
        expect(() =>
          answerDecision(game, "announce-effect-activation", {
            targets,
            reservePayment: payment.slice(3, 6),
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "announce-effect-activation", {
          targets,
          reservePayment: payment.slice(3),
        });
        answerDecision(game, "resolve-effect-choice", deck.slice(1, 5));
        passEffectsStack(game);
        expect(game.state.objects[deck[0]!]!.zone).toBe("graveyard");
        expect(p.zone("memory")).toHaveLength(7);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
      });
    for (const origin of source === tributeSinger
      ? (["main-deck", "memory"] as const)
      : (["main-deck"] as const)) {
      for (const activate of [false, true]) {
        it(`${actor}: ${source.slug} bottoms all unactivated looked cards, origin=${origin}, activation=${activate}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const target = source === berthaSpryHowitzer ? takeAim : empoweringHarmony;
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion: spiritOfWind,
              lineage: [dianaAetherDilettante, dianaJudgmentsArrow],
              preserveMainDeckOrder: true,
              zones: {
                hand: [source, idleThoughts, idleThoughts, idleThoughts],
                memory: origin === "memory" ? [target] : [],
                "main-deck": [
                  origin === "main-deck" ? target : woodlandSquirrels,
                  source === tributeSinger ? rollingChorus : mobVantage,
                  source === tributeSinger ? takeAim : empoweringHarmony,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  target,
                  woodlandSquirrels,
                ],
              },
            },
            playerTwo: { id: other, champion: spiritOfWind },
          });
          const deck = game
            .player(actor)
            .zone("main-deck")
            .map((c) => c.objectId);
          game.player(actor).activate(source, {
            reservePayment: game
              .player(actor)
              .cards(idleThoughts, { zone: "hand" })
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(game);
          const inspected =
            source === tributeSinger
              ? [
                  origin === "memory" ? "Woodland Squirrels" : "Empowering Harmony",
                  "Rolling Chorus",
                  "Take Aim",
                  "Woodland Squirrels",
                  "Woodland Squirrels",
                ]
              : [
                  "Take Aim",
                  "Mob Vantage",
                  "Empowering Harmony",
                  "Woodland Squirrels",
                  "Woodland Squirrels",
                ];
          if (source === tributeSinger) {
            for (const viewer of [actor, other]) {
              const log = projectGrandArchiveViewerLog(
                game.program,
                game.state,
                game.player(viewer).id,
              );
              expect(
                log
                  .filter((entry) => entry.key === "grand-archive.card.revealed")
                  .map((entry) => entry.values.cardName),
              ).toEqual(inspected);
            }
          } else expectPrivateLook(game, actor, other, inspected);
          expect(game.player(other).view().decision).toBeNull();
          const selected =
            origin === "memory"
              ? game.player(actor).card(target, { zone: origin }).objectId
              : deck[0]!;
          // A card of the right class above the cost limit or an advanced Melody,
          // a different class/subtype, and a valid sixth card are all ineligible.
          const beforeSelection = game.state;
          for (const invalid of [[deck[1]], [deck[2]], [deck[5]], [selected, selected]]) {
            expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
            expect(game.state).toEqual(beforeSelection);
          }
          answerDecision(game, "resolve-effect-choice", [selected]);
          acceptConfirmation(game);
          game = restore(game);
          const pending = game.state.decision;
          if (pending?.kind !== "announce-effect-activation")
            throw new Error("Missing activation decision");
          const preview = previewGrandArchiveEffectActivation(game.program, game.state, {
            decisionId: pending.id,
            playerId: game.player(actor).id,
            expectedStateVersion: game.state.stateVersion,
            activate: true,
            draft:
              source === berthaSpryHowitzer
                ? { targets: { "target-1": [game.player(actor).card(spiritOfWind).objectId] } }
                : {},
          });
          expect(preview.status, JSON.stringify(preview)).toBe("ready");
          const visibleToOpponent = () => {
            const hidden = game
              .player(other)
              .view()
              .players.find((seat) => seat.id === actor)!.zones["main-deck"];
            if (hidden.visibility !== "hidden") throw new Error("Expected hidden deck");
            return hidden.revealedObjects.map((card) => card.id);
          };
          // Tribute Singer reveals the five cards until resolution. Bertha only looks at them.
          expect(visibleToOpponent()).toEqual(source === tributeSinger ? deck.slice(0, 5) : []);
          if (!activate && source === berthaSpryHowitzer) {
            const before = game.state;
            expect(() => answerDecision(game, "announce-effect-activation", {})).toThrow();
            expect(game.state).toEqual(before);
          }
          answerDecision(
            game,
            "announce-effect-activation",
            activate
              ? source === berthaSpryHowitzer
                ? { targets: { "target-1": [game.player(actor).card(spiritOfWind).objectId] } }
                : {}
              : false,
          );
          const bottom = deck.slice(activate && origin === "main-deck" ? 1 : 0, 5).reverse();
          expect(game.state.decision).toMatchObject({
            kind: "resolve-effect-choice",
            selection: { ordered: true },
          });
          answerDecision(game, "resolve-effect-choice", bottom);
          passEffectsStack(game);
          expect(game.state.decision).toBeNull();
          expect(visibleToOpponent()).toEqual([]);
          expect(
            game
              .player(actor)
              .zone("main-deck")
              .map((c) => c.objectId),
          ).toEqual([...deck.slice(5), ...bottom]);
          expect(game.state.objects[selected]!.zone).toBe(activate ? "graveyard" : origin);
          expect(game.player(actor).zone("memory")).toHaveLength(
            3 + (origin === "memory" && !activate ? 1 : 0),
          );
        });
      }
    }
  }
}
function reachOpponentsEnd(game: GrandArchiveTestEngine, actor: string, other: string) {
  for (let n = 0; n < 40; n++) {
    const wait = game.waitState();
    if (
      game.state.turn.phase === "end" &&
      game.state.turn.playerId === other &&
      wait.kind === "opportunity" &&
      wait.playerId === actor
    )
      return;
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
  throw new Error("Missing opponent end phase");
}

export function proveSlimeCallingRemainder() {
  for (const actor of ["p1", "p2"]) {
    it(`${actor}: a non-Tamer gets no Slime Calling inspection`, () => {
      const other = actor === "p1" ? "p2" : "p1";
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: {
          id: actor,
          champion: spiritOfWind,
          lineage: [dianaAetherDilettante],
          preserveMainDeckOrder: true,
          zones: {
            hand: [slimeCalling, idleThoughts, idleThoughts],
            "main-deck": [limitlessSlime, limitlessSlime, woodlandSquirrels, woodlandSquirrels],
          },
        },
        playerTwo: { id: other, champion: spiritOfWind },
      });
      const p = game.player(actor);
      const deck = p.zone("main-deck").map((c) => c.objectId);
      reachOpponentsEnd(game, actor, other);
      p.activate(slimeCalling, {
        reservePayment: p
          .cards(idleThoughts, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(p.cards(slimeCalling, { zone: "graveyard" })).toHaveLength(1);
      expect(p.zone("main-deck").map((c) => c.objectId)).toEqual(deck);
    });
    for (const activated of [
      [false, true],
      [true, false],
      [false, false],
      [true, true],
    ]) {
      it(`${actor}: Slime Calling bottoms the actual remainder after activations ${activated.join(",")}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        const shortfall = activated[0] && !activated[1];
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: "playerTwo",
          playerOne: {
            id: actor,
            champion: spiritOfWind,
            lineage: [silvieWildsWhisperer],
            preserveMainDeckOrder: true,
            zones: {
              hand: [
                slimeCalling,
                ...Array.from({ length: shortfall ? 4 : 6 }, () => idleThoughts),
              ],
              "main-deck": [
                limitlessSlime,
                limitlessSlime,
                slimeCalling,
                woodlandSquirrels,
                limitlessSlime,
                woodlandSquirrels,
                woodlandSquirrels,
              ],
            },
          },
          playerTwo: { id: other, champion: spiritOfWind },
        });
        reachOpponentsEnd(game, actor, other);
        const deck = game
          .player(actor)
          .zone("main-deck")
          .map((c) => c.objectId);
        game.player(actor).activate(game.player(actor).card(slimeCalling, { zone: "hand" }), {
          reservePayment: game
            .player(actor)
            .cards(idleThoughts, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        expectPrivateLook(game, actor, other, [
          "Limitless Slime",
          "Limitless Slime",
          "Slime Calling",
          "Woodland Squirrels",
        ]);
        const beforeSelection = game.state;
        // Slime action, non-Slime ally, fifth card, duplicated card, over-selection.
        for (const invalid of [
          [deck[2]],
          [deck[3]],
          [deck[4]],
          [deck[0], deck[0]],
          deck.slice(0, 3),
        ]) {
          expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
          expect(game.state).toEqual(beforeSelection);
        }
        answerDecision(game, "resolve-effect-choice", deck.slice(0, 2));
        for (let i = 0; i < 2; i++) {
          acceptConfirmation(game);
          game = restore(game);
          if (shortfall && i === 1) {
            const before = game.state;
            expect(() => answerDecision(game, "announce-effect-activation", {})).toThrow();
            expect(game.state).toEqual(before);
          }
          answerDecision(
            game,
            "announce-effect-activation",
            activated[i]
              ? {
                  reservePayment: game
                    .player(actor)
                    .cards(idleThoughts, { zone: "hand" })
                    .slice(0, 2)
                    .map((c) => ({ kind: "card", cardId: c.objectId })),
                }
              : false,
          );
        }
        const bottom = deck
          .slice(0, 4)
          .filter((_, i) => i >= 2 || !activated[i])
          .reverse();
        answerDecision(game, "resolve-effect-choice", bottom);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(
          game
            .player(actor)
            .zone("main-deck")
            .map((c) => c.objectId),
        ).toEqual([...deck.slice(4), ...bottom]);
        for (let i = 0; i < 2; i++)
          expect(game.state.objects[deck[i]!]!.zone).toBe(activated[i] ? "field" : "main-deck");
        expect(game.player(actor).zone("memory")).toHaveLength(
          2 + activated.filter(Boolean).length * 2,
        );
      });
    }
  }
}
