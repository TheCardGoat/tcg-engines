import type { GrandArchiveTestCardDefinition as Card } from "@tcg/grand-archive-engine/testing";
import { expect } from "vitest";
import { cardScenario, copies } from "./card-scenario.ts";
import { maledictumVitae } from "../cards/SP4/actions/maledictum-vitae.ts";
import { passEffectsStack } from "./decisions.ts";

/** Put player one's actual Curse cards under either champion through normal activation. */
export function curseScenario(
  card: Card,
  options: NonNullable<Parameters<typeof cardScenario>[1]> & {
    friendly?: number;
    hostile?: number;
  } = {},
) {
  const { zones = {}, friendly = 0, hostile = 0, reserve = 0, ...rest } = options;
  const total = friendly + hostile;
  const scene = cardScenario(card, {
    reserve: reserve + 2 * total,
    ...rest,
    zones: { ...zones, hand: [...copies(total, maledictumVitae), ...(zones.hand ?? [])] },
  });
  const { p, q, game, object, pay } = scene;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  const curses = p.cards(maledictumVitae, { zone: "hand" }).slice(0, total);
  for (const [index, curse] of curses.entries()) {
    const target = index < friendly ? hero : foe;
    p.activate(curse, {
      targets: { "target-champion": [target.objectId] },
      reservePayment: pay(2),
    });
    passEffectsStack(game);
    expect(object(curse)).toMatchObject({ hostId: target.objectId, zone: "inner-lineage" });
  }
  return {
    ...scene,
    hero,
    foe,
    ownCurses: curses.slice(0, friendly),
    enemyCurses: curses.slice(friendly),
  };
}
