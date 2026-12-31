import { CanvasTexture, SRGBColorSpace } from "three";

/** The spatial board draws the same public card text into the card's own material. */
export function grandArchiveTextTexture(name: string, text: string, aspect: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round(canvas.width / aspect);
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.fillStyle = "#191b21";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#a99a77";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.textBaseline = "top";
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillStyle = "#fff1ce";
  ctx.fillText(name, 28, 34, 456);
  ctx.font = "24px system-ui, sans-serif";
  ctx.fillStyle = "#f1ede4";
  let y = 104;
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > 456) {
        ctx.fillText(line, 28, y, 456);
        y += 33;
        line = "";
      }
      line = line ? `${line} ${word}` : word;
    }
    ctx.fillText(line, 28, y, 456);
    y += 40;
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
