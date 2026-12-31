import { describe, it, expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { theLookingGlass } from "./cards/DTR/items/the-looking-glass.ts";
import { shuffleGrandArchiveObjects } from "@tcg/grand-archive-engine/runtime";
import {
  spiritOfTrials,
  blightheartedSojourn,
  spiritOfDissonantWater,
  spiritOfDissonantFire,
  spiritOfDissonantWind,
} from "./testing/review-set.ts";

function restore(game: GrandArchiveTestEngine) {
  const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(game.program, snapshot),
  );
}
describe("Spirit Dissonance", () => {
  for (const [first, second] of [
    [spiritOfDissonantFire, spiritOfDissonantWind],
    [spiritOfFire, spiritOfDissonantWater],
    [spiritOfDissonantFire, spiritOfFire],
  ] as const) {
    it(`triggers once with ${first.slug} and ${second.slug}, collecting private choices before either card moves`, () => {
      const setup = (id: string, spirit: typeof first, main: typeof fireball) => ({
        id,
        name: id,
        startingChampionDefinitionId: spirit.canonicalId,
        materialDeck: [{ definitionId: spirit.canonicalId, count: 1 }],
        mainDeck: [{ definitionId: main.canonicalId, count: 30 }],
      });
      const game = GrandArchiveTestEngine.start(
        [first, second, fireball, woodlandSquirrels],
        {
          mode: "standard",
          players: [setup("p1", first, fireball), setup("p2", second, woodlandSquirrels)],
          firstPlayerId: "p1",
          randomSeed: 28,
        },
        { validateDeckConstruction: false },
      );
      const p = game.player("p1"),
        q = game.player("p2");
      p.execute({ move: "complete-pregame-actions" });
      q.execute({ move: "complete-pregame-actions" });
      expect(game.state.status).toBe("playing");
      expect(game.state.turn.phase).toBe("main");
      expect(game.state.stack).toHaveLength(1);
      const fromMemory = first === spiritOfDissonantFire;
      if (fromMemory) {
        const cards = p.cards(fireball, { zone: "hand" });
        expect(cards).toHaveLength(7);
        p.activate(cards[0]!, {
          targets: { "target-1": [q.card(second).objectId] },
          reservePayment: cards.slice(1, 5).map((c) => ({ kind: "card", cardId: c.objectId })),
        });
      }
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
      const a = p.zone(fromMemory ? "memory" : "hand")[0]!.objectId;
      const b = q.zone("hand")[0]!.objectId;
      expect(() => answerDecision(game, "resolve-effect-choice", [b])).toThrow();
      answerDecision(game, "resolve-effect-choice", [a]);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      expect(game.state.objects[a]?.zone).toBe(fromMemory ? "memory" : "hand");
      expect(JSON.stringify(game.view(q.id).decision)).not.toContain(`"${a}"`);
      const branch = restore(game);
      for (const g of [game, branch]) {
        answerDecision(g, "resolve-effect-choice", [b]);
        passEffectsStack(g);
        expect(g.player("p1").zone("main-deck").at(-1)?.objectId).toBe(a);
        expect(g.player("p2").zone("main-deck").at(-1)?.objectId).toBe(b);
        advanceToMain(g, "p2", g.state.turn.number);
        expect(
          g.state.eventHistory.filter(
            (e) =>
              e.type === "pending-trigger-added" &&
              e.trigger.ability.keyword?.name === "spirit-dissonance",
          ),
        ).toHaveLength(1);
        expect(g.state.decision).toBeNull();
      }
    });
  }
});

describe("Spirit of Trials before the shuffle", () => {
  function fixture(secondSpirit: boolean) {
    const setup = (id: string) => ({
      id,
      name: id,
      startingChampionDefinitionId: spiritOfTrials.canonicalId,
      materialDeck: [spiritOfTrials, theLookingGlass, ...(secondSpirit ? [spiritOfFire] : [])].map(
        (c) => ({ definitionId: c.canonicalId, count: 1 }),
      ),
      mainDeck: [
        { definitionId: woodlandSquirrels.canonicalId, count: 29 },
        { definitionId: blightheartedSojourn.canonicalId, count: 1 },
      ],
    });
    return GrandArchiveTestEngine.start(
      [spiritOfTrials, blightheartedSojourn, woodlandSquirrels, theLookingGlass, spiritOfFire],
      {
        mode: "standard",
        players: [setup("p2"), setup("p1")],
        firstPlayerId: "p1",
        randomSeed: 105,
      },
      { validateDeckConstruction: false },
    );
  }
  for (const secondSpirit of [true, false]) {
    for (const accept of secondSpirit ? [false] : [true, false]) {
      it(`runs the main-deck action before shuffle and material actions after it (second Spirit=${secondSpirit}, accept=${accept})`, () => {
        const game = fixture(secondSpirit);
        const p = game.player("p1"),
          q = game.player("p2");
        const trial = p.card(blightheartedSojourn, { zone: "main-deck" }).objectId;
        const foreign = q.card(blightheartedSojourn, { zone: "main-deck" }).objectId;
        const glass = p.card(theLookingGlass, { zone: "material-deck" }).objectId;
        const champion = p.card(spiritOfTrials, { zone: "material-deck" }).objectId;
        const filler = p.cards(woodlandSquirrels, { zone: "main-deck" })[0]!.objectId;
        const expected = shuffleGrandArchiveObjects(
          game.state.zones[p.id]["main-deck"].filter((id) => !accept || id !== trial),
          game.state.random,
        );
        const qExpected = shuffleGrandArchiveObjects(
          game.state.zones[q.id]["main-deck"].filter((id) => !accept || id !== foreign),
          expected.random,
        );
        expect(game.state.random.cursor).toBe(0);
        expect(game.view(q.id)).toMatchObject({
          pregameStage: "pre-shuffle",
          pregamePlayerId: p.id,
          opportunityHolderId: null,
        });
        expect(game.waitState()).toEqual({ kind: "pregame-action", playerId: p.id });
        expect(JSON.stringify(game.view(q.id))).not.toContain(blightheartedSojourn.canonicalId);
        expect(q.legalCommands().some((c) => c.command.move === "start-pregame-card")).toBe(false);
        expect(
          p
            .legalCommands()
            .flatMap((c) => (c.command.move === "start-pregame-card" ? [c.command.cardId] : [])),
        ).toEqual(secondSpirit ? [] : [trial]);
        const initial = game.state;
        for (const cardId of [foreign, filler, glass, ...(secondSpirit ? [trial] : [])]) {
          expect(p.tryExecute({ move: "start-pregame-card", cardId }).ok).toBe(false);
          expect(game.state).toEqual(initial);
        }
        if (accept) p.execute({ move: "start-pregame-card", cardId: trial });
        else p.execute({ move: "complete-pregame-actions" });
        expect(
          game.state.eventHistory.filter(
            (e) => e.type === "card-revealed" && e.objectId === champion,
          ),
        ).toHaveLength(accept ? 1 : 0);
        expect(p.zone("field").map((c) => c.objectId)).toEqual(accept ? [trial] : []);
        expect(game.state.random.cursor).toBe(0);
        expect(game.state.players[p.id].startingDeckDefinitionIds["main-deck"]).toHaveLength(30);
        expect(game.state.objects[champion]?.zone).toBe("material-deck");
        expect(p.tryExecute({ move: "start-pregame-card", cardId: trial }).ok).toBe(false);
        const branch = restore(game);
        for (const g of [game, branch]) {
          const first = g.player(p.id),
            second = g.player(q.id);
          if (accept) second.execute({ move: "start-pregame-card", cardId: foreign });
          else second.execute({ move: "complete-pregame-actions" });
          expect(g.state.pregame).toMatchObject({ stage: "player-actions", currentPlayerIndex: 0 });
          expect(g.state.random).toEqual(qExpected.random);
          expect(g.state.zones[p.id]["main-deck"]).toEqual(expected.value);
          expect(g.state.zones[q.id]["main-deck"]).toEqual(qExpected.value);
          expect(g.state.eventHistory.filter((e) => e.type === "zone-reordered")).toHaveLength(2);
          expect(g.view(p.id).players.find((v) => v.id === q.id)?.zones["main-deck"]).toMatchObject(
            { visibility: "hidden", revealedObjects: [] },
          );
          expect(first.tryExecute({ move: "start-pregame-card", cardId: trial }).ok).toBe(false);
          first.execute({ move: "start-pregame-card", cardId: glass });
          expect(g.state.objects[glass]?.zone).toBe("field");
          expect(g.state.objects[champion]?.zone).toBe("material-deck");
          first.execute({ move: "complete-pregame-actions" });
          second.execute({ move: "complete-pregame-actions" });
          expect(g.state.pregame).toBeNull();
          expect(g.state.objects[champion]?.zone).toBe("field");
          expect(g.state.opportunity?.holderId).toBe(p.id);
          expect(g.state.zones[p.id].hand).toEqual(expected.value.slice(0, 6));
          expect(g.state.zones[q.id].hand).toEqual(qExpected.value.slice(0, 6));
          expect(g.state.players[p.id].startingDeckDefinitionIds["main-deck"]).toHaveLength(30);
        }
      });
    }
  }
});
