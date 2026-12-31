import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { format } from "vite-plus/fmt";
import { domains, type GameplayCard } from "@tcg/riftbound-types";
import { normalizeRiftboundCatalog } from "./index.ts";

export const gameplaySets = ["OGN", "OGS", "SFD", "UNL", "VEN", "RAD"] as const;
/** Gallery accessories are not game objects. Never exclude unknown malformed cards. */
const accessories = [
  { id: "unl-t04", name: "Buff", reason: "Buff reminder, not a card" },
  { id: "unl-t08", name: "XP Tracker", reason: "XP tracking accessory, not a card" },
] as const;

/** Select complete sets without relaxing the full catalog's completeness checks. */
export function gameplayReferenceFromSnapshot(raw: unknown) {
  const snapshot = z
    .object({
      schemaVersion: z.literal(1),
      source: z.literal("riot-card-gallery"),
      sourceUrl: z.string(),
      locale: z.string(),
      fetchedAt: z.string(),
      sha256: z.string(),
      payload: z.unknown(),
    })
    .parse(raw);
  const digest = createHash("sha256").update(JSON.stringify(snapshot.payload)).digest("hex");
  if (digest !== snapshot.sha256) throw new Error("Snapshot checksum mismatch");
  const payload = z
    .object({
      sets: z.array(z.object({ id: z.string() }).passthrough()),
      cards: z.array(
        z
          .object({
            set: z.object({ value: z.object({ id: z.string() }).passthrough() }).passthrough(),
          })
          .passthrough(),
      ),
    })
    .parse(snapshot.payload);
  const selected = new Set<string>(gameplaySets);
  for (const id of selected) {
    if (!payload.sets.some((set) => set.id === id))
      throw new Error(`Snapshot is missing required set ${id}`);
  }
  const excludedRecords: { id: string; name: string; reason: string }[] = [];
  const selectedCards = payload.cards.filter((card) => {
    if (!selected.has(card.set.value.id)) return false;
    const accessory = accessories.find((entry) => entry.id === card.id);
    if (!accessory) return true;
    // Fail if Riot repurposes an ID or supplies a playable type: review it again.
    z.object({
      name: z.literal(accessory.name),
      cardType: z
        .object({
          type: z.array(z.unknown()).length(0),
          superType: z.array(z.object({ id: z.literal("token") }).passthrough()).length(1),
        })
        .passthrough(),
    })
      .passthrough()
      .parse(card);
    const image = z.object({ accessibilityText: z.string().optional() }).parse(card.cardImage);
    if (
      /^Riftbound (Unit|Spell|Gear|Legend|Battlefield|Rune): /.test(image.accessibilityText ?? "")
    )
      throw new Error(`Accessory ${accessory.id} now declares a playable type; review required`);
    excludedRecords.push({ ...accessory });
    return false;
  });
  const catalog = normalizeRiftboundCatalog(
    {
      sets: payload.sets.filter((set) => selected.has(set.id)),
      cards: selectedCards,
      reportedTotal: selectedCards.length,
    },
    snapshot,
  );
  const cards: GameplayCard[] = catalog.cards.map((card) => {
    const kindSchema = z.enum(["unit", "gear", "spell", "rune", "legend", "battlefield"]);
    const kinds = card.cardType.split(" ").flatMap((value) => {
      const parsed = kindSchema.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    });
    const kind = kindSchema.parse(kinds[0]);
    const sourceDomains =
      kind === "rune" && card.cardType.includes("basic")
        ? [card.name.split(" ")[0].toLowerCase()]
        : card.domains;
    const cardDomains = sourceDomains
      .filter((domain) => domain !== "colorless")
      .map((domain) => z.enum(domains).parse(domain));
    return {
      id: card.canonicalId,
      name: card.subtitle ? `${card.name}, ${card.subtitle}` : card.name,
      kind,
      ...(kinds.length > 1 ? { kinds } : {}),
      domains: cardDomains,
      tags: card.tags,
      champion: card.cardType.includes("champion"),
      signature: card.cardType.includes("signature"),
      token: card.cardType.includes("token"),
      cost: { energy: card.energy ?? 0, power: card.power ?? 0, domains: cardDomains },
      ...(card.might === undefined ? {} : { might: card.might }),
      ...(card.mightBonus === undefined ? {} : { mightBonus: card.mightBonus }),
      rulesText: card.rulesTextPlain ?? "",
      ...(card.effectTextPlain ? { effectText: card.effectTextPlain } : {}),
      sourceUrl: snapshot.sourceUrl,
    };
  });
  return {
    provenance: { ...catalog.provenance, selectedSets: [...selected], excludedRecords },
    cards,
    subtitles: Object.fromEntries(
      catalog.cards
        .filter((card) => card.subtitle)
        .map((card) => [card.canonicalId, card.subtitle]),
    ),
  };
}
export async function generateGameplayReference(snapshotPath: string): Promise<void> {
  const raw: unknown = JSON.parse(await readFile(snapshotPath, "utf8"));
  const { provenance, cards, subtitles } = gameplayReferenceFromSnapshot(raw);
  const bundled = z
    .object({
      provenance: z.object({ sha256: z.string(), fetchedAt: z.string(), locale: z.string() }),
      sets: z.array(z.object({ id: z.string() })),
    })
    .parse(
      JSON.parse(
        await readFile(
          new URL("../../../packages/cards/src/generated/riftbound-catalog.json", import.meta.url),
          "utf8",
        ),
      ),
    );
  if (
    bundled.provenance.sha256 !== provenance.sha256 ||
    bundled.provenance.locale !== "en-US" ||
    provenance.locale !== "en-US"
  ) {
    throw new Error(
      "Generate and verify the bundled English catalog from this snapshot before updating gameplay",
    );
  }
  const unknown = bundled.sets.filter(
    (set) => !provenance.selectedSets.some((id) => id === set.id),
  );
  if (unknown.length)
    throw new Error(
      "Review unregistered gameplay sets: " + unknown.map((set) => set.id).join(", "),
    );
  provenance.fetchedAt = bundled.provenance.fetchedAt;
  const output = fileURLToPath(
    new URL("../../../packages/cards/src/gameplay/official.ts", import.meta.url),
  );
  const formatted = await format(
    output,
    `// Generated from Riot's official gallery; see tools/parser/src/gameplay-reference.ts.\nimport type { GameplayCard } from "@tcg/riftbound-types";\nexport const gameplayProvenance = ${JSON.stringify(provenance, null, 2)};\nexport const officialGameplayCards: readonly GameplayCard[] = ${JSON.stringify(cards, null, 2)};\n`,
  );
  if (formatted.errors.length) throw new Error("Unable to format gameplay reference");
  await writeFile(output, formatted.code);
  // Keep browser display metadata independent of executable card definitions.
  await writeFile(
    fileURLToPath(
      new URL(
        "../../../packages/cards/src/generated/riftbound-card-subtitles.json",
        import.meta.url,
      ),
    ),
    JSON.stringify(subtitles, null, 2) + "\n",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const input = process.argv.slice(2).find((argument) => argument !== "--");
  if (!input) throw new Error("Usage: gameplay-reference.ts <official-gallery-snapshot.json>");
  await generateGameplayReference(input);
}
