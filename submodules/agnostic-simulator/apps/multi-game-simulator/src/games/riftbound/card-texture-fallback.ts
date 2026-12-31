import { CanvasTexture, SRGBColorSpace } from "three";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { loadRiftboundArtwork } from "./riftbound-artwork-cache";
import { cardText, cardPresentation, printedEnergyImage } from "./RiftboundCardFace";

/** Local text texture inherits the card's pose, drag, and exhaustion rotation. */
export function createCardTextTexture(
  entity: SimulatorEntity,
  aspect: number,
  invalidate?: () => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round(512 / aspect);
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const text = cardText(entity);
  const presentation = cardPresentation(entity);
  ctx.strokeStyle = "#b69a55";
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, canvas.height - 16);
  let y = 126 + (presentation.power ? Math.min(6, presentation.power) * 24 : 0);
  function block(value: string, size: number, color: string, maxLines: number, bold = false) {
    ctx!.font = `${bold ? 700 : 500} ${size}px Arial`;
    ctx!.fillStyle = color;
    ctx!.textBaseline = "top";
    const words = value.split(/\s+/);
    let line = "";
    let lines = 0;
    for (let i = 0; i < words.length; i++) {
      const next = line ? `${line} ${words[i]}` : words[i]!;
      if (ctx!.measureText(next).width > 448 && line) {
        if (++lines >= maxLines) {
          while (ctx!.measureText(`${line}…`).width > 448) line = line.slice(0, -1);
          ctx!.fillText(`${line}…`, 32, y);
          y += size * 1.35;
          return;
        }
        ctx!.fillText(line, 32, y);
        y += size * 1.35;
        line = words[i]!;
      } else line = next;
    }
    ctx!.fillText(line, 32, y);
    y += size * 1.35 + 18;
  }
  let badgeX = 24;
  ctx.font = "italic 700 21px Arial";
  for (const [index, badge] of presentation.badges.entries()) {
    const width = Math.min(464, ctx.measureText(badge.toUpperCase()).width + 20);
    if (badgeX + width > 488) {
      ctx.fillStyle = "#e5d2a3";
      ctx.fillText("…", Math.min(badgeX, 466), y + 3);
      break;
    }
    ctx.fillStyle = index === 0 ? presentation.accent : "#080d12";
    ctx.beginPath();
    ctx.moveTo(badgeX, y);
    ctx.lineTo(badgeX + width, y);
    ctx.lineTo(badgeX + width - 7, y + 28);
    ctx.lineTo(badgeX, y + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "top";
    ctx.fillText(badge.toUpperCase(), badgeX + 5, y + 3, width - 16);
    badgeX += width + 3;
  }
  y += 30;
  ctx.fillStyle = presentation.accent;
  ctx.fillRect(20, y - 2, 472, 132);
  block(text.name, 46, "#ffffff", 2, true);
  if (presentation.otherStats) block(presentation.otherStats, 26, "#e5d2a3", 1);
  ctx.fillStyle = "#e4e8dd";
  ctx.fillRect(22, y - 4, 468, canvas.height - y - 18);
  y += 14;
  block(text.rules, 38, "#172126", Math.max(1, Math.floor((canvas.height - y - 28) / 51.3)));
  // The same hosted badge used by the resource widget; a local ring remains
  // readable if even this decorative asset is unavailable.
  function energy(frame?: HTMLImageElement) {
    if (presentation.energy === undefined) return;
    ctx!.save();
    ctx!.beginPath();
    ctx!.arc(74, 72, 46, 0, Math.PI * 2);
    ctx!.clip();
    ctx!.fillStyle = "#c7ac68";
    ctx!.fillRect(28, 26, 92, 92);
    if (frame) ctx!.drawImage(frame, 25, 23, 98, 98);
    ctx!.beginPath();
    ctx!.arc(74, 72, 29, 0, Math.PI * 2);
    ctx!.fillStyle = "#fff";
    ctx!.fill();
    ctx!.font = "700 49px Arial";
    ctx!.textAlign = "center";
    ctx!.textBaseline = "middle";
    ctx!.fillStyle = "#080808";
    ctx!.fillText(String(presentation.energy), 74, 74, 56);
    ctx!.restore();
  }
  energy();
  function power(icon?: HTMLImageElement) {
    if (!presentation.power) return;
    const count = Math.min(6, Math.floor(presentation.power));
    ctx!.fillStyle = presentation.accent;
    ctx!.fillRect(53, 110, 42, count * 24 + 8);
    ctx!.strokeStyle = "#d7b75c";
    ctx!.strokeRect(53, 110, 42, count * 24 + 8);
    for (let i = 0; i < count; i++) {
      if (icon) ctx!.drawImage(icon, 62, 114 + i * 24, 24, 24);
      else {
        ctx!.fillStyle = "white";
        ctx!.font = "700 16px Arial";
        ctx!.fillText(presentation.powerLabel[0]!, 68, 116 + i * 24);
      }
    }
  }
  power();
  if (presentation.might !== undefined) {
    ctx.font = "700 26px Arial";
    ctx.fillStyle = "#e5d2a3";
    ctx.fillText(`${presentation.might} might`, 340, 40);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  {
    let disposed = false;
    texture.addEventListener("dispose", () => {
      disposed = true;
    });
    const drawArtwork = (url: string, draw: (image: HTMLImageElement) => void) => {
      void loadRiftboundArtwork(url).then(
        (image) => {
          if (disposed) return;
          draw(image);
          texture.needsUpdate = true;
          invalidate?.();
        },
        () => {},
      );
    };
    if (presentation.energy !== undefined) drawArtwork(printedEnergyImage, energy);
    if (presentation.power) drawArtwork(presentation.powerIcon, power);
  }
  return texture;
}
