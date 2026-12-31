import type { ComponentProps } from "react";
import {
  identityPortraitAspect,
  identityPortraitCrop,
  identityCropAspect,
  type IdentityKind,
} from "./identity-portrait-crops";
import { RiftboundCardFace } from "./RiftboundCardFace";

/** Zoom the artwork window uniformly; inspection continues to use the full card. */
export function RiftboundIdentityPortrait({
  identityKind = "legend",
  ...props
}: ComponentProps<typeof RiftboundCardFace> & { identityKind?: IdentityKind }) {
  const sourceAspect = props.entity.imageAspectRatio ?? identityPortraitAspect;
  const cropAspect = identityCropAspect(identityKind, sourceAspect);
  const crop = identityPortraitCrop(identityKind);
  const aspect = 4 / 3;
  const width = crop.width * Math.min(1, aspect / cropAspect);
  const height = crop.height * Math.min(1, cropAspect / aspect);
  const x = crop.x + (crop.width - width) / 2;
  return (
    <div className="riftbound-identity-portrait" style={{ aspectRatio: aspect }}>
      <div
        style={{
          position: "absolute",
          width: `${100 / width}%`,
          left: `${(-x / width) * 100}%`,
          top: `${(-crop.y / height) * 100}%`,
        }}
      >
        <RiftboundCardFace {...props} />
      </div>
    </div>
  );
}
