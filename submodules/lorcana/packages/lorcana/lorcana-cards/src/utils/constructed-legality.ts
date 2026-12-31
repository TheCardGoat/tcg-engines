import { LORCANA_FORMATS, passesLorcanaSetRotation, type LorcanaFormat } from "@tcg/lorcana-types";
import type { CanonicalCard, CardPrintingMetadata, SetDefinition } from "../data";

type Card = Pick<CanonicalCard, "id" | "canonicalId">;
type Printing = Pick<CardPrintingMetadata, "gameCardId" | "set" | "setRotationState">;
type Group = { codes: string[]; states: string[]; ids: string[] };

function status(card: Card, group: Group, format: LorcanaFormat): "legal" | "banned" | "not_legal" {
  if (group.ids.some((id) => format.bannedCardIds?.includes(id))) return "banned";
  if (format.specialAllowedCardIds?.includes(card.id)) return "legal";
  return passesLorcanaSetRotation(format, group.codes, group.states) ? "legal" : "not_legal";
}

/**
 * CR 1.10.1.1, the 2026 rotation notice and the November 3 format update.
 * An eligible reprint qualifies the whole card. Apply each format's ban
 * independently. Use the same groups for generated exports and the live API.
 */
export function lorcanaConstructedLegalities(
  cards: Record<string, Card>,
  printings: Record<string, Printing>,
  sets: Record<string, Pick<SetDefinition, "code">>,
) {
  const groups = new Map<string, Group>();
  for (const [id, card] of Object.entries(cards)) {
    const printing = printings[id];
    if (!printing || printing.gameCardId !== card.id) throw new Error("Unmatched printing " + id);
    const code = sets[printing.set]?.code;
    if (!code) throw new Error("Unknown set for " + id);
    const group: Group = groups.get(card.canonicalId) ?? { codes: [], states: [], ids: [] };
    group.ids.push(card.id);
    group.codes.push(code);
    if (printing.setRotationState) group.states.push(printing.setRotationState);
    groups.set(card.canonicalId, group);
  }
  return Object.fromEntries(
    Object.entries(cards).map(([id, card]) => {
      const group = groups.get(card.canonicalId);
      if (!group) throw new Error("Unmatched card " + id);
      return [
        id,
        {
          core: status(card, group, LORCANA_FORMATS["core-constructed"]),
          infinity: status(card, group, LORCANA_FORMATS.infinity),
        },
      ];
    }),
  );
}
