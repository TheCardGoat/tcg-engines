import { expect, it } from "bun:test";
import { getPaymentOptionLabel } from "./payment-copy";
it("describes the actual ink and ink drops spent in a mixed payment", () => {
  expect(
    getPaymentOptionLabel({
      label: "fallback",
      payment: { kind: "funding", cost: "standard", ink: 3, drops: 2 },
    }),
  ).toBe("Pay 3 ink + 2 ink drops");
  expect(
    getPaymentOptionLabel({
      label: "fallback",
      payment: { kind: "funding", cost: "standard", ink: 0, drops: 5 },
    }),
  ).toBe("Pay 5 ink drops");
  expect(
    getPaymentOptionLabel({
      label: "fallback",
      payment: { kind: "funding", cost: "standard", ink: 5, drops: 0 },
    }),
  ).toBe("Pay 5 ink");
});
it("preserves labels for other card effect choices", () => {
  expect(getPaymentOptionLabel({ label: "Choose a character" })).toBe("Choose a character");
});
