import { useId, useMemo, useState } from "react";

import type { SimulatorEntity } from "@tcg/simulator-contract";
import { FabCardFace } from "./FabCardPreview";

/**
 * Ordered image ladder for FAB card art. Printing-keyed CDN URLs can 404 until
 * the ops asset sync (or for an individual missing printing), so surfaces may
 * supply board, printed, and upstream source candidates before their terminal
 * placeholder.
 *
 * Feed it the resolved chosen URL and matching fallback URLs from
 * `resolveFabCardArt`; spread the returned handlers onto the image component.
 */
export function useFabCardArtFallback({
  src,
  defaultSrc,
  fallbackSrcs = [],
}: {
  readonly src?: string;
  readonly defaultSrc?: string;
  readonly fallbackSrcs?: readonly (string | undefined)[];
}): {
  readonly src: string | undefined;
  readonly onImageError?: () => void;
} {
  const candidates = useMemo(
    () => [
      ...new Set([src, defaultSrc, ...fallbackSrcs].filter((url): url is string => Boolean(url))),
    ],
    [defaultSrc, fallbackSrcs, src],
  );
  const candidateKey = candidates.join("\u0000");
  const [failure, setFailure] = useState({ candidateKey, count: 0 });
  const index = failure.candidateKey === candidateKey ? failure.count : 0;
  const candidate = candidates[index];
  return {
    src: candidate,
    onImageError: candidate ? () => setFailure({ candidateKey, count: index + 1 }) : undefined,
  };
}

/** A public source may only have a disclosed name and thumbnail in the action projection. */
export function FabCardArtLadderImage({
  entity,
  title,
  src,
  defaultSrc,
  fallbackSrcs,
  variant,
  className,
  loading,
}: {
  readonly entity?: SimulatorEntity;
  readonly title: string;
  readonly src?: string;
  readonly defaultSrc?: string;
  readonly fallbackSrcs?: readonly (string | undefined)[];
  readonly variant: "no-text" | "printed-fallback";
  readonly className?: string;
  readonly loading?: "eager" | "lazy";
}) {
  const id = useId();
  const ladder = useFabCardArtFallback({ src, defaultSrc, fallbackSrcs });
  const source: SimulatorEntity = entity ?? {
    id,
    title,
    ownerId: "",
    subtitle: "",
    kind: "card",
    face: "public",
    states: [],
    stats: [],
    traits: [],
  };
  return (
    <div className={className} data-fab-thumbnail="" data-art-variant={variant}>
      <FabCardFace
        embedded
        density="mini"
        imageLoading={loading}
        fill
        fullImageFit="cover"
        entity={{
          ...source,
          imageUrl: ladder.src,
        }}
        onImageError={ladder.onImageError}
      />
    </div>
  );
}
