import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Cloth Armor */
export const card: CanonicalCardDefinition = {
  id: "sfd-064-221",
  printings: ["sfd-064-221"],
  behavior: { ...equipment("mind", true), attachment: { keywords: { shield: 2 } } },
};
