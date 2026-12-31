import type { FleshAndBloodSetDefinition } from "@tcg/flesh-and-blood-types/catalog";
export interface CatalogIndex {
  sets: readonly FleshAndBloodSetDefinition[];
  ids: Set<string>;
  structured: Set<string>;
  physical: Set<string>;
  resolved: Map<string, string>;
  printing: Map<string, string>;
  slug: Map<string, string>;
  tokens: Set<string>;
  dependencies: Map<string, string>;
}
