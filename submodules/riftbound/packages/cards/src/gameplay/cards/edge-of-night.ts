import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, attach, equipment } from "../spiritforged-helpers.ts";

/** Edge of Night */
export const card: CanonicalCardDefinition = {
  id: "sfd-139-221",
  printings: ["sfd-139-221"],
  // "Here" in the erratum is reminder text for the Hidden play restriction.
  behavior: {
    ...equipment("chaos"),
    keywords: { hidden: 1 },
    triggers: [
      { event: "play", subject: { fromHidden: true }, targets: [friendly], effects: [attach] },
    ],
  },
};
