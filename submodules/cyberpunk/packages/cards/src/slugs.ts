// These official catalog cards have no authored simulator definition yet.
export const CYBERPUNK_CATALOG_ONLY_SLUGS: ReadonlySet<string> = new Set([
  "dorio-gunnarsdottir-cold-steel",
  "gloria-martinez-on-the-clock",
  "lucyna-kushinada-arasaka-prodigy",
  "rebecca-guns-and-giggles",
  "wired-reaver",
  "zhuo-maine-s-answer",
]);

/**
 * Legacy catalog slugs that embedded accent-mangling artifacts (a combining
 * mark turned into a stray hyphen by an upstream slugifier, e.g. "Gilded
 * Matón" → `gilded-mato-n`). Catalog slugs are accent-folded since the
 * scraper converged on the canonical slugify, so these map onto the folded
 * canonical slug. Kept as lookup aliases so deck rows, URLs, and snapshots
 * stored under the legacy slugs keep resolving.
 */
export const legacyAccentMangledSlugAliases: Readonly<Record<string, string>> = {
  "gilded-mato-n": "gilded-maton",
  "el-sombrero-n-la-venganza-lenta": "el-sombreron-la-venganza-lenta",
  "judy-a-lvarez-braindance-maestro": "judy-alvarez-braindance-maestro",
  "judy-a-lvarez-nothing-to-doubt": "judy-alvarez-nothing-to-doubt",
  "les-e-le-mens": "les-elemens",
  "muamar-reyes-el-capita-n": "muamar-reyes-el-capitan",
};
