import type {
  AcAbility,
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcColor,
  AcContenderCard,
  AcNumberedKeyword,
} from "@tcg/alpha-clash-types";

/**
 * Alpha Clash-native authoring helpers. They fill in fixture defaults so card
 * definitions stay terse while remaining fully typed.
 */

export interface AcContenderInput {
  readonly otherFaceId?: AcContenderCard["otherFaceId"];
  readonly startingFaceId?: AcContenderCard["startingFaceId"];
  readonly symbols?: readonly string[];
  readonly id: string;
  readonly name: string;
  readonly colors: readonly AcColor[];
  readonly affiliation: AcContenderCard["affiliation"];
  readonly health: number;
  readonly attack: number;
  readonly defense: number;
  readonly abilities?: readonly AcAbility[];
  readonly text?: string;
  readonly planet?: string;
  readonly rarity?: AcContenderCard["rarity"];
}

export function contender(input: AcContenderInput): AcContenderCard {
  return { cardType: "contender", ...input };
}

export interface AcClashInput {
  readonly id: string;
  readonly name: string;
  readonly colors: readonly AcColor[];
  readonly affiliation: AcClashCard["affiliation"];
  readonly cost: AcClashCard["cost"];
  readonly attack: number;
  readonly defense: number;
  readonly keywords?: AcClashCard["keywords"];
  readonly keywordValues?: Partial<Record<AcNumberedKeyword, number>>;
  readonly counterTags?: AcClashCard["counterTags"];
  readonly abilities?: readonly AcAbility[];
  readonly characterName?: string;
  readonly planet?: string;
  readonly rarity?: AcClashCard["rarity"];
  readonly text?: string;
}

export function clashCard(input: AcClashInput): AcClashCard {
  return { cardType: "clash", ...input };
}

export interface AcClashgroundInput {
  readonly id: string;
  readonly name: string;
  readonly colors: readonly AcColor[];
  readonly cost: AcClashgroundCard["cost"];
  readonly abilities?: readonly AcAbility[];
  readonly locationName?: string;
  readonly planet?: string;
  readonly rarity?: AcClashgroundCard["rarity"];
  readonly text?: string;
}

export function clashground(input: AcClashgroundInput): AcClashgroundCard {
  return { cardType: "clashground", ...input };
}

/** Per-subtype accessory input, mirroring the AcAccessoryCard union (rules 304-310). */
export type AcAccessoryInput = Readonly<
  | ({ readonly subtype: "trap" } & Omit<
      Extract<AcAccessoryCard, { subtype: "trap" }>,
      "cardType" | "subtype"
    >)
  | ({ readonly subtype: "weapon" } & Omit<
      Extract<AcAccessoryCard, { subtype: "weapon" }>,
      "cardType" | "subtype"
    >)
  | ({ readonly subtype: "relic" } & Omit<
      Extract<AcAccessoryCard, { subtype: "relic" }>,
      "cardType" | "subtype"
    >)
  | ({ readonly subtype: "contender-weapon" } & Omit<
      Extract<AcAccessoryCard, { subtype: "contender-weapon" }>,
      "cardType" | "subtype"
    >)
>;

export function accessory(input: AcAccessoryInput): AcAccessoryCard {
  switch (input.subtype) {
    case "trap":
      return { ...input, cardType: "accessory" };
    case "weapon":
      return { ...input, cardType: "accessory" };
    case "relic":
      return { ...input, cardType: "accessory" };
    case "contender-weapon":
      return { ...input, cardType: "accessory" };
  }
}

export interface AcActionInput {
  readonly id: string;
  readonly name: string;
  readonly colors: readonly AcColor[];
  readonly subtype: AcActionCard["subtype"];
  readonly cost: AcActionCard["cost"];
  readonly effects: AcActionCard["effects"];
  readonly counterTags?: AcActionCard["counterTags"];
  readonly rarity?: AcActionCard["rarity"];
  readonly text?: string;
}

export function action(input: AcActionInput): AcActionCard {
  return { cardType: "action", ...input };
}
