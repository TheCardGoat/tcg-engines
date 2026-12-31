import { CanvasTexture, SRGBColorSpace } from "three";

export const cardWidth = 80;
export const cardHeight = (cardWidth * 7) / 5;
// One column of zones on each side of the three playable lanes.
const columnPitch = cardWidth + 6;
export const halfWidth = 5 * columnPitch + 16;
export const height = 374;
export const districtY = 367;
export const tint = ["#ffce87", "#adbce5"];
export const slotX = (slot: number) => halfWidth / 2 + ((slot % 3) - 1) * columnPitch;
export const slotY = (slot: number) => 63 + Math.floor(slot / 3) * (cardHeight + 11);
export const districtX = (lane: number) => halfWidth / 2 + (lane - 1) * 2 * columnPitch;

function makeTexture(width: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function backTexture(color: string) {
  return makeTexture(200, 280, (ctx) => {
    ctx.fillStyle = "#26345a";
    ctx.fillRect(0, 0, 200, 280);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, 186, 266);
    ctx.strokeRect(13, 13, 174, 254);
    ctx.globalAlpha = 0.35;
    for (let line = -200; line < 480; line += 13) {
      ctx.beginPath();
      ctx.moveTo(14, line);
      ctx.lineTo(186, line + 172);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#25233b";
    ctx.fillRect(14, 88, 172, 103);
    for (const r of [43, 31, 18]) {
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const a = (s * Math.PI) / 3 - Math.PI / 2;
        ctx.lineTo(100 + Math.cos(a) * r, 140 + Math.sin(a) * r);
      }
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.font = "600 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("A I D A L O N", 100, 214);
  });
}
