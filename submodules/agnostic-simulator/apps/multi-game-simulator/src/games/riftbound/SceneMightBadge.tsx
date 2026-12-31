import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";

const badgeWidth = 0.4;
const badgeHeight = (badgeWidth * 90) / 150;
const inset = 0.018;

export function sceneMightNumberPosition(aspect: number) {
  // The numeral is centered at (462, 184) on the 600 by 360 badge texture.
  return {
    x: 0.5 - inset - badgeWidth * (1 - 462 / 600),
    y: -0.5 / aspect + inset + (badgeHeight * 184) / 360,
  };
}

/** Part of ArenaCard's animated group: the face and badge share every pose/drag transform. */
export function SceneMightBadge({
  value,
  adjustment,
  frameUrl,
  aspect,
}: {
  value: number;
  adjustment: number;
  frameUrl: string;
  aspect: number;
}) {
  const [texture, setTexture] = useState<CanvasTexture>();
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    let cancelled = false;
    let created: CanvasTexture | undefined;
    const frame = new Image();
    frame.src = frameUrl;
    void Promise.all([
      frame.decode(),
      document.fonts.load('400 160px "Riftbound Printed Numerals"'),
    ]).then(
      () => {
        if (cancelled) return;
        const canvas = document.createElement("canvas");
        canvas.width = 600;
        canvas.height = 360;
        const context = canvas.getContext("2d");
        if (!context) return;
        context.drawImage(frame, 0, 0, 600, 360);
        const size = String(value).length > 2 ? 102 : String(value).length > 1 ? 174 : 228;
        context.font = `400 ${size}px "Riftbound Printed Numerals"`;
        context.fillStyle = adjustment > 0 ? "#b8f8a0" : adjustment < 0 ? "#ffada2" : "#fff";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(String(value), 462, 184, 252);
        if (adjustment) {
          // Inset at the lower-right of the glyph, clear of the printed frame.
          context.fillStyle = "#101619";
          context.strokeStyle = adjustment > 0 ? "#b8f8a0" : "#ffada2";
          context.lineWidth = 7;
          context.beginPath();
          context.arc(258, 234, 72, 0, Math.PI * 2);
          context.fill();
          context.stroke();
          context.lineWidth = 17;
          context.lineCap = "round";
          context.beginPath();
          context.moveTo(220, 234);
          context.lineTo(296, 234);
          if (adjustment > 0) {
            context.moveTo(258, 196);
            context.lineTo(258, 272);
          }
          context.stroke();
        }
        created = new CanvasTexture(canvas);
        created.colorSpace = SRGBColorSpace;
        created.anisotropy = 4;
        setTexture(created);
        invalidate();
      },
      () => {
        /* The printed card face remains available if badge assets fail. */
      },
    );
    return () => {
      cancelled = true;
      created?.dispose();
    };
  }, [value, adjustment, frameUrl, invalidate]);
  if (!texture) return null;
  return (
    <mesh position={[0.5 - inset - badgeWidth / 2, 0.5 / aspect - inset - badgeHeight / 2, 0.018]}>
      <planeGeometry args={[badgeWidth, badgeHeight]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}
