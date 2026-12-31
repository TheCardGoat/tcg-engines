// @vitest-environment jsdom
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import type { SimulatorEntity } from "@tcg/simulator-contract";

import { CardFace, type CardFaceProps } from "./CardFace";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.restoreAllMocks();
});

const entity: SimulatorEntity = {
  id: "public-card",
  title: "Test Spell",
  subtitle: "Spell",
  kind: "card",
  ownerId: "player",
  face: "public",
  states: ["ready"],
  stats: [{ label: "Cost", value: "2" }],
  traits: ["Arcane"],
  details: { rules: [{ id: "draw", kind: "text", text: "Draw a card." }] },
  imageUrl: "/first.webp",
};

function renderCard(props: CardFaceProps) {
  if (!container) {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  }
  act(() => root?.render(<CardFace {...props} />));
  return container.querySelector<HTMLButtonElement>("button")!;
}

describe("CardFace artwork and printed text", () => {
  test("exposes explicit data attributes without copying projection metadata into the DOM", () => {
    const dataAttributes = {
      "data-zone-id": "field",
      "data-visible": true,
      title: "Visible to you",
      zoneId: "field",
      canonicalId: "catalog",
      visible: true,
    };
    const card = renderCard({ entity: { ...entity, dataAttributes } });
    expect(card.dataset.zoneId).toBe("field");
    expect(card.dataset.visible).toBe("true");
    expect(card.title).toBe("Visible to you");
    for (const key of ["zoneid", "canonicalid", "visible"])
      expect(card.hasAttribute(key)).toBe(false);
    const hidden = renderCard({ entity: { ...entity, face: "hidden", dataAttributes } });
    expect(hidden.hasAttribute("data-zone-id")).toBe(false);
    expect(hidden.hasAttribute("data-visible")).toBe(false);
    expect(hidden.hasAttribute("title")).toBe(false);
  });

  test("shows public reading data immediately, keeps it on failure, and preserves the footprint", () => {
    const onImageError = vi.fn();
    const card = renderCard({ entity, onImageError });
    const style = card.getAttribute("style");

    expect(card.dataset.cardFaceState).toBe("loading");
    expect(card.textContent).toContain("Test Spell");
    expect(card.textContent).toContain("Spell · Arcane");
    expect(card.textContent).toContain("Cost 2");
    expect(card.textContent).toContain("Draw a card.");
    expect(card.textContent).not.toContain("ready");
    const image = card.querySelector("img")!;
    expect(image.parentElement?.style.opacity).toBe("0");
    act(() => {
      image.dispatchEvent(new Event("error"));
    });
    expect(onImageError).toHaveBeenCalledWith(entity);
    expect(card.dataset.cardFaceState).toBe("unavailable");
    expect(card.querySelector("img")).toBeNull();
    expect(card.textContent).toContain("Draw a card.");
    expect(card.getAttribute("style")).toBe(style);
  });

  test("keeps focus and restarts the printed view when the shown artwork changes", () => {
    const onImageLoad = vi.fn();
    const imageRef = createRef<HTMLImageElement>();
    const renderTextFace = (card: SimulatorEntity) => <span>{card.title} printed</span>;
    const props = { entity, renderTextFace, onImageLoad, imageRef };
    const card = renderCard(props);
    card.focus();
    const firstImage = imageRef.current!;
    act(() => {
      firstImage.dispatchEvent(new Event("load"));
    });
    expect(onImageLoad).toHaveBeenCalledWith(entity);
    expect(card.dataset.cardFaceState).toBe("ready");
    expect(card.textContent).not.toContain("printed");
    expect(firstImage.parentElement?.style.opacity).toBe("1");

    const next = { ...entity, title: "Second Spell", imageUrl: "/second.webp" };
    expect(renderCard({ ...props, entity: next })).toBe(card);
    expect(document.activeElement).toBe(card);
    expect(card.dataset.cardFaceState).toBe("loading");
    expect(card.textContent).toBe("Second Spell printed");
    const secondImage = imageRef.current!;
    expect(secondImage).not.toBe(firstImage);
    act(() => {
      firstImage.dispatchEvent(new Event("error"));
    });
    expect(card.dataset.cardFaceState).toBe("loading");
    act(() => {
      secondImage.dispatchEvent(new Event("load"));
    });
    expect(card.dataset.cardFaceState).toBe("ready");
    expect(onImageLoad).toHaveBeenLastCalledWith(next);
  });

  test("gives a game the loading, error and absent artwork cases", () => {
    const renderTextFace = vi.fn((card: SimulatorEntity, status: "loading" | "error" | "none") => (
      <span>
        {card.title} {status}
      </span>
    ));
    const card = renderCard({ entity, renderTextFace, imageLoading: "lazy" });
    const image = card.querySelector("img")!;
    expect(image.getAttribute("loading")).toBe("lazy");
    expect(card.textContent).toBe("Test Spell loading");
    act(() => {
      image.dispatchEvent(new Event("error"));
    });
    expect(card.textContent).toBe("Test Spell error");
    renderCard({ entity: { ...entity, imageUrl: undefined }, renderTextFace });
    expect(card.dataset.cardFaceState).toBe("unavailable");
    expect(card.textContent).toBe("Test Spell none");
    expect(card.querySelector("img")).toBeNull();
  });

  test("redacts a newly hidden card before requesting artwork or rendering private text", () => {
    const renderTextFace = vi.fn((card: SimulatorEntity) => card.title);
    const card = renderCard({ entity, renderTextFace });
    renderTextFace.mockClear();
    renderCard({
      entity: { ...entity, face: "hidden", backImageUrl: "/back.webp" },
      renderTextFace,
    });
    expect(card.dataset.cardFaceState).toBe("hidden");
    expect(renderTextFace).not.toHaveBeenCalled();
    expect(card.outerHTML).not.toContain(entity.title);
    expect(card.outerHTML).not.toContain(entity.imageUrl);
    expect(card.outerHTML).not.toContain(entity.id);
    const image = card.querySelector("img")!;
    expect(image.getAttribute("src")).toBe("/back.webp");
    act(() => {
      image.dispatchEvent(new Event("error"));
    });
    expect(card.dataset.cardFaceState).toBe("hidden");
    expect(card.textContent).toBe("Hidden card");
    expect(renderTextFace).not.toHaveBeenCalled();
  });

  test("honors an already-loaded image and a cropped image failure", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(240);
    const card = renderCard({ entity });
    expect(card.dataset.cardFaceState).toBe("ready");
    vi.restoreAllMocks();
    renderCard({
      entity: { ...entity, imageUrl: "/cropped.webp" },
      imageMode: "no-text",
      textBoxStart: 0.5,
      textBoxEnd: 0.8,
    });
    expect(card.dataset.cardFaceState).toBe("loading");
    const top = card.querySelector('[data-slice="top"] img')!;
    act(() => {
      top.dispatchEvent(new Event("error"));
    });
    expect(card.dataset.cardFaceState).toBe("unavailable");
    expect(card.textContent).toContain("Draw a card.");
  });
});
