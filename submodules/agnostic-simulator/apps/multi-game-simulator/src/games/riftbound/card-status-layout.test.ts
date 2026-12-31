import { describe, expect, it } from "vitest";
import { sceneMarkerBoxes, sceneStatusMarkers } from "./card-marker-art";
import type { TabletopMarker } from "./card-markers";

const marker = (id: string, value?: string): TabletopMarker => ({
  id,
  value,
  icon: "counter",
  label: id,
  color: "#fff",
  position: "edge",
});

describe("inline status dock", () => {
  it("counts only gear hidden below the three visible attachment strips", () => {
    expect(sceneStatusMarkers([marker("gear", "2")])).toEqual([]);
    expect(sceneStatusMarkers([marker("gear", "3")])).toEqual([]);
    expect(sceneStatusMarkers([marker("gear", "5")])).toEqual([
      expect.objectContaining({ value: "+2", label: expect.stringContaining("2 more") }),
    ]);
  });

  it("keeps rows inside the card and above the name, including a crowded keyword row", () => {
    const markers = Array.from({ length: 10 }, (_, i) => marker(`ability-${i}`));
    for (const pixels of [50, 90, 140]) {
      const boxes = sceneMarkerBoxes(markers, 1.06, pixels);
      for (const box of boxes) {
        expect(box.x - box.width / 2).toBeGreaterThan(-0.5);
        expect(box.x + box.width / 2).toBeLessThan(0.5);
        expect(box.y - box.height / 2).toBeGreaterThan(-0.35 / 1.06);
        expect(box.y + box.height / 2).toBeLessThan(0.5 / 1.06);
      }
      expect(boxes[0]!.y).toBe(boxes[1]!.y);
      expect(boxes[4]!.y).toBeGreaterThan(boxes[0]!.y);
    }
  });

  it("skips a two-digit preview ribbon without moving unaffected markers", () => {
    const four = ["tank", "shield", "deflect", "ganking"].map((id) => marker(id));
    const normal = sceneMarkerBoxes(four, 1.06, 90);
    const combat = sceneMarkerBoxes(four, 1.06, 90, 0);
    for (const i of [0, 1]) {
      expect(combat[i]!.x).toBeCloseTo(normal[i]!.x);
      expect(combat[i]!.y).toBeCloseTo(normal[i]!.y);
      expect(combat[i]!.width).toBe(normal[i]!.width);
    }
    expect(combat[3]!.y).toBeGreaterThan(normal[3]!.y);
    expect(combat.map((entry) => entry.marker)).toEqual(four);
  });

  it("keeps counted status hits, printed Might and the name clear in crowded combat at every rotation", () => {
    const markers = [
      "tank",
      "shield",
      "backline",
      "ganking",
      "counter",
      "token",
      "hunt",
      "buff",
      "gear",
      "ambush",
    ].map((id) => marker(id, id === "gear" ? "5" : "2"));
    for (const [pixels, badgeWidth, badgeHeight] of [
      [36, 20, 25],
      [50, 22, 29],
      [90, 28, 38],
      [140, 32, 43],
    ] as const) {
      for (const aspect of [1.06, 0.89]) {
        for (const rotation of [0, 90, 180, 270] as const) {
          const boxes = sceneMarkerBoxes(markers, aspect, pixels, rotation);
          const sideways = rotation % 180 === 90;
          const w = sideways ? pixels / aspect : pixels;
          const h = sideways ? pixels : pixels / aspect;
          // A two-digit ribbon just above the printed name stays upright on screen.
          const right = w / 2 - w * 0.03;
          const left = right - badgeWidth;
          const bottom = h * 0.33;
          const top = bottom - badgeHeight;
          const angle = (rotation * Math.PI) / 180;
          expect(boxes.map((entry) => entry.marker)).toEqual(sceneStatusMarkers(markers));
          for (const [index, entry] of boxes.entries()) {
            const { x, y, width } = entry;
            const cx = (x * Math.cos(angle) + y * Math.sin(angle)) * pixels;
            const cy = (x * Math.sin(angle) - y * Math.cos(angle)) * pixels;
            const radius = (width * pixels) / 2;
            expect(
              cx + radius <= left ||
                cx - radius >= right ||
                cy + radius <= top ||
                cy - radius >= bottom,
              `${pixels}px, ${rotation}°, ${entry.marker.id} touches damage`,
            ).toBe(true);
            expect(x + width / 2 <= 0.08 || y + width / 2 <= 0.5 / aspect - 0.26).toBe(true);
            expect(y - width / 2).toBeGreaterThan(-0.32 / aspect);
            expect(y + width / 2).toBeLessThan(0.5 / aspect);
            for (const other of boxes.slice(0, index)) {
              expect(Math.max(Math.abs(x - other.x), Math.abs(y - other.y))).toBeGreaterThanOrEqual(
                (width + other.width) / 2,
              );
            }
          }
        }
      }
    }
  });

  it("leaves Might and damage in their dedicated positions", () => {
    expect(
      sceneStatusMarkers([
        marker("might", "+2"),
        { ...marker("damage", "2"), position: "center" },
        marker("tank"),
      ]).map((item) => item.id),
    ).toEqual(["tank"]);
  });
});
