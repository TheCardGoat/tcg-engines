import { expect, it, vi } from "vitest";
import {
  arisannaAstralZenith,
  constellationsBlessing,
  seekersAetherwing,
  scryTheStars,
  stellarBloom,
  woodlandSquirrels,
  spiritOfWind,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  previewGrandArchiveStarcalling,
  listGrandArchiveStarcallingOrigins,
} from "./card-activation-preview.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import * as random from "../game/random.ts";

for (const actor of ["p1", "p2"] as const) {
  for (const handSize of [4, 30])
    for (const load of [false, true]) {
      it(`${actor} previews a Starcall from ${handSize} reserve sources, Aethercalling ${load}`, () => {
        if (arisannaAstralZenith.layout.kind !== "single-faced") throw new Error("Expected face");
        const champion = {
          ...arisannaAstralZenith,
          canonicalId: "starcallPreviewChampion",
          slug: "starcall-preview-champion",
          layout: {
            kind: "single-faced" as const,
            face: {
              ...arisannaAstralZenith.layout.face,
              id: "starcallPreviewChampion:face:default" as const,
              stats: { ...arisannaAstralZenith.layout.face.stats, level: 0 },
              abilities: [],
            },
          },
        };
        const owner = {
          champion,
          zones: {
            hand: [scryTheStars, ...Array.from({ length: handSize + 3 }, () => woodlandSquirrels)],
            field: [seekersAetherwing],
            "main-deck": [stellarBloom, constellationsBlessing, woodlandSquirrels],
          },
        };
        const opponent = { champion: spiritOfWind, zones: { hand: [woodlandSquirrels] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        p.activate(scryTheStars, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 3)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        expect(game.resolveStackUntilChoice()).toBe("decision");
        const decision = game.state.decision;
        if (decision?.kind !== "resolve-glimpse") throw new Error("Expected Glimpse");
        const source = p.card(stellarBloom, { zone: "main-deck" });
        const payment = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(-2)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const loads = load
          ? [
              {
                cardId: p.card(constellationsBlessing, { zone: "main-deck" }).objectId,
                weaponId: p.card(seekersAetherwing).objectId,
              },
            ]
          : [];
        const request = {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          decisionId: decision.id,
          cardId: source.objectId,
          bottom: decision.cardIds.filter(
            (id) => id !== source.objectId && !loads.some((l) => l.cardId === id),
          ),
          loads,
          draft: {},
        };
        expect(
          listGrandArchiveStarcallingOrigins(game.program, game.state, p.id).map(
            (origin) => origin.cardId,
          ),
        ).toContain(source.objectId);
        expect(listGrandArchiveStarcallingOrigins(game.program, game.state, q.id)).toEqual([]);
        const before = structuredClone(game.state);
        const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
        let ready;
        try {
          const initial = previewGrandArchiveStarcalling(game.program, game.state, request);
          expect(initial, JSON.stringify(initial)).toMatchObject({
            status: "incomplete",
            paymentSteps: expect.arrayContaining([
              expect.objectContaining({ kind: "reserve-payment", amount: 2 }),
            ]),
          });
          expect(
            previewGrandArchiveStarcalling(game.program, game.state, { ...request, playerId: q.id })
              .status,
          ).toBe("unavailable");
          expect(
            previewGrandArchiveStarcalling(game.program, game.state, {
              ...request,
              expectedStateVersion: before.stateVersion + 1,
            }).status,
          ).toBe("unavailable");
          expect(
            previewGrandArchiveStarcalling(game.program, game.state, {
              ...request,
              cardId: q.card(woodlandSquirrels).objectId,
            }).status,
          ).toBe("unavailable");
          expect(
            previewGrandArchiveStarcalling(game.program, game.state, { ...request, bottom: [] })
              .status,
          ).toBe("invalid");
          expect(
            previewGrandArchiveStarcalling(game.program, game.state, {
              ...request,
              loads: [{ cardId: source.objectId, weaponId: q.card(spiritOfWind).objectId }],
            }).status,
          ).toBe("invalid");
          expect(
            previewGrandArchiveStarcalling(game.program, game.state, {
              ...request,
              draft: { reservePayment: [payment[0]!, payment[0]!] },
            }).status,
          ).toBe("invalid");
          ready = previewGrandArchiveStarcalling(game.program, game.state, {
            ...request,
            draft: { reservePayment: payment },
          });
          expect(ready.status, JSON.stringify(ready)).toBe("ready");
          expect(JSON.stringify(ready)).not.toContain(q.card(woodlandSquirrels).objectId);
          expect(game.state).toEqual(before);
          expect(shuffle).not.toHaveBeenCalled();
        } finally {
          shuffle.mockRestore();
        }
        if (ready.status !== "ready") throw new Error("Expected ready");
        const restored = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(before))),
          ),
        );
        for (const branch of [game, restored]) {
          branch.player(actor).execute(ready.command);
          expect(branch.state.zones[p.id].memory).toEqual(
            expect.arrayContaining(payment.map((c) => c.cardId)),
          );
          expect(branch.state.objects[source.objectId]!.zone).toBe("effects-stack");
          for (const entry of loads)
            expect(branch.state.objects[entry.cardId]).toMatchObject({
              zone: "loaded",
              hostId: entry.weaponId,
            });
          const after = branch.state;
          expect(() => branch.player(actor).execute(ready.command)).toThrow();
          expect(branch.state).toEqual(after);
        }
        expect(serializeGrandArchiveMatchSnapshot(restored.state)).toEqual(
          serializeGrandArchiveMatchSnapshot(game.state),
        );
      });
    }
}
