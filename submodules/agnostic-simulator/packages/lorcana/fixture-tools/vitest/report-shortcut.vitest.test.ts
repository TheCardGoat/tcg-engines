// @vitest-environment jsdom
import "./dom-observers";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, expect, test, vi } from "vite-plus/test";
import ReportShortcutHarness from "./ReportShortcutHarness.svelte";

vi.mock("$env/dynamic/public", () => ({ env: {} }));

afterEach(cleanup);

test.each([false, true])(
  "report shortcut invokes its action with a reminder (mobile=%s)",
  async (mobile) => {
    const onSupportClick = vi.fn();
    const view = render(ReportShortcutHarness, { props: { onSupportClick, mobile } });
    await fireEvent.click(
      view.getByRole("button", { name: "Open bug report and feedback options" }),
    );
    expect(onSupportClick).toHaveBeenCalledTimes(1);
    expect(view.queryByRole("button", { name: "Report a bug" })).toBeNull();
  },
);

test.each([false, true])("reminder CTA invokes its action (mobile=%s)", async (mobile) => {
  const onSupportClick = vi.fn();
  const view = render(ReportShortcutHarness, {
    props: { onSupportClick, mobile, reminderOpen: true },
  });
  const reportButton = await view.findByRole("button", { name: "Report a bug" });
  await fireEvent.click(reportButton);
  await waitFor(() => expect(view.queryByRole("button", { name: "Report a bug" })).toBeNull());
  expect(onSupportClick).toHaveBeenCalledTimes(1);
});
