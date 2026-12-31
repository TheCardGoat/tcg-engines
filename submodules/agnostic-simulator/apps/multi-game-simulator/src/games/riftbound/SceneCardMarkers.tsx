import { useMemo, useEffect } from "react";
import { CanvasTexture, SRGBColorSpace, Vector3 } from "three";
import { useThree } from "@react-three/fiber";
import { markerArt, paintMarkerArt } from "./card-marker-art";
import type { TabletopMarker } from "./card-markers";

function tokenTexture(marker: TabletopMarker) {
  const canvas = document.createElement("canvas");
  const art = markerArt(marker);
  canvas.width = art.width * 2;
  canvas.height = art.height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.scale(2, 2);
  paintMarkerArt(ctx, art);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
/** Damage stays attached to the animated card. Status icons use the projected DOM dock. */
export function SceneCardMarkers({
  markers,
  placement,
}: {
  markers: TabletopMarker[];
  placement: { x: number; y: number; z: number; width: number };
}) {
  const { camera, size } = useThree();
  const left = new Vector3(placement.x - placement.width / 2, placement.y, placement.z).project(
    camera,
  );
  const right = new Vector3(placement.x + placement.width / 2, placement.y, placement.z).project(
    camera,
  );
  const pixels = Math.max(1, (Math.abs(right.x - left.x) * size.width) / 2);
  // The camera projection can be undefined before the first canvas measurement.
  const damageSize = Number.isFinite(pixels) ? Math.min(0.8, Math.max(0.4, 30 / pixels)) : 0.8;
  const texture = useMemo(() => {
    const damage = markers.find((marker) => marker.position === "center");
    return damage ? tokenTexture(damage) : undefined;
  }, [markers]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture ? (
    <mesh position={[0, 0, 0.03]}>
      <planeGeometry args={[damageSize, damageSize]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  ) : null;
}
