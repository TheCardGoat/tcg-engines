import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { stellarionShift } from "../../DTR/actions/stellarion-shift.ts";
import { describe, it, expect } from "vitest";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { razielArchangelOfLibra } from "./raziel-archangel-of-libra.ts";

/** @covers ozpG6bt7nC-a1 */
describe("Raziel, Archangel of Libra — Imbue keyword", () => {
  proveImbueKeyword({
    card: razielArchangelOfLibra,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
    donor: voltaicSphere,
  });
});

/** @covers ozpG6bt7nC-a2 */
for (const eligible of [2, 3])
  for (const reveal of [true, false])
    it(`banishes two before a glimpse and takes the chosen top two only when imbued, valid=${eligible}, reveal=${reveal}`, () => {
      const { game, p, object } = cardScenario(razielArchangelOfLibra, {
        randomSeed: 322,
        zones: {
          hand: [
            razielArchangelOfLibra,
            voltaicSphere,
            stellarionShift,
            eligible === 3 ? voltaicSphere : woodlandSquirrels,
          ],
          "main-deck": copies(6),
        },
      });
      const payment = p.zone("hand").slice(1),
        original = p.zone("main-deck");
      p.activate(razielArchangelOfLibra, {
        reservePayment: payment.map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        revealForImbue: reveal,
      });
      passEffectsStack(game);
      if (eligible === 3 && reveal) {
        expect(p.zone("banishment")).toHaveLength(2);
        expect(p.zone("memory")).toHaveLength(1);
        const deck = reorderGlimpse(game, p.id, 3);
        expect(game.state.decision?.kind).toBeUndefined();
        expect(p.zone("main-deck")).toEqual(deck.slice(2));
        for (const c of deck.slice(0, 2)) expect(object(c).zone).toBe("memory");
        expect(payment.filter((c) => object(c).zone === "banishment")).toHaveLength(2);
      } else {
        expect(p.zone("banishment")).toHaveLength(0);
        expect(p.zone("main-deck")).toEqual(original);
      }
      expect(game.state.decision).toBeNull();
      expect(p.zone("memory")).toHaveLength(3);
    });

for (const short of [true, false])
  it(`requires two actual banishments and moves the available top cards, short deck=${short}`, () => {
    const empty = entryConditionResponse("empty-memory", {
      kind: "move",
      subject: { kind: "each", collection: { zones: ["memory"], player: "controller" } },
      from: "memory",
      destination: { zone: "graveyard" },
    });
    const { game, p, object } = cardScenario(razielArchangelOfLibra, {
      zones: {
        hand: [razielArchangelOfLibra, empty, ...copies(3, voltaicSphere)],
        "main-deck": copies(short ? 1 : 6),
      },
    });
    const deck = p.zone("main-deck");
    p.activate(razielArchangelOfLibra, {
      reservePayment: p
        .cards(voltaicSphere)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      revealForImbue: true,
    });
    p.pass();
    game.player("player-two").pass();
    expect(object(p.card(razielArchangelOfLibra)).zone).toBe("field");
    if (!short) p.activate(empty);
    passEffectsStack(game);
    if (short) {
      expect(p.zone("banishment")).toHaveLength(2);
      reorderGlimpse(game, p.id, 3);
      expect(object(deck[0]!).zone).toBe("memory");
      expect(p.zone("memory")).toHaveLength(2);
    } else {
      expect(p.zone("banishment")).toHaveLength(0);
      expect(p.zone("memory")).toHaveLength(0);
      expect(p.zone("main-deck")).toEqual(deck);
    }
    expect(game.state.decision).toBeNull();
  });
