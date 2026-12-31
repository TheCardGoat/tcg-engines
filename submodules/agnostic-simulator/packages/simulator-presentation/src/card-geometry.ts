import { Shape, ShapeGeometry } from "three";

/** Contain the complete face in a game-owned slot, including landscape artwork. */
export function fitCardFace(width: number, height: number, sourceAspect: number) {
  const aspect = Number.isFinite(sourceAspect) && sourceAspect > 0 ? sourceAspect : width / height;
  return { width: Math.min(width, height * aspect), height: Math.min(height, width / aspect) };
}

/** A rounded shape centered on the origin. Shared by the face, back and extruded edge. */
export function cardOutline(width: number, height: number, radius: number) {
  const shape = new Shape();
  const x = -width / 2,
    y = -height / 2;
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function cardFaceGeometry(shape: Shape, width: number, height: number) {
  const geometry = new ShapeGeometry(shape, 12);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
  }
  return geometry;
}
