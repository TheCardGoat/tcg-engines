import type { SimulatorEntity } from "@tcg/simulator-contract";

export type SimulatorEntityFace = "public" | "hidden";

/** Keep public tooltips and data attributes separate from filter keys such as zoneId. */
export function entityDataAttributes(entity: SimulatorEntity | null) {
  if (!entity?.dataAttributes || entity.face === "hidden") return undefined;
  return Object.fromEntries(
    Object.entries(entity.dataAttributes).filter(
      ([key, value]) =>
        (key.startsWith("data-") && value !== undefined) ||
        (key === "title" && typeof value === "string"),
    ),
  );
}

export function hiddenCardEntity(
  backImageUrl?: string,
  hiddenBackLayout?: SimulatorEntity["hiddenBackLayout"],
): SimulatorEntity {
  return {
    id: "hidden-card",
    title: "Hidden card",
    subtitle: "Private information",
    kind: "card",
    ownerId: "hidden",
    face: "hidden",
    states: [],
    backImageUrl,
    hiddenBackLayout,
    imageAspectRatio: hiddenBackLayout === "square" ? 1 : undefined,
    stats: [],
    traits: [],
  };
}

/**
 * Produce the only entity shape that card renderers may use.
 *
 * Hidden entities are deliberately stripped of every identity-bearing field,
 * including image URLs and custom data attributes. This is a security
 * boundary, not a visual convenience: callers may accidentally pass a fully
 * populated private entity, but hidden card components must never put that
 * information into the DOM, accessibility tree, or network request queue.
 */
export function projectSimulatorEntityForFace(
  entity: SimulatorEntity,
  face: SimulatorEntityFace = entity.face === "hidden" ? "hidden" : "public",
): SimulatorEntity {
  if (face === "public" && entity.face !== "hidden") {
    return { ...entity, face: "public" };
  }

  return hiddenCardEntity(entity.backImageUrl, entity.hiddenBackLayout);
}
