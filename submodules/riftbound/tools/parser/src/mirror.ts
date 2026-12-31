import type { PopulatedRiftboundCatalog, RiftboundPrinting } from "@tcg/riftbound-types";
import { z } from "zod";

export function mirroredFiles(raw: unknown) {
  const { assets } = z
    .object({
      assets: z
        .array(
          z.object({
            file: z.string().min(1),
            sha256: z.string().regex(/^[a-f0-9]{64}$/),
            bytes: z.number().int().positive(),
          }),
        )
        .min(1),
    })
    .parse(raw);
  const files = new Set(assets.map((asset) => asset.file));
  if (files.size !== assets.length) throw new Error("Duplicate Riftbound mirror key");
  return files;
}

function filename(printing: RiftboundPrinting) {
  const url = new URL(printing.imageUrl);
  const file = url.pathname.split("/").pop();
  if (
    !file ||
    !/^https:\/\/cmsassets\.rgpub\.io\/sanity\/images\/dsfx7636\/game_data_live\/[a-f0-9]{40}-[1-9]\d*x[1-9]\d*\.(png|webp|jpg)$/.test(
      url.origin + url.pathname,
    )
  ) {
    throw new Error("Unrecognized Riftbound face for " + printing.id);
  }
  return file;
}

/** A change of publisher image hash must not switch the CDN URL before
 * the verified mirror contains the replacement. Match the exact printing. */
export function reconcileGallery(
  current: PopulatedRiftboundCatalog,
  previous: PopulatedRiftboundCatalog,
  files?: ReadonlySet<string>,
): PopulatedRiftboundCatalog {
  if (
    current.provenance.locale !== previous.provenance.locale ||
    current.provenance.source !== previous.provenance.source
  ) {
    throw new Error("Review the source or locale change before replacing the bundled catalog");
  }
  const prior = new Map(
    previous.cards.flatMap((card) =>
      card.printings.map((p) => [p.id, { printing: p, canonicalId: card.canonicalId }] as const),
    ),
  );
  const cards = current.cards.map((card) => ({
    ...card,
    printings: card.printings.map((printing) => {
      const entry = prior.get(printing.id);
      if (
        entry &&
        (entry.canonicalId !== card.canonicalId ||
          entry.printing.upstreamPrintingId !== printing.upstreamPrintingId ||
          entry.printing.collectorNumber !== printing.collectorNumber ||
          entry.printing.setCode !== printing.setCode)
      ) {
        throw new Error("Review changed printing identity " + printing.id);
      }
      prior.delete(printing.id);
      const old = entry?.printing;
      if (!files) {
        if (old?.imageUrl === printing.imageUrl) return printing;
        if (old?.pendingFace?.imageUrl !== printing.imageUrl) {
          throw new Error(
            "Pass --asset-manifest to review changed Riftbound faces including " + printing.id,
          );
        }
      } else {
        if (files.has(filename(printing))) return printing;
        if (!old || !files.has(filename(old))) {
          throw new Error("No verified face for printing " + printing.id);
        }
      }
      return {
        ...printing,
        artId: old.artId,
        imageUrl: old.imageUrl,
        imageDimensions: old.imageDimensions,
        pendingFace: {
          artId: printing.artId,
          imageUrl: printing.imageUrl,
          imageDimensions: printing.imageDimensions,
        },
      };
    }),
  }));
  if (prior.size)
    throw new Error("Refusing to remove Riftbound printings: " + [...prior.keys()].join(", "));
  const provenance =
    current.provenance.sha256 === previous.provenance.sha256
      ? { ...current.provenance, fetchedAt: previous.provenance.fetchedAt }
      : current.provenance;
  return { ...current, provenance, cards };
}
