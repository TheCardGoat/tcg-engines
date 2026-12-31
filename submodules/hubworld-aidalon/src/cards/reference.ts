import type { CardDefinition } from "../types";

/** Registration data for a printing. Having a record does not enable its abilities. */
export interface RegistrationCard {
  id: string;
  name: string;
  subtitle?: string;
  type: CardDefinition["type"];
  affiliation: string;
  pips?: number;
  traits: string[];
  artists: string[];
  unique?: boolean;
  cost?: number;
  barrier?: number;
  scrap?: number;
  councilLimit?: number;
  shardLimit?: number;
  collectCards?: number;
  collectShards?: number;
  page: string;
  image: string;
  rulesSha256: string;
}
