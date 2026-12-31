import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { Placement } from "./RiftboundArena";
import { boardArtworkCrop, boardArtworkFooter, boardGearTitleCrop } from "./board-card-artwork";

/** Dimensions in units of the unturned card's width, matching its mesh and DOM face. */
function titleStrip(p: Placement, pixelScale: number) {
  const sideways = p.card.rotation % 180 === 90;
  const boardWidth = sideways ? 1 / p.aspect : 1;
  const boardHeight = sideways ? 1 : 1 / p.aspect;
  const crop = boardArtworkCrop(p.entity.imageUrl, p.card.token);
  const footer = boardArtworkFooter(p.entity.imageUrl);
  // Leave the actual foil edge visible below the strip and the printed frame on both sides.
  const rim = boardHeight * (sideways ? 0.066 : footer.height / (crop.height + footer.height));
  const reveal = p.attachmentStep / p.width;
  const height = Math.min(reveal - rim, 16 / (p.width * pixelScale));
  return {
    width: boardWidth * 0.87,
    height,
    center: boardHeight / 2 - rim - height / 2,
    bandY: crop.y + crop.height * 0.885,
  };
}

function paintStrip(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement | undefined,
  name: string,
  strip: ReturnType<typeof titleStrip>,
  url?: string,
) {
  canvas.width = 512;
  canvas.height = Math.max(1, Math.round((strip.height / strip.width) * canvas.width));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (image) {
    // Keep the scan's colored background, even for foils and multicolored gear.
    ctx.drawImage(
      image,
      image.naturalWidth * 0.065,
      image.naturalHeight * strip.bandY,
      image.naturalWidth * 0.87,
      2,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const title = boardGearTitleCrop(url);
    if (title) {
      const width = title.width * image.naturalWidth;
      const height = title.height * image.naturalHeight;
      const zoom = Math.min((canvas.width * 0.96) / width, canvas.height / height);
      const w = width * zoom,
        h = height * zoom;
      ctx.drawImage(
        image,
        title.x * image.naturalWidth,
        title.y * image.naturalHeight,
        width,
        height,
        (canvas.width - w) / 2,
        (canvas.height - h) / 2,
        w,
        h,
      );
      return;
    }
  } else {
    ctx.fillStyle = "#19272d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  // A missing or alternate printing still identifies the equipped card in the same strip.
  ctx.font = `bold ${canvas.height}px Arial, sans-serif`;
  const size = canvas.height * Math.min(1, (canvas.width * 0.96) / ctx.measureText(name).width);
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = "white";
  ctx.fillText(name, canvas.width / 2, canvas.height * 0.52);
}

export function SceneGearTitle({
  placement: p,
  pixelScale,
  source,
}: {
  placement: Placement;
  pixelScale: number;
  source?: Texture;
}) {
  const { width, height, center, bandY } = titleStrip(p, pixelScale);
  const texture = useMemo(() => {
    if (height <= 0) return;
    const canvas = document.createElement("canvas");
    const image = source?.image instanceof HTMLImageElement ? source.image : undefined;
    paintStrip(canvas, image, p.entity.title, { width, height, center, bandY }, p.entity.imageUrl);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [source, p.entity.title, p.entity.imageUrl, width, height, center, bandY]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture ? (
    <group rotation={[0, 0, -p.turn]}>
      <mesh position={[0, -center, 0.003]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  ) : null;
}

export function BaseGearTitle({
  placement: p,
  pixelScale,
}: {
  placement: Placement;
  pixelScale: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height, center, bandY } = titleStrip(p, pixelScale);
  useEffect(() => {
    if (height <= 0) return;
    let active = true;
    const canvas = ref.current;
    if (!canvas) return;
    paintStrip(
      canvas,
      undefined,
      p.entity.title,
      { width, height, center, bandY },
      p.entity.imageUrl,
    );
    if (!p.url) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (active && ref.current)
        paintStrip(
          ref.current,
          image,
          p.entity.title,
          { width, height, center, bandY },
          p.entity.imageUrl,
        );
    };
    image.src = p.url;
    return () => {
      active = false;
    };
  }, [p.url, p.entity.title, p.entity.imageUrl, width, height, center, bandY]);
  return height > 0 ? (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        position: "absolute",
        pointerEvents: "none",
        left: "50%",
        top: "50%",
        width: `${width * 100}%`,
        height: `${height * p.aspect * 100}%`,
        transform: `translate(-50%, -50%) rotate(${-p.card.rotation}deg) translateY(${(center / height) * 100}%)`,
      }}
    />
  ) : null;
}
