import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { RiftboundCardFace, cardText } from "./RiftboundCardFace";
afterEach(cleanup);
const entity: SimulatorEntity = {
  id: "one",
  title: "Ahri",
  subtitle: "Unit",
  kind: "card",
  ownerId: "p1",
  face: "public",
  states: [],
  stats: [{ label: "might", value: "4" }],
  traits: ["Calm"],
  imageUrl: "/ahri.png",
  details: { rules: [{ id: "printed", kind: "text", text: "When I hold, you score 1 point." }] },
};
describe("Riftbound readable artwork fallback", () => {
  it("shows public rules during loading and failure, then reveals successful artwork", () => {
    const { container, rerender } = render(<RiftboundCardFace entity={entity} />);
    expect(screen.getByText("When I hold, you score 1 point.")).toBeTruthy();
    fireEvent.error(screen.getByAltText("Ahri"));
    expect(container.querySelector(".riftbound-card-text")).toBeTruthy();
    rerender(<RiftboundCardFace entity={{ ...entity, imageUrl: "/retry.png" }} />);
    fireEvent.load(screen.getByAltText("Ahri"));
    expect(container.querySelector(".riftbound-card-text")).toBeNull();
  });
  it("immediately shows cached artwork when the played card mounts in another zone", () => {
    const hand = render(<RiftboundCardFace entity={entity} />);
    fireEvent.load(screen.getByAltText("Ahri"));
    hand.unmount();
    const complete = vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(744);
    try {
      const board = render(<RiftboundCardFace entity={entity} />);
      expect(board.container.querySelector(".riftbound-card-text")).toBeNull();
      fireEvent.error(screen.getByAltText("Ahri"));
      expect(board.container.querySelector(".riftbound-card-text")).toBeTruthy();
    } finally {
      complete.mockRestore();
      width.mockRestore();
    }
  });
  it("shows reading data again when the image URL changes", () => {
    const { rerender, container } = render(<RiftboundCardFace entity={entity} />);
    fireEvent.load(screen.getByAltText("Ahri"));
    rerender(<RiftboundCardFace entity={{ ...entity, imageUrl: "/other.png" }} />);
    expect(container.querySelector(".riftbound-card-text")).toBeTruthy();
  });
  it("shows zero Energy and adjusted might in the framed header", () => {
    render(
      <RiftboundCardFace
        entity={{
          ...entity,
          stats: [
            { label: "energy", value: "0" },
            { label: "might", value: "4" },
            { label: "might adjustment", value: "2" },
          ],
        }}
      />,
    );
    expect(screen.getByRole("img", { name: "0 Energy cost" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "6 might" })).toBeTruthy();
    expect(screen.getByText("Unit")).toBeTruthy();
    expect(screen.queryByText("might adjustment: 2")).toBeNull();
  });
  it("renders domain Power pips and printed traits above the name", () => {
    const { container } = render(
      <RiftboundCardFace
        entity={{
          ...entity,
          subtitle: "champion unit",
          traits: ["Body", "Anivia", "Freljord", "Bird"],
          stats: [
            { label: "energy", value: "7" },
            { label: "power", value: "2" },
          ],
        }}
      />,
    );
    const power = screen.getByRole("img", { name: "2 Body Power cost" });
    expect(power.querySelectorAll("img").length).toBe(2);
    expect(power.querySelector("img")?.getAttribute("src")).toContain("/body.svg");
    expect(screen.getByText("champion unit")).toBeTruthy();
    expect(screen.getByText("Freljord")).toBeTruthy();
    expect(container.querySelector(".riftbound-text-types")?.nextElementSibling?.tagName).toBe(
      "STRONG",
    );
  });
  it("does not reveal hidden card facts", () => {
    expect(cardText({ ...entity, face: "hidden" })).toEqual({
      name: "Hidden card",
      type: "",
      stats: "",
      rules: "",
    });
    render(<RiftboundCardFace entity={{ ...entity, face: "hidden" }} />);
    expect(screen.queryByText("Ahri")).toBeNull();
    expect(screen.queryByText("When I hold, you score 1 point.")).toBeNull();
  });
  it("does not claim rules are missing for a card with no printed rules", () => {
    const vanilla = { ...entity, title: "Rune", details: { rules: [] } };
    expect(cardText(vanilla).rules).toBe("");
    render(<RiftboundCardFace entity={vanilla} />);
    expect(screen.queryByText("Rules text unavailable.")).toBeNull();
    expect(cardText({ ...vanilla, details: undefined }).rules).toBe("Rules text unavailable.");
  });
});
