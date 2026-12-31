import type { RiftboundCardDefinition } from "@tcg/riftbound-types";
import { getLocale } from "../../paraglide/runtime.js";
import { m } from "../../i18n/messages";
import { resolveRiftboundCardText } from "@tcg/riftbound-cards";
import { riftboundTextureUrl } from "./card-art";
import { riftboundCardBack } from "./card-backs";
import { STANDARD_CARD_IMAGE_ASPECT_RATIO, type SimulatorEntity } from "@tcg/simulator-contract";
import type { RiftboundClientCardV1, RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";

import { cardMight } from "./card-might";

export function entityFor(
  card: RiftboundClientCardV1,
  state: RiftboundClientMatchStateV1,
  reveal = true,
  locale: string = getLocale(),
): SimulatorEntity {
  const definition = state.cardDefinitions[card.cardId];
  reveal = reveal && card.face === "up";
  const text = reveal
    ? resolveRiftboundCardText(card.cardId, locale, {
        name: definition?.name ?? "Unknown card",
        rulesTextPlain: definition?.rulesText,
        effectTextPlain: definition?.effectText,
      })
    : undefined;
  return {
    id: card.id,
    title: reveal ? (text?.name ?? "Unknown card") : m.hidden_card(),
    subtitle: reveal ? (definition?.cardType ?? "Riftbound") : "Private information",
    kind: "card",
    ownerId: card.ownerId,
    face: reveal && card.face === "up" ? "public" : "hidden",
    states: card.rotation === 90 ? ["rested"] : ["ready"],
    stats:
      reveal && card.face === "up"
        ? [
            ...(["energy", "power", "might"] as const).flatMap((key) =>
              definition?.[key] === undefined
                ? []
                : [{ label: key, value: String(definition[key]) }],
            ),
            ...Object.entries(card.counters)
              .filter(([label]) => !["might", "might_turn"].includes(label))
              .map(([label, value]) => ({
                label: label === "might" ? "might adjustment" : label,
                value: String(value),
              })),
            ...((cardMight(card, definition, state) ?? definition?.might) !== definition?.might
              ? [
                  {
                    label: "might adjustment",
                    value: String(
                      (cardMight(card, definition, state) ?? 0) - (definition?.might ?? 0),
                    ),
                  },
                ]
              : []),
          ]
        : [],
    details:
      reveal && card.face === "up"
        ? {
            rules: [
              ...(text?.rulesTextPlain && !card.attachedTo
                ? [{ id: "printed", kind: "text" as const, text: text.rulesTextPlain }]
                : []),
              ...(text?.effectTextPlain
                ? [
                    {
                      id: "attachment",
                      kind: "text" as const,
                      text: `${card.attachedTo ? "Attached effect" : "While attached"}: ${text.effectTextPlain}`,
                    },
                  ]
                : []),
            ],
          }
        : undefined,
    traits: reveal ? [...(definition?.domains ?? []), ...(definition?.tags ?? [])] : [],
    imageUrl: reveal && definition?.imageUrl ? riftboundTextureUrl(definition.imageUrl) : undefined,
    backImageUrl: riftboundCardBack(definition?.cardType, card.zone),
    imageAspectRatio:
      definition?.cardType.toLowerCase() === "battlefield"
        ? 1038 / 744
        : STANDARD_CARD_IMAGE_ASPECT_RATIO,
  };
}

/** A printed card already made public by a reveal, or authorized for the viewer's choice. */
export function riftboundPrintedEntity(
  card: RiftboundCardDefinition,
  id = card.canonicalId,
  ownerId = "",
): SimulatorEntity {
  return {
    id,
    ownerId,
    face: "public",
    kind: "card",
    title: card.name,
    subtitle: card.cardType,
    states: [],
    traits: [...card.domains, ...card.tags],
    stats: (["energy", "power", "might"] as const).flatMap((label) =>
      card[label] === undefined ? [] : [{ label, value: String(card[label]) }],
    ),
    imageUrl: card.printings[0]?.imageUrl,
    imageAspectRatio:
      card.orientation === "landscape" ? 1039 / 744 : STANDARD_CARD_IMAGE_ASPECT_RATIO,
    details: {
      rules: [card.rulesTextPlain, card.effectTextPlain].flatMap((text, i) =>
        text ? [{ id: String(i), kind: "text" as const, text }] : [],
      ),
    },
  };
}
