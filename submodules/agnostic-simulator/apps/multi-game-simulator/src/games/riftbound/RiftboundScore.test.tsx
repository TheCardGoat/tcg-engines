import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundScore } from "./RiftboundScore";
afterEach(cleanup);
it("shows turn ownership at zero without rendering a Focus band", () => {
  const { container, rerender } = render(
    <MantineProvider>
      <RiftboundScore
        score={0}
        local
        disabled
        domains={["Calm", "Mind"]}
        ownsTurn
        onChange={() => {}}
      />
    </MantineProvider>,
  );
  expect(screen.getByRole("img", { name: "Your turn" })).toBeTruthy();
  expect(screen.queryByRole("img", { name: "You have Focus" })).toBeNull();
  const bar = container.querySelector<HTMLElement>(".riftbound-score-bar")!;
  expect(bar.style.getPropertyValue("--turn-color")).toBe("#4c8734");
  expect(container.querySelector(".riftbound-score-focus")).toBeNull();
  expect(bar.style.getPropertyValue("--score-progress")).toBe("0%");
  rerender(
    <MantineProvider>
      <RiftboundScore
        score={4}
        local
        disabled
        domains={["Calm", "Mind"]}
        ownsTurn
        onChange={() => {}}
      />
    </MantineProvider>,
  );
  expect(screen.queryByRole("img", { name: "You have Focus" })).toBeNull();
  expect(screen.getByRole("img", { name: "Your turn" })).toBeTruthy();
  expect(bar.style.getPropertyValue("--score-progress")).toBe("50%");
});
it("preserves manual point adjustment", async () => {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <MantineProvider>
      <RiftboundScore score={4} local disabled={false} onChange={onChange} />
    </MantineProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Your score: 4 of 8. Adjust score" }));
  await user.click(screen.getByRole("button", { name: "Increase your points" }));
  expect(onChange).toHaveBeenCalledWith(5);
});
