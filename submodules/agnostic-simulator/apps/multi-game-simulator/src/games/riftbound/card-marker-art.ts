import { markerIcons } from "./card-marker-icons";
import type { TabletopMarker } from "./card-markers";

/** A single vector drawing used by both the DOM badges and card-attached scene textures. */
type ArtPath = { d: string; fill?: string; stroke?: string; width?: number; translateY?: number };
type ArtGradient = {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stops: [number, string][];
};
export type MarkerArt = {
  width: number;
  height: number;
  gradients: ArtGradient[];
  paths: ArtPath[];
  glyph: { x: number; y: number; size: number; paths: readonly string[]; filled: boolean };
  number?: { value: string; x: number; y: number; size: number };
};
export const MARKER_NUMBER_FONT = "Arial, Helvetica, sans-serif";

/** Visible gear already communicates its count. Only count attachments below the stack. */
export function sceneStatusMarkers(markers: TabletopMarker[]) {
  return markers.flatMap((marker) => {
    if (marker.position !== "edge" || marker.id === "might") return [];
    if (marker.id !== "gear") return [marker];
    const hidden = Number(marker.value) - 3;
    return hidden > 0
      ? [
          {
            ...marker,
            value: `+${hidden}`,
            label: `${marker.label} · ${hidden} more below the visible stack`,
          },
        ]
      : [];
  });
}

export function sceneMarkerBoxes(
  markers: TabletopMarker[],
  aspect: number,
  cardPixels: number,
  damageRotation?: 0 | 90 | 180 | 270,
) {
  const edge = sceneStatusMarkers(markers);
  const preferred = Math.min(0.21, Math.max(0.16, 21 / cardPixels));
  const gapRatio = 0.025 / preferred;
  let size = preferred;
  let columns = 4;
  let left = -0.43;
  let bottom = -0.31 / aspect;

  if (damageRotation !== undefined && cardPixels > 0 && edge.length) {
    // Local margins leave the printed name below and the printed Might above the dock.
    const margins = { left: 0.07, right: 0.03, top: 0.27, bottom: 0.19 / aspect };
    const sides = ["right", "top", "left", "bottom"] as const;
    const turn = damageRotation / 90;
    const sideways = turn % 2 === 1;
    const screenWidth = sideways ? 1 / aspect : 1;
    const screenHeight = sideways ? 1 : 1 / aspect;

    // Fit in either the strip left of the screen-upright ribbon or the strip above it.
    // The pixel minimums reserve a two-digit badge on small cards.
    const clearances = [
      [sides[turn]!, Math.max(24 / cardPixels, 0.43 * screenWidth)],
      [sides[(turn + 3) % 4]!, Math.max(40 / cardPixels, 0.65 * screenHeight)],
    ] as const;
    let bestSize = 0;
    for (const [side, clearance] of clearances) {
      const area = { ...margins, [side]: Math.max(margins[side], clearance) };
      const width = 1 - area.left - area.right;
      const height = 1 / aspect - area.top - area.bottom;
      for (let cols = Math.min(4, edge.length); cols >= 1; cols--) {
        const rows = Math.ceil(edge.length / cols);
        const fitted = Math.min(
          preferred,
          width / (cols + (cols - 1) * gapRatio),
          height / (rows + (rows - 1) * gapRatio),
        );
        if (fitted <= bestSize) continue;
        bestSize = fitted;
        size = fitted;
        columns = cols;
        left = area.left - 0.5;
        bottom = area.bottom - 0.5 / aspect;
      }
    }
  }
  const step = size * (1 + gapRatio);
  return edge.map((marker, index) => ({
    marker,
    width: size,
    height: size,
    x: left + size / 2 + (index % columns) * step,
    y: bottom + size / 2 + Math.floor(index / columns) * step,
  }));
}

/** Counted tabs expand sideways so neither the symbol nor its value becomes a tiny sub-badge. */
export function markerArt(marker: TabletopMarker): MarkerArt {
  const damage = marker.position === "center";
  const counted = marker.value !== undefined;
  const digits = (marker.value ?? "").length;
  const width = counted && !damage ? (digits > 1 ? 360 : 340) : 240;
  const icon = markerIcons[marker.icon];
  const tab = `M22 20H${width - 12}V190L${width - 42} 220H12V30Z`;
  return {
    width,
    height: 240,
    gradients: [
      {
        id: "surface",
        x1: 0,
        y1: 20,
        x2: 0,
        y2: 220,
        stops: damage
          ? [
              [0, "#a52d41"],
              [1, "#4a0e20"],
            ]
          : [
              [0, "#26333c"],
              [1, "#080e15"],
            ],
      },
    ],
    paths: damage
      ? [
          { d: "M120 14A106 106 0 1 1 119.99 14Z", fill: "#150b12", stroke: "#150b12", width: 8 },
          { d: "M120 22A98 98 0 1 1 119.99 22Z", fill: "@surface" },
          { d: "M42 61A98 98 0 0 1 192 53", stroke: "#e8868555", width: 4 },
        ]
      : [
          { d: tab, fill: "@surface", stroke: "#03080d", width: 12 },
          { d: `M22 20H${width - 12}V190L${width - 42} 220H12`, stroke: "#b7b2a4", width: 3 },
          { d: "M12 30 22 20H38V220H12Z", fill: marker.color },
          { d: `M44 28H${width - 20}`, stroke: "#fff8dd33", width: 3 },
        ],
    glyph: {
      x: damage ? 36 : counted ? 48 : 49,
      y: damage ? 91 : 49,
      size: damage ? 55 : 142,
      paths: icon.paths,
      filled: "fill" in icon && icon.fill,
    },
    number: counted
      ? {
          value: marker.value!,
          x: damage ? 141 : (width + 182) / 2,
          y: damage ? 161 : 164,
          size: damage
            ? digits === 1
              ? 122
              : Math.min(104, 200 / digits)
            : Math.min(118, 240 / Math.max(1, digits)),
        }
      : undefined,
  };
}

export function paintMarkerArt(ctx: CanvasRenderingContext2D, art: MarkerArt) {
  const gradients = new Map<string, CanvasGradient>();
  for (const gradient of art.gradients) {
    const value = ctx.createLinearGradient(gradient.x1, gradient.y1, gradient.x2, gradient.y2);
    for (const [offset, color] of gradient.stops) value.addColorStop(offset, color);
    gradients.set(`@${gradient.id}`, value);
  }
  const paint = (value: string) => gradients.get(value) ?? value;
  for (const item of art.paths) {
    ctx.save();
    if (item.translateY) ctx.translate(0, item.translateY);
    const path = new Path2D(item.d);
    if (item.fill) {
      ctx.fillStyle = paint(item.fill);
      ctx.fill(path);
    }
    if (item.stroke) {
      ctx.strokeStyle = paint(item.stroke);
      ctx.lineWidth = item.width ?? 1;
      ctx.lineJoin = "round";
      ctx.stroke(path);
    }
    ctx.restore();
  }
  const { glyph } = art;
  ctx.save();
  ctx.translate(glyph.x, glyph.y);
  ctx.scale(glyph.size / 24, glyph.size / 24);
  ctx.fillStyle = "#f5e6bf";
  ctx.strokeStyle = "#f5e6bf";
  ctx.lineWidth = 2.3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const d of glyph.paths) {
    const path = new Path2D(d);
    if (glyph.filled) ctx.fill(path, "evenodd");
    else ctx.stroke(path);
  }
  ctx.restore();
  if (art.number) {
    const { number } = art;
    ctx.font = `700 ${number.size}px ${MARKER_NUMBER_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#100b10";
    ctx.strokeText(number.value, number.x, number.y);
    ctx.fillStyle = "#fff5dc";
    ctx.fillText(number.value, number.x, number.y);
  }
}
