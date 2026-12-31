import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { RiftboundClientCardV1 } from "@tcg/riftbound-tabletop";
import { RiftboundMightBadge } from "./RiftboundMightBadge";
import { cardMight, cardMightForTotal } from "./card-might";
afterEach(cleanup);
const card: RiftboundClientCardV1 = {
  id: "unit",
  cardId: "ogn-056-298",
  ownerId: "p1",
  zone: "play",
  face: "up",
  rotation: 0,
  position: { x: 0, y: 0 },
  counters: {},
};
const definition = { name: "Adaptatron", cardType: "Unit", domains: ["Calm"], might: 3 };
it("updates the printed value, including reductions and multi-digit totals", () => {
  const { rerender } = render(<RiftboundMightBadge card={card} definition={definition} />);
  expect(screen.getByRole("img", { name: "3 might" }).getAttribute("data-finish")).toBe("silver");
  rerender(
    <RiftboundMightBadge card={{ ...card, counters: { might: 9 } }} definition={definition} />,
  );
  expect(screen.getByRole("img", { name: "12 might (3 printed, +9 adjustment)" }).textContent).toBe(
    "12",
  );
  expect(cardMight({ ...card, counters: { might: -5 } }, definition)).toBe(0);
});
it("never reveals hidden cards or invents missing might", () => {
  const { container, rerender } = render(
    <RiftboundMightBadge card={card} definition={definition} concealed />,
  );
  expect(container.textContent).toBe("");
  rerender(<RiftboundMightBadge card={{ ...card, face: "down" }} definition={definition} />);
  expect(container.textContent).toBe("");
  expect(cardMight(card, { ...definition, might: undefined })).toBeUndefined();
  expect(cardMight(card, { ...definition, cardType: "Champion Unit" })).toBe(3);
});

it("keeps explicit white zero authoritative and excludes red counters/buffs from field totals", () => {
  const marked = { ...card, mightOverride: 0, buff: 2, counters: { might: 5, damage: 99 } };
  expect(cardMight(marked, definition)).toBe(2);
  expect(cardMightForTotal(marked, definition)).toBe(0);
  expect(cardMightForTotal({ ...card, buff: 4, counters: { damage: 99 } }, definition)).toBe(3);
});
